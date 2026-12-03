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

O driver MongoDB esta instalado para uma integracao futura com o Atlas; nenhuma conexao e criada nesta etapa. Quando necessario, copie `.env.example` para `.env.local` e configure as variaveis localmente ou na Vercel. Nunca versione credenciais. Autenticacao e endpoints ainda nao foram implementados.
