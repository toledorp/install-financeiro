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
