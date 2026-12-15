# Release MVP v0.1.0

## Arquitetura

- Um Web Service Next.js no Render.
- Frontend e APIs no mesmo domínio HTTPS.
- MongoDB Atlas separado por ambiente.
- Banco de produção planejado: `install_financeiro_prod`.
- O navegador nunca acessa o MongoDB diretamente.

## Configuração do Render

Preencher no serviço, sem versionar valores:

- `MONGODB_URI`: URI privada do usuário dedicado de produção.
- `MONGODB_DB=install_financeiro_prod`.
- `MONGODB_DNS_SERVERS`: somente se necessário no ambiente Render.
- `MVP_AUTH_USERS`: array JSON com hashes `scrypt`.
- `MVP_AUTH_SESSION_SECRET`: segredo aleatório com pelo menos 32 caracteres.
- `MVP_AUTH_SESSION_TTL_SECONDS=28800`.
- `MVP_AUTH_RATE_LIMIT_WINDOW_SECONDS=900`.
- `MVP_AUTH_RATE_LIMIT_MAX_ATTEMPTS=5`.
- `MVP_ENABLE_IMPORT=false`.
- `MVP_ENABLE_RECONCILIATION=false`.
- `MVP_ENABLE_TRANSFERS=false`.
- `MVP_ENABLE_DEMO=false`.
- `NEXT_PUBLIC_API_URL`: vazio no serviço único.
- `FRONTEND_URL`: vazio no serviço único.

Blueprint atual:

- Build: `npm ci && npm run build`.
- Start: `npm start`.
- Health check: `/api/health`.
- Plano atual: free; revisar limites antes de liberar uso intenso.

## Checklist pré-publicação

1. Criar usuário dedicado do Atlas somente para `install_financeiro_prod`.
2. Conceder `readWrite` apenas nas coleções `transactions`, `bankaccounts`, `authsessions` e `authratelimits`.
3. Autorizar os IPs de saída do Render no Atlas.
4. Configurar os segredos diretamente no Render.
5. Confirmar que nenhum segredo local foi copiado para produção.
6. Fazer deploy controlado da branch de release.
7. Confirmar `/api/health` com HTTP 200.
8. Testar login, dashboard, CRUD manual e logout.
9. Verificar que importação, conciliação, transferências e demonstração continuam bloqueadas.

## Backup e recuperação

Os comandos abaixo são modelos para execução manual autorizada. Não executá-los contra `test` ou `install_financeiro_dev`.

Backup compactado, sem imprimir a URI:

```powershell
$backup = Join-Path $env:TEMP "install-financeiro-prod-$(Get-Date -Format yyyyMMdd-HHmmss).archive.gz"
mongodump --uri $env:MONGODB_URI --db install_financeiro_prod --archive=$backup --gzip
```

Antes de restaurar, usar um banco isolado de validação. Nunca restaurar diretamente sobre o banco de produção sem aprovação e janela de manutenção:

```powershell
mongorestore --uri $env:MONGODB_URI --archive=$backup --gzip --nsFrom="install_financeiro_prod.*" --nsTo="install_financeiro_restore_check.*"
```

Validar a restauração por contagem de documentos, índices e smoke test da aplicação. Armazenar o arquivo de backup fora do repositório, com acesso restrito e retenção definida pelo responsável.

## Rollback da aplicação

1. Identificar o último commit aprovado no Render.
2. Reverter o serviço para esse commit pelo painel do Render.
3. Confirmar `/api/health`.
4. Testar login e leitura do dashboard.
5. Não executar migrações destrutivas ou alterações automáticas de dados durante o rollback.

## Pull Request

O PR deve incluir os commits da branch `release/mvp-v0.1.0`, o resultado dos testes automatizados, a homologação manual do login e a lista de pendências operacionais. Não incluir `.env.local`, hashes, segredos, URIs ou dados financeiros reais.
