# INSTALL Central Financeira — Status do MVP

Atualizado em: 16/12/2026

## Estado atual

- Branch: `release/mvp-v0.1.0`.
- Última atualização de código: `fix(mvp): prevent dashboard crash on serialized financial dates`, sobre o checkpoint `fe15abe`.
- Diretório de trabalho: correção local de datas serializadas validada; sem push, merge ou deploy nesta etapa.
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

## Correção do dashboard — 16/12/2026

- Base confirmada: branch `release/mvp-v0.1.0`, checkpoint `fe15abe`, árvore inicialmente limpa e baseline de 78 testes.
- Causa raiz: campos `dataPagamento`/`dataVencimento` são `Date` no schema Mongoose; `GET /api/transactions` retorna documentos lean via `Response.json`, serializando-os como ISO UTC (`2026-12-01T00:00:00.000Z`). O formatador de exibição exigia somente a data civil `YYYY-MM-DD` e lançava `FinancialDateError`.
- Correção: `formatCivilDate` aceita data civil, Date válido e ISO UTC do contrato JSON; valida calendário e horário antes de exibir `DD/MM/AAAA`, sem conversão para o fuso local. Ausências exibem “Data não informada” e valores inválidos exibem “Data inválida”, sem inventar datas.
- Dashboard: seleção financeira preservada (pagamento para Pago; vencimento nos demais casos), sem fallback para `createdAt`. Conversões inválidas não interrompem filtros ou fluxo mensal; sem filtro temporal o registro permanece disponível, mas nenhuma data fictícia é atribuída a um mês ou período.
- Revisados todos os usos de `formatCivilDate`: dashboard, relatório bancário e exportação CSV. O relatório também usa a indicação explícita para ausência.
- Validação de cadastro, normalização estrita e regras de cálculo financeiro não foram flexibilizadas. Nenhum registro foi consultado ou alterado diretamente no MongoDB; autenticação, credenciais, permissões e `.env.local` não foram modificados.
- Regressões comportamentais: resposta `Response.json` contendo Dates (como na API), ISO UTC, datas civis, null/undefined/vazio, tipos inválidos, calendário impossível, horário inválido e fusos UTC, America/Sao_Paulo e Pacific/Kiritimati. Testes executam o formatador e verificam resultados, não apenas texto-fonte.
- Validações aprovadas: `npm run lint`, `npm run typecheck`, `npm test` (81/81, sem falhas ou skips), `npm run build` e `git diff --check`.
- Correção técnica validada localmente. A confirmação visual do dashboard com a sessão do responsável permanece pendente; não declarar homologação final concluída somente com os testes automatizados.
- Entrega desta etapa exclusivamente em commit local, sem push, merge ou deploy.