# INSTALL Central Financeira

Base inicial com Next.js 15, App Router, TypeScript, Tailwind CSS e Shadcn UI.

## Desenvolvimento

```bash
npm install
npm run dev
```

A aplicacao fica disponivel em http://localhost:3000. Use `npm run build`, `npm run lint`, `npm run typecheck` e `npm run format:check` para verificar o projeto.

## Estrutura

- `src/app`: paginas e futuros Route Handlers em `api`.
- `src/components`: componentes compartilhados e componentes Shadcn em `ui`.
- `src/lib`: utilitarios e preparacao para autenticacao em `auth`.
- `src/services`: regras e orquestracao de servicos.
- `src/repositories`: acesso a dados.
- `src/hooks`: hooks compartilhados.
- `src/types`: tipos compartilhados.

Configure `MONGODB_URI` em `.env.local` com a string de conexao do MongoDB. O banco usado e o indicado na URI; sem um nome, o MongoDB usa `test`. Nunca versione credenciais.

Se consultas DNS SRV falharem no ambiente local, defina opcionalmente `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` e reinicie o servidor. Essa configuracao altera os servidores DNS usados pelo processo Node para consultas DNS. O endereco IP da aplicacao tambem precisa estar autorizado na lista de acesso do Atlas.

## Arquitetura de producao

- Frontend: Vercel.
- Backend/API: Render Web Service usando `render.yaml`.
- Banco: MongoDB Atlas, acessado somente pelo backend.

### Variaveis da Vercel

Configure `NEXT_PUBLIC_API_URL` com a URL publica do Web Service do Render, por exemplo `https://install-financeiro-api.onrender.com`. Essa variavel e publica e nao pode conter credenciais.

### Variaveis do Render

Configure no servico `install-financeiro-api`:

- `MONGODB_URI`: string privada de conexao do Atlas;
- `FRONTEND_URL`: URL publica da Vercel, sem barra final.

O arquivo `render.yaml` configura build, start e health check. O `MONGODB_URI` nunca deve ser commitado.

### MongoDB Atlas

Libere no Atlas os IPs de saida do servico Render (ou use a opcao de IP dedicado da plataforma). O navegador do cliente nao precisa ser adicionado a lista, pois ele chama a API por HTTPS e somente o backend conecta no MongoDB.

### Mobile first

As telas usam layout de uma coluna por padrao e expandem para duas ou mais colunas em `sm`, `md`, `lg` e `xl`. Campos e botoes principais possuem alvos de toque maiores em telas pequenas; tabelas extensas usam rolagem horizontal para nao quebrar o layout.
