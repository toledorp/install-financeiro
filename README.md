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

Configure `MONGODB_URI` em `.env.local` com a string de conexao do MongoDB. O banco usado e o indicado na URI; sem um nome, o MongoDB usa `test`. `MONGODB_DB`, quando preenchida, sobrescreve o banco da URI. Nunca versione credenciais.

### Separacao de ambientes MongoDB

O banco existente `test` e preservado e continua sendo o fallback quando `MONGODB_DB` nao estiver configurada. A estrategia planejada e:

- desenvolvimento: `MONGODB_DB=install_financeiro_dev`;
- producao: `MONGODB_DB=install_financeiro_prod`;
- legado/compatibilidade atual: `MONGODB_DB` vazio e banco `test` definido pela URI ou pelo fallback do MongoDB.

Esta etapa nao cria, copia, migra ou exclui bancos e colecoes. A separacao futura deve ser feita por variaveis de ambiente distintas no Render, com uma URI/usuario apropriados para cada ambiente.

Se consultas DNS SRV falharem no ambiente local, defina opcionalmente `MONGODB_DNS_SERVERS=1.1.1.1,8.8.8.8` e reinicie o servidor. Essa configuracao altera os servidores DNS usados pelo processo Node para consultas DNS. O endereco IP da aplicacao tambem precisa estar autorizado na lista de acesso do Atlas.

## Arquitetura de produção do MVP

O MVP é implantado como um único Web Service Next.js no Render: frontend, páginas e APIs usam o mesmo domínio HTTPS. O navegador não conecta diretamente ao MongoDB Atlas e nenhuma configuração da Vercel é necessária nesta fase.

Configure no Render, sem versionar valores:

- `MONGODB_URI`: string privada do Atlas;
- `MONGODB_DB=install_financeiro_prod`;
- `MONGODB_DNS_SERVERS`, somente se o ambiente exigir DNS explícito;
- `MVP_AUTH_SESSION_SECRET`: segredo aleatório com pelo menos 32 caracteres;
- `MVP_AUTH_USERS`: JSON com usuários previamente autorizados e hashes `scrypt`;
- `MVP_ENABLE_IMPORT=false`, `MVP_ENABLE_RECONCILIATION=false`, `MVP_ENABLE_TRANSFERS=false` e `MVP_ENABLE_DEMO=false`.

`NEXT_PUBLIC_API_URL` deve permanecer vazio no serviço único para que as chamadas sejam same-origin. `FRONTEND_URL` pode ficar vazio; ele só é necessário para cenários futuros com frontend separado. O `render.yaml` configura build, start e health check. Nenhum segredo deve aparecer no repositório.

### Primeiro usuário

1. Gere localmente um hash `scrypt` para uma senha forte, sem gravar a senha em arquivo ou commit. A função usada pela aplicação é `hashPassword` em [`src/lib/auth-crypto.ts`](./src/lib/auth-crypto.ts).
2. Configure `MVP_AUTH_USERS` no Render com o JSON do usuário e o hash gerado.
3. Configure `MVP_AUTH_SESSION_SECRET` com um valor aleatório independente.
4. Faça um deploy controlado e teste login, logout, expiração e bloqueio de API sem sessão.

Não existe cadastro público nem credencial padrão. Se os segredos obrigatórios estiverem ausentes, a autenticação falha de forma segura e o sistema não deve ser liberado ao cliente.

Para configurar a autenticação local sem alterar `.env.local`, execute no PowerShell 5.1:

```powershell
.\scripts\configure-auth.ps1
npm run dev
```

O script solicita o usuário e a senha de forma segura, reutiliza `hashPassword`, configura somente a sessão atual do PowerShell e não imprime hashes ou segredos.

### Backup, restauração e rollback

- Configure backups e retenção no MongoDB Atlas antes de gravar dados de produção; valide uma restauração em ambiente separado.
- Antes de cada atualização, registre o commit implantado e confirme o health check `/api/health`.
- Em falha, reverta o serviço para o último commit aprovado no Render; não execute migrações automáticas nesta versão.
- A restauração de dados deve ser feita somente com procedimento aprovado e nunca contra o banco `test` ou `install_financeiro_dev`.

### MongoDB Atlas

Libere no Atlas os IPs de saida do servico Render (ou use a opcao de IP dedicado da plataforma). O navegador do cliente nao precisa ser adicionado a lista, pois ele chama a API por HTTPS e somente o backend conecta no MongoDB.

### Mobile first

As telas usam layout de uma coluna por padrao e expandem para duas ou mais colunas em `sm`, `md`, `lg` e `xl`. Campos e botoes principais possuem alvos de toque maiores em telas pequenas; tabelas extensas usam rolagem horizontal para nao quebrar o layout.
