# INSTALL Central Financeira — Status do MVP

Atualizado em: 14/12/2026

## Estado atual

- Branch: `release/mvp-v0.1.0`.
- Último commit: `6c84c71` — `fix(auth): persist local configuration and fix session index`.
- Diretório de trabalho: limpo.
- Arquitetura: Next.js único no Render, MongoDB Atlas e comunicação same-origin.
- Banco de homologação: `install_financeiro_dev`.
- Servidores locais: encerrados; portas 3000, 3001 e 3003 livres no último check.

## IMPLEMENTADO

- Autenticação por sessão, hash de senha `scrypt`, CSRF e rate limit persistente.
- Configuração local persistente via `scripts/configure-auth.ps1 -Persist`.
- Correção do formato de usuário único para array JSON.
- Escape dos delimitadores `$` do hash `scrypt` ao persistir no `.env.local`, evitando expansão pelo carregador de ambiente do Next.js.
- Remoção do índice de campo duplicado `expiresAt`, preservando o índice TTL explícito.
- Diagnóstico sanitizado de falhas no login.
- `.env.local` protegido pelo `.gitignore` e não versionado.

## TESTADO

- Suíte automatizada: 72 testes aprovados.
- Formato carregado pelo Next.js: um usuário em array JSON, hash com três partes `scrypt` e segredo com comprimento válido.
- Ciclo isolado de autenticação aprovado: geração → hash → JSON → persistência → carregamento pelo `@next/env` → verificação.
- `MONGODB_DB` carregado como `install_financeiro_dev`.
- `git diff --check`: aprovado.
- Build, lint e typecheck foram executados durante a implementação; revisar novamente antes do release remoto se houver novas alterações.

## VALIDADO FUNCIONALMENTE

- A rota de login chegou a responder HTTP 200 em uma instância local durante a investigação.
- A validação completa e reproduzível de login, dashboard e logout não foi concluída pelo agente porque as requisições ao Atlas sofreram timeout na etapa de conexão.

## BLOQUEADO

- Homologação HTTP completa contra MongoDB Atlas a partir do ambiente do agente: timeout em `database-connection`.
- Não há evidência de falha de formato de credencial após a correção; o HTTP 401 restante deve ser validado com a senha correspondente ao usuário persistido.

## PENDENTE

1. Executar o smoke test real no terminal do usuário, usando exclusivamente `install_financeiro_dev`.
2. Confirmar HTTP 200 no login, cookies de sessão, dashboard autenticado, logout e rejeição posterior com HTTP 401.
3. Substituir a credencial fictícia local por uma credencial de homologação escolhida pelo responsável, usando `configure-auth.ps1 -Persist`.
4. Revalidar a configuração de produção no Render sem reutilizar segredos locais.

## Critério de aceite

O MVP só deve ser classificado como pronto para uso real após o smoke test funcional de autenticação e operações financeiras no ambiente de desenvolvimento, seguido da configuração independente de produção.
