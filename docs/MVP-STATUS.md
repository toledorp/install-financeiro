# INSTALL Central Financeira — Status do MVP

Atualizado em: 14/12/2026

## Estado atual

- Branch: `release/mvp-v0.1.0`.
- Último commit: `bab39f7` — `docs(mvp): prepare release and recovery procedures`.
- Diretório de trabalho: limpo.
- Arquitetura: Next.js único no Render, MongoDB Atlas e comunicação same-origin.
- Banco de homologação: `install_financeiro_dev`.
- Servidor local homologado pelo responsável na porta 3000.

## IMPLEMENTADO

- Autenticação por sessão, hash de senha `scrypt`, CSRF e rate limit persistente.
- Configuração local persistente via `scripts/configure-auth.ps1 -Persist`.
- Correção do formato de usuário único para array JSON.
- Escape dos delimitadores `$` do hash `scrypt` ao persistir no `.env.local`, evitando expansão pelo carregador de ambiente do Next.js.
- Remoção do índice de campo duplicado `expiresAt`, preservando o índice TTL explícito.
- Diagnóstico sanitizado de falhas no login.
- `.env.local` protegido pelo `.gitignore` e não versionado.

## TESTADO

- Suíte automatizada: 73 testes aprovados.
- Formato carregado pelo Next.js: um usuário em array JSON, hash com três partes `scrypt` e segredo com comprimento válido.
- Ciclo isolado de autenticação aprovado: geração → hash → JSON → persistência → carregamento pelo `@next/env` → verificação.
- `MONGODB_DB` carregado como `install_financeiro_dev`.
- `git diff --check`: aprovado.
- Build, lint e typecheck foram executados durante a implementação; revisar novamente antes do release remoto se houver novas alterações.

## VALIDADO FUNCIONALMENTE

- Usuário `installadmin` autenticado manualmente.
- `POST /api/auth/login`: HTTP 200.
- `GET /`: HTTP 200.
- `GET /api/bank-accounts`: HTTP 200.
- `GET /api/transactions`: HTTP 200.
- `GET /api/dashboard`: HTTP 200.
- Dashboard carregado normalmente.
- Sessão registrada em `authsessions`.
- MongoDB de desenvolvimento operacional.
- Documentação de release, recuperação, rollback e PR preparada em `docs/MVP-RELEASE.md` e `docs/PR-MVP.md`.

## BLOQUEADO

- Nenhum bloqueador de autenticação conhecido.
- Testes que exigem a sessão do responsável devem continuar sendo executados no terminal/navegador do responsável.

## PENDENTE

1. Homologar CRUD financeiro com a sessão autenticada do responsável.
2. Confirmar logout, revogação e rejeição posterior da sessão.
3. Finalizar configuração independente de produção no Render.
4. Executar validação de restauração de backup em ambiente isolado.

## Critério de aceite

O MVP só deve ser classificado como pronto para uso real após o smoke test funcional de autenticação e operações financeiras no ambiente de desenvolvimento, seguido da configuração independente de produção.
