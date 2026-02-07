import { useEffect, useState } from "react";

const sections = [
  { id: "config", label: "Configuração API" },
  { id: "products", label: "Produtos" },
  { id: "checkouts", label: "Checkouts" },
  { id: "payments", label: "Pagamentos" },
  { id: "webhooks", label: "Webhooks" },
  { id: "logs", label: "Logs" }
];

const fetchJson = async (url, options) => {
  const response = await fetch(url, options);
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.message || "Erro na requisição");
    error.payload = data;
    throw error;
  }
  return data;
};

const formatJson = (value) => {
  if (!value) return "";
  return JSON.stringify(value, null, 2);
};

export default function App() {
  const [active, setActive] = useState("config");
  const [settings, setSettings] = useState({
    apiKey: "",
    apiBase: "",
    testEndpoint: "",
    webhookEnabled: true,
    autoProduct: false,
    autoApprove: false
  });
  const [configMessage, setConfigMessage] = useState("");
  const [products, setProducts] = useState([]);
  const [productForm, setProductForm] = useState({ name: "", description: "", price: "" });
  const [productResponse, setProductResponse] = useState("");
  const [checkoutResponse, setCheckoutResponse] = useState("");
  const [checkoutProductId, setCheckoutProductId] = useState("");
  const [payments, setPayments] = useState([]);
  const [paymentFilters, setPaymentFilters] = useState({ status: "", product_id: "" });
  const [paymentResponse, setPaymentResponse] = useState("");
  const [webhooks, setWebhooks] = useState([]);
  const [logs, setLogs] = useState([]);
  const [errorMessage, setErrorMessage] = useState("");

  const loadSettings = async () => {
    const data = await fetchJson("/api/settings");
    setSettings((prev) => ({ ...prev, ...data.settings }));
  };

  const loadProducts = async () => {
    const data = await fetchJson("/api/products");
    setProducts(Array.isArray(data.data) ? data.data : data.data?.data || []);
    setProductResponse(formatJson(data.data));
  };

  const loadPayments = async () => {
    const params = new URLSearchParams();
    if (paymentFilters.status) params.append("status", paymentFilters.status);
    if (paymentFilters.product_id) params.append("product_id", paymentFilters.product_id);
    const data = await fetchJson(`/api/payments?${params.toString()}`);
    setPayments(Array.isArray(data.data) ? data.data : data.data?.data || []);
    setPaymentResponse(formatJson({ api: data.data, localStatus: data.localStatus }));
  };

  const loadWebhooks = async () => {
    const data = await fetchJson("/api/webhooks");
    setWebhooks(data.data || []);
  };

  const loadLogs = async () => {
    const data = await fetchJson("/api/logs");
    setLogs(data.data || []);
  };

  useEffect(() => {
    loadSettings().catch(() => {});
  }, []);

  const handleSaveSettings = async () => {
    setConfigMessage("");
    setErrorMessage("");
    try {
      await fetchJson("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(settings)
      });
      setConfigMessage("Configurações salvas com sucesso.");
      await loadSettings();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const handleTestConnection = async () => {
    setConfigMessage("");
    setErrorMessage("");
    try {
      const data = await fetchJson("/api/test-connection", { method: "POST" });
      setConfigMessage(`Conexão OK (status ${data.status}).`);
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const handleCreateProduct = async () => {
    setErrorMessage("");
    try {
      const payload = {
        name: productForm.name,
        description: productForm.description,
        price: Number(productForm.price)
      };
      const data = await fetchJson("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
      setProductResponse(formatJson(data.data));
      await loadProducts();
    } catch (error) {
      setErrorMessage(error.message);
      setProductResponse(formatJson(error.payload));
    }
  };

  const handleDeleteProduct = async (id) => {
    setErrorMessage("");
    try {
      const data = await fetchJson(`/api/products/${id}`, { method: "DELETE" });
      setProductResponse(formatJson(data.data));
      await loadProducts();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const handleUpdateProduct = async (id) => {
    setErrorMessage("");
    try {
      const data = await fetchJson(`/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: productForm.name,
          description: productForm.description,
          price: Number(productForm.price)
        })
      });
      setProductResponse(formatJson(data.data));
      await loadProducts();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const handleCreateCheckout = async () => {
    setErrorMessage("");
    try {
      const data = await fetchJson("/api/checkouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: checkoutProductId })
      });
      setCheckoutResponse(formatJson(data.data));
    } catch (error) {
      setErrorMessage(error.message);
      setCheckoutResponse(formatJson(error.payload));
    }
  };

  const handleRefreshPayment = async (id) => {
    setErrorMessage("");
    try {
      const data = await fetchJson(`/api/payments/${id}/refresh`, { method: "POST" });
      setPaymentResponse(formatJson(data.data));
      await loadPayments();
    } catch (error) {
      setErrorMessage(error.message);
    }
  };

  const renderSection = () => {
    if (active === "config") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Credenciais e Conexão</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">API Key da Cakto</label>
                <input
                  className="input"
                  type="password"
                  placeholder="Cole sua API Key"
                  value={settings.apiKey}
                  onChange={(event) => setSettings({ ...settings, apiKey: event.target.value })}
                />
              </div>
              <div>
                <label className="label">Base URL da API</label>
                <input
                  className="input"
                  type="text"
                  placeholder="https://api.cakto.com"
                  value={settings.apiBase}
                  onChange={(event) => setSettings({ ...settings, apiBase: event.target.value })}
                />
              </div>
              <div>
                <label className="label">Endpoint de teste</label>
                <input
                  className="input"
                  type="text"
                  placeholder="/me"
                  value={settings.testEndpoint}
                  onChange={(event) => setSettings({ ...settings, testEndpoint: event.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="button-primary" onClick={handleSaveSettings}>
                Salvar configurações
              </button>
              <button className="button-secondary" onClick={handleTestConnection}>
                Testar conexão
              </button>
            </div>
            {configMessage && <p className="text-cyan-300">{configMessage}</p>}
            {errorMessage && <p className="text-rose-300">{errorMessage}</p>}
          </div>
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Controle de Recursos</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <Toggle
                label="Webhooks"
                checked={settings.webhookEnabled}
                onChange={(value) => setSettings({ ...settings, webhookEnabled: value })}
              />
              <Toggle
                label="Criação automática"
                checked={settings.autoProduct}
                onChange={(value) => setSettings({ ...settings, autoProduct: value })}
              />
              <Toggle
                label="Auto-aprovação"
                checked={settings.autoApprove}
                onChange={(value) => setSettings({ ...settings, autoApprove: value })}
              />
            </div>
          </div>
        </div>
      );
    }

    if (active === "products") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Criar ou editar produto</h2>
            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="label">Nome</label>
                <input
                  className="input"
                  value={productForm.name}
                  onChange={(event) => setProductForm({ ...productForm, name: event.target.value })}
                />
              </div>
              <div>
                <label className="label">Descrição</label>
                <input
                  className="input"
                  value={productForm.description}
                  onChange={(event) => setProductForm({ ...productForm, description: event.target.value })}
                />
              </div>
              <div>
                <label className="label">Valor</label>
                <input
                  className="input"
                  type="number"
                  value={productForm.price}
                  onChange={(event) => setProductForm({ ...productForm, price: event.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="button-primary" onClick={handleCreateProduct}>
                Criar produto
              </button>
              <button
                className="button-secondary"
                onClick={() => handleUpdateProduct(checkoutProductId)}
                disabled={!checkoutProductId}
              >
                Atualizar produto selecionado
              </button>
              <button className="button-secondary" onClick={loadProducts}>
                Atualizar lista
              </button>
            </div>
          </div>
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Produtos cadastrados</h2>
              <span className="badge">{products.length} itens</span>
            </div>
            <div className="grid gap-3">
              {products.map((product) => (
                <div key={product.id || product._id} className="rounded-lg border border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-sm text-slate-400">{product.description}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        className="button-secondary"
                        onClick={() => {
                          setCheckoutProductId(product.id || product._id || "");
                          setProductForm({
                            name: product.name || "",
                            description: product.description || "",
                            price: product.price || product.value || ""
                          });
                        }}
                      >
                        Selecionar
                      </button>
                      <button
                        className="button-secondary"
                        onClick={() => handleDeleteProduct(product.id || product._id)}
                      >
                        Excluir
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card space-y-3">
            <h2 className="text-xl font-semibold">Resposta da API</h2>
            <pre className="max-h-80 overflow-auto text-xs text-slate-200">{productResponse}</pre>
          </div>
        </div>
      );
    }

    if (active === "checkouts") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Gerar checkout</h2>
            <div>
              <label className="label">Produto selecionado</label>
              <select
                className="input"
                value={checkoutProductId}
                onChange={(event) => setCheckoutProductId(event.target.value)}
              >
                <option value="">Selecione um produto</option>
                {products.map((product) => (
                  <option key={product.id || product._id} value={product.id || product._id}>
                    {product.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="button-primary" onClick={handleCreateCheckout}>
                Gerar checkout
              </button>
              <button className="button-secondary" onClick={loadProducts}>
                Atualizar produtos
              </button>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-4">
              <p className="text-sm text-slate-300">Use o ID do checkout para abrir a página de pagamento.</p>
              <pre className="mt-3 max-h-80 overflow-auto text-xs text-slate-200">{checkoutResponse}</pre>
            </div>
          </div>
        </div>
      );
    }

    if (active === "payments") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Consultar pagamentos</h2>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="label">Status</label>
                <select
                  className="input"
                  value={paymentFilters.status}
                  onChange={(event) => setPaymentFilters({ ...paymentFilters, status: event.target.value })}
                >
                  <option value="">Todos</option>
                  <option value="paid">Pago</option>
                  <option value="pending">Pendente</option>
                  <option value="canceled">Cancelado</option>
                </select>
              </div>
              <div>
                <label className="label">Produto</label>
                <input
                  className="input"
                  value={paymentFilters.product_id}
                  onChange={(event) => setPaymentFilters({ ...paymentFilters, product_id: event.target.value })}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button className="button-primary" onClick={loadPayments}>
                Buscar pagamentos
              </button>
            </div>
          </div>
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Transações</h2>
              <span className="badge">{payments.length} itens</span>
            </div>
            <div className="grid gap-3">
              {payments.map((payment) => (
                <div key={payment.id || payment._id} className="rounded-lg border border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="font-semibold">ID: {payment.id || payment._id}</p>
                      <p className="text-sm text-slate-400">Status: {payment.status}</p>
                    </div>
                    <button
                      className="button-secondary"
                      onClick={() => handleRefreshPayment(payment.id || payment._id)}
                    >
                      Atualizar status
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="card space-y-3">
            <h2 className="text-xl font-semibold">Payload completo</h2>
            <pre className="max-h-80 overflow-auto text-xs text-slate-200">{paymentResponse}</pre>
          </div>
        </div>
      );
    }

    if (active === "webhooks") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <h2 className="text-xl font-semibold">Endpoint de Webhook</h2>
            <p className="text-sm text-slate-300">
              Configure na Cakto para enviar eventos para:
            </p>
            <code className="block rounded-lg bg-slate-950/70 p-3 text-sm text-cyan-300">
              {window.location.origin.replace(":5173", ":4000")}/api/webhooks/cakto
            </code>
            <button className="button-secondary" onClick={loadWebhooks}>
              Atualizar histórico
            </button>
          </div>
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Histórico de eventos</h2>
              <span className="badge">{webhooks.length} eventos</span>
            </div>
            <div className="grid gap-3">
              {webhooks.map((event) => (
                <div key={event.id} className="rounded-lg border border-slate-800 p-4">
                  <p className="text-sm text-slate-400">Recebido em {event.received_at}</p>
                  <pre className="mt-2 max-h-48 overflow-auto text-xs text-slate-200">
                    {formatJson(JSON.parse(event.payload))}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    if (active === "logs") {
      return (
        <div className="space-y-6">
          <div className="card space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Logs de requisições</h2>
              <button className="button-secondary" onClick={loadLogs}>
                Atualizar
              </button>
            </div>
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="rounded-lg border border-slate-800 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm text-slate-400">
                      {log.created_at} • {log.direction.toUpperCase()} • {log.method}
                    </p>
                    <span className="badge">{log.status || "-"}</span>
                  </div>
                  <p className="text-sm text-slate-300">{log.url}</p>
                  <pre className="mt-2 max-h-40 overflow-auto text-xs text-slate-200">
                    {formatJson({ headers: JSON.parse(log.headers || "{}"), body: JSON.parse(log.body || "{}") })}
                  </pre>
                </div>
              ))}
            </div>
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <div className="flex">
        <aside className="h-screen w-72 border-r border-slate-800 bg-slate-900/60 p-6">
          <div className="mb-8">
            <p className="text-xs uppercase tracking-[0.2em] text-cyan-300">CAKTO Sandbox</p>
            <h1 className="text-2xl font-semibold">Painel de testes</h1>
          </div>
          <nav className="space-y-2">
            {sections.map((section) => (
              <button
                key={section.id}
                className={`w-full rounded-lg px-4 py-2 text-left transition ${
                  active === section.id
                    ? "bg-cyan-500 text-slate-900"
                    : "text-slate-200 hover:bg-slate-800"
                }`}
                onClick={() => setActive(section.id)}
              >
                {section.label}
              </button>
            ))}
          </nav>
        </aside>
        <main className="flex-1 p-8">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-3xl font-semibold">{sections.find((s) => s.id === active)?.label}</h2>
              <p className="text-slate-400">Teste e valide cada etapa da integração com a Cakto.</p>
            </div>
            <div className="rounded-full border border-slate-800 bg-slate-900/60 px-4 py-2 text-xs text-slate-300">
              Ambiente sandbox
            </div>
          </div>
          {renderSection()}
        </main>
      </div>
    </div>
  );
}

function Toggle({ label, checked, onChange }) {
  return (
    <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-3">
      <span className="text-sm font-medium text-slate-200">{label}</span>
      <input
        type="checkbox"
        className="h-5 w-5 accent-cyan-400"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
    </label>
  );
}
