import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import morgan from "morgan";
import axios from "axios";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

const app = express();
const port = process.env.PORT || 4000;
const dbPath = process.env.SQLITE_PATH || path.join(__dirname, "data", "cakto-sandbox.db");
const apiBaseDefault = process.env.CAKTO_API_BASE || "https://api.cakto.com";
const testEndpointDefault = process.env.CAKTO_TEST_PATH || "/me";

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT
  );
  CREATE TABLE IF NOT EXISTS webhook_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    received_at TEXT NOT NULL,
    payload TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    created_at TEXT NOT NULL,
    direction TEXT NOT NULL,
    method TEXT,
    url TEXT,
    status INTEGER,
    headers TEXT,
    body TEXT
  );
  CREATE TABLE IF NOT EXISTS payment_status (
    transaction_id TEXT PRIMARY KEY,
    status TEXT,
    updated_at TEXT
  );
`);

const setSetting = db.prepare(
  "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
);
const getSetting = db.prepare("SELECT value FROM settings WHERE key = ?");
const getAllSettings = db.prepare("SELECT key, value FROM settings");

const logStmt = db.prepare(
  "INSERT INTO logs (created_at, direction, method, url, status, headers, body) VALUES (?, ?, ?, ?, ?, ?, ?)"
);
const webhookStmt = db.prepare(
  "INSERT INTO webhook_events (received_at, payload) VALUES (?, ?)"
);
const updatePaymentStatus = db.prepare(
  "INSERT INTO payment_status (transaction_id, status, updated_at) VALUES (?, ?, ?) ON CONFLICT(transaction_id) DO UPDATE SET status=excluded.status, updated_at=excluded.updated_at"
);
const listPaymentStatus = db.prepare("SELECT transaction_id, status, updated_at FROM payment_status");

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

const nowIso = () => new Date().toISOString();

const fetchSetting = (key, fallback) => {
  const row = getSetting.get(key);
  if (!row) return fallback;
  return row.value;
};

const getApiConfig = () => {
  const apiKey = fetchSetting("apiKey", process.env.CAKTO_API_KEY || "");
  const apiBase = fetchSetting("apiBase", apiBaseDefault);
  const testEndpoint = fetchSetting("testEndpoint", testEndpointDefault);
  return { apiKey, apiBase, testEndpoint };
};

const logEntry = ({ direction, method, url, status, headers, body }) => {
  logStmt.run(nowIso(), direction, method, url, status || null, JSON.stringify(headers || {}), JSON.stringify(body || {}));
};

const callCakto = async ({ method, path, data, params }) => {
  const { apiKey, apiBase } = getApiConfig();
  if (!apiKey) {
    const error = new Error("API key not configured");
    error.status = 400;
    throw error;
  }
  const url = `${apiBase}${path}`;
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    "Content-Type": "application/json"
  };
  logEntry({ direction: "request", method, url, headers, body: data || params || {} });
  try {
    const response = await axios({ method, url, data, params, headers });
    logEntry({
      direction: "response",
      method,
      url,
      status: response.status,
      headers: response.headers,
      body: response.data
    });
    return response;
  } catch (error) {
    if (error.response) {
      logEntry({
        direction: "response",
        method,
        url,
        status: error.response.status,
        headers: error.response.headers,
        body: error.response.data
      });
    }
    throw error;
  }
};

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

app.get("/api/settings", (req, res) => {
  const rows = getAllSettings.all();
  const settings = rows.reduce((acc, row) => {
    acc[row.key] = row.value;
    return acc;
  }, {});
  res.json({
    settings: {
      apiKey: settings.apiKey ? "***" : "",
      apiBase: settings.apiBase || apiBaseDefault,
      testEndpoint: settings.testEndpoint || testEndpointDefault,
      webhookEnabled: settings.webhookEnabled !== "false",
      autoProduct: settings.autoProduct === "true",
      autoApprove: settings.autoApprove === "true"
    }
  });
});

app.post("/api/settings", (req, res) => {
  const { apiKey, apiBase, testEndpoint, webhookEnabled, autoProduct, autoApprove } = req.body || {};
  if (typeof apiKey === "string") {
    setSetting.run("apiKey", apiKey.trim());
  }
  if (typeof apiBase === "string") {
    setSetting.run("apiBase", apiBase.trim());
  }
  if (typeof testEndpoint === "string") {
    setSetting.run("testEndpoint", testEndpoint.trim());
  }
  if (typeof webhookEnabled === "boolean") {
    setSetting.run("webhookEnabled", webhookEnabled ? "true" : "false");
  }
  if (typeof autoProduct === "boolean") {
    setSetting.run("autoProduct", autoProduct ? "true" : "false");
  }
  if (typeof autoApprove === "boolean") {
    setSetting.run("autoApprove", autoApprove ? "true" : "false");
  }
  res.json({ status: "ok" });
});

app.post("/api/test-connection", async (req, res) => {
  const { testEndpoint } = getApiConfig();
  try {
    const response = await callCakto({ method: "get", path: testEndpoint });
    res.json({ ok: true, status: response.status, data: response.data });
  } catch (error) {
    res.status(error.response?.status || error.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.get("/api/products", async (req, res) => {
  try {
    const response = await callCakto({ method: "get", path: "/products" });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.post("/api/products", async (req, res) => {
  try {
    const response = await callCakto({ method: "post", path: "/products", data: req.body });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.put("/api/products/:id", async (req, res) => {
  try {
    const response = await callCakto({ method: "put", path: `/products/${req.params.id}`, data: req.body });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.delete("/api/products/:id", async (req, res) => {
  try {
    const response = await callCakto({ method: "delete", path: `/products/${req.params.id}` });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.post("/api/checkouts", async (req, res) => {
  try {
    const response = await callCakto({ method: "post", path: "/checkouts", data: req.body });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.get("/api/payments", async (req, res) => {
  try {
    const response = await callCakto({ method: "get", path: "/payments", params: req.query });
    const statuses = listPaymentStatus.all();
    res.json({ ok: true, data: response.data, localStatus: statuses });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.post("/api/payments/:id/refresh", async (req, res) => {
  try {
    const response = await callCakto({ method: "get", path: `/payments/${req.params.id}` });
    res.json({ ok: true, data: response.data });
  } catch (error) {
    res.status(error.response?.status || 500).json({
      ok: false,
      message: error.message,
      data: error.response?.data || null
    });
  }
});

app.post("/api/webhooks/cakto", (req, res) => {
  const webhookEnabled = fetchSetting("webhookEnabled", "true") !== "false";
  if (!webhookEnabled) {
    return res.status(403).json({ ok: false, message: "Webhooks disabled" });
  }
  const payload = req.body || {};
  webhookStmt.run(nowIso(), JSON.stringify(payload));
  const eventStatus = payload?.data?.status || payload?.status;
  const transactionId = payload?.data?.id || payload?.transaction_id || payload?.payment_id;
  if (eventStatus && transactionId && eventStatus.toLowerCase() === "paid") {
    updatePaymentStatus.run(transactionId, "paid", nowIso());
  }
  res.json({ ok: true });
});

app.get("/api/webhooks", (req, res) => {
  const events = db.prepare("SELECT id, received_at, payload FROM webhook_events ORDER BY id DESC LIMIT 100").all();
  res.json({ ok: true, data: events });
});

app.get("/api/logs", (req, res) => {
  const logs = db.prepare("SELECT id, created_at, direction, method, url, status, headers, body FROM logs ORDER BY id DESC LIMIT 200").all();
  res.json({ ok: true, data: logs });
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
