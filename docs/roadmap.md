# INSTALL Central Financeira

## MVP

### Concluído

- [x] Dashboard inicial
- [x] MongoDB Atlas
- [x] Mongoose
- [x] Health Check
- [x] Transactions API
- [x] Listagem de lançamentos
- [x] Cadastro de lançamentos

### Próximos Passos

- [x] Dashboard Dinâmico
- [x] Edição de lançamento
- [x] Exclusão de lançamento
- [ ] Centros de custo
- [ ] Plano de contas
- [x] Cadastro de contas bancárias
- [x] Importação CSV e OFX
- [ ] Conciliação bancária persistente

## Versões

### v0.1.0

Estrutura base do sistema.

**Entregue**

- [x] Next.js 15
- [x] Shadcn UI
- [x] MongoDB Atlas
- [x] Mongoose
- [x] API Health
- [x] API Transactions (GET)
- [x] API Transactions (POST)
- [x] Dashboard inicial
- [x] Tela de listagem
- [x] Tela de novo lançamento

### v0.2.0 (Planejado)

- [x] Dashboard Dinâmico
- [x] Cards alimentados por dados reais
- [x] API Dashboard

### v0.3.0 (Planejado)

- [ ] Centros de Custo
- [ ] Plano de Contas
- [ ] Relatórios Financeiros

### v0.4.0 (Planejado)

- [x] Importação CSV/OFX
- [x] Pré-visualização de importação
- [ ] Mapeamento avançado de colunas

### v0.5.0 (Planejado)

- [ ] Conciliação Bancária persistente
- [ ] Identificação automática de lançamentos
- [ ] Tratamento de divergências
- [x] Associação de lançamentos a contas bancárias
- [x] Transferências entre contas próprias
- [x] Detecção automática de transferências na importação

## Preparacao de producao

- [x] Conexao Mongoose reutilizavel sem falha durante o build
- [x] Selecao opcional do banco por `MONGODB_DB`
- [x] Health check com ping real e status HTTP 503 em indisponibilidade
- [x] Documentacao da separacao `test` / desenvolvimento / producao
- [ ] Configurar variaveis e IPs de saida no Render/Vercel
- [ ] Criar `install_financeiro_dev` e `install_financeiro_prod` apos aprovacao

## Release MVP v0.1.0

- [x] Branch de release criada sem alterar `develop`
- [x] Autenticação com sessões, logout, expiração e rate limit persistente
- [x] APIs financeiras protegidas e health check público sanitizado
- [x] Importação, conciliação, transferências e modo demonstração desabilitados por padrão
- [x] Formulário manual com classificação financeira e datas de vencimento/pagamento
- [x] Dashboard separado entre realizado, previsto e saldo bancário inicial
- [x] Blueprint para serviço único Next.js no Render
- [ ] Configurar segredos no Render sem versioná-los
- [ ] Criar banco e usuário de produção no Atlas com permissões mínimas
- [ ] Executar testes de fumaça no ambiente de produção antes de liberar ao cliente

## Backlog Técnico

### Alta Prioridade

- [ ] Dashboard Dinâmico
- [ ] API Dashboard
- [ ] Totais por tipo de lançamento
- [ ] Totais por status

### Média Prioridade

- [ ] Centro de Custos
- [ ] Plano de Contas
- [ ] Relatórios PDF
- [ ] Exportação Excel

### Baixa Prioridade

- [ ] Conciliação Bancária
- [ ] OCR de Notas Fiscais
- [ ] Integração Banco Inter
- [ ] Integração Sicredi
