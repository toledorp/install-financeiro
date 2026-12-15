# INSTALL Central Financeira — Status do MVP

Atualizado em: 15/12/2026

## Estado atual

- Branch: `release/mvp-v0.1.0`.
- Última atualização de código: `08a580d` — `fix(mvp): stabilize sessions and dashboard indicators`.
- Diretório de trabalho: alterações de homologação pendentes neste checkpoint.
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
- HOM-08/HOM-09: validação de sessão agora inicializa a conexão Mongoose compartilhada antes da consulta, reduzindo 503 após reinício e preservando sessões válidas.
- HOM-02: saldo das contas bancárias considera somente receitas e despesas com status `Pago`; pendências permanecem no saldo previsto.
- HOM-03/HOM-04/HOM-07: indicadores do dashboard foram rotulados conforme seus cálculos e passaram a exibir recebimentos e pagamentos vencidos separadamente.
- HOM-06: filtros, fluxo mensal e data exibida para os lançamentos usam a data financeira; `createdAt` não é usado como substituto silencioso.
- HOM-10: o saldo consolidado exibe indisponibilidade (`—`) durante falha de carregamento, em vez de apresentar zero como valor confirmado.
- HOM-01: o formulário mantém o ObjectId como valor enviado e exibe banco, nome e número como rótulo amigável da conta.
- Suíte após as correções: 74 testes aprovados; lint, typecheck e build aprovados.
- Ajustes finais de interface e segurança implementados: seletor amigável, logout pelo menu, datas civis sem deslocamento e fluxo financeiro rotulado pelas datas financeiras.
- Suíte após os ajustes finais: 78 testes aprovados; lint, typecheck, build e `git diff --check` aprovados.
- Documentação de release, recuperação, rollback e PR preparada em `docs/MVP-RELEASE.md` e `docs/PR-MVP.md`.

## BLOQUEADO

- Nenhum bloqueador de autenticação conhecido.
- Testes que exigem a sessão do responsável devem continuar sendo executados no terminal/navegador do responsável.
- A revogação real da sessão e o logout ainda precisam de confirmação manual com a sessão autenticada do responsável.

## PENDENTE

1. Homologar CRUD financeiro com a sessão autenticada do responsável.
2. Confirmar logout, revogação e rejeição posterior da sessão.
3. Finalizar configuração independente de produção no Render.
4. Executar validação de restauração de backup em ambiente isolado.
5. Homologar manualmente o logout pelo menu Administrador e confirmar rejeição da sessão revogada.

## Critério de aceite

O MVP só deve ser classificado como pronto para uso real após o smoke test funcional de autenticação e operações financeiras no ambiente de desenvolvimento, seguido da configuração independente de produção.
