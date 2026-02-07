# CAKTO Sandbox

Painel full stack para testar integrações reais com a API da Cakto. O projeto separa frontend (React + Tailwind) e backend (Node.js + Express) para permitir evolução modular.

## Requisitos

- Node.js 18+
- NPM 9+

## Configuração

1. Crie o arquivo `.env` dentro da pasta `server/` com os dados sensíveis:

```
CAKTO_API_KEY=cole_sua_api_key
CAKTO_API_BASE=https://api.cakto.com
CAKTO_TEST_PATH=/me
PORT=4000
```

2. Instale dependências em ambas as pastas:

```
cd server
npm install

cd ../client
npm install
```

## Como rodar

1. Inicie o backend:

```
cd server
npm run dev
```

2. Em outro terminal, inicie o frontend:

```
cd client
npm run dev
```

Acesse o painel em `http://localhost:5173`.

## Como testar webhooks

1. Garanta que o backend esteja rodando.
2. Configure o endpoint de webhook na Cakto para:

```
http://SEU_DOMINIO:4000/api/webhooks/cakto
```

3. Os eventos recebidos ficam visíveis na aba **Webhooks** do painel.

## Estrutura para novos gateways

- `server/index.js` centraliza chamadas HTTP. Adicione um novo cliente replicando a função `callCakto` com base em outra API.
- `client/src/App.jsx` possui as seções do painel. Novas integrações podem ser adicionadas como novas seções na sidebar.

## Observações

- Nenhum dado é mockado. Todas as operações são enviadas para a API configurada.
- Logs de requisição e respostas ficam disponíveis na aba **Logs**.
