# Pull Request — MVP v0.1.0

## Resumo

Entrega do MVP do INSTALL Central Financeira para uso inicial pelo cliente, com operações financeiras manuais, dashboard, contas bancárias e autenticação por sessão.

## Incluído

- Login e logout com hash `scrypt`.
- Sessões persistentes, expiração, CSRF e rate limit persistente.
- APIs financeiras protegidas.
- Lançamentos manuais de receitas e despesas.
- Contas bancárias.
- Dashboard realizado e previsto.
- Precisão monetária e datas financeiras compartilhadas.
- Transferências protegidas e importação/conciliação/demonstração desabilitadas no MVP.
- Deploy preparado para um Web Service Next.js no Render.

## Evidências

- Branch: `release/mvp-v0.1.0`.
- Login manual homologado pelo responsável com HTTP 200.
- Dashboard e APIs financeiras de leitura retornaram HTTP 200.
- Sessão registrada em `authsessions`.
- Banco utilizado na homologação: `install_financeiro_dev`.
- Suíte automatizada: 73/73 aprovada.

## Pendências operacionais

- Configurar os segredos de produção no Render.
- Criar/confirmar usuário dedicado e permissões mínimas em `install_financeiro_prod`.
- Autorizar a rede de saída do Render no Atlas.
- Executar smoke test após o deploy.
- Validar restauração de backup em banco isolado.

## Segurança

Não incluir `.env.local`, credenciais, hashes, tokens, URIs privadas ou dados reais no PR.
