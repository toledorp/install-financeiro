# Regras de liquidação dos lançamentos manuais

Conforme decisão do responsável, pagamento e recebimento possuem datas independentes. Sem a respectiva data o valor permanece previsto; com a data, entra no saldo da conta vinculada. Exemplos fictícios em reais:

| A pagar | A receber | Datas preenchidas | Dashboard realizado | Saldo da conta |
| --- | --- | --- | --- | --- |
| 100 | 0 | nenhuma | zero | zero |
| 100 | 0 | pagamento | despesa 100 | -100 |
| 0 | 40 | recebimento | receita 40 | +40 |
| 100 | 40 | nenhuma | zero | zero |
| 100 | 40 | pagamento | despesa 100 | -100 |
| 100 | 40 | recebimento | receita 40 | +40 |
| 100 | 40 | ambas | despesa 100 e receita 40 | -60 |

A semana (1 a 5) e tipoDespesa são informações de classificação e não alteram o saldo. Sem conta vinculada não há efeito no saldo por conta. A revisão de importação retira a pendência dos indicadores após confirmação; o saldo continua baseado no movimento e conta.

A nova data de recebimento não migra automaticamente registros existentes. Antes de publicar, avaliar recebimentos manuais antigos cuja data tenha sido armazenada em dataPagamento e acordar correção segura. Relatórios e demais visões de saldo precisam de homologação com os dois lados antes da liberação.

## Índice de deduplicação: etapa de publicação pendente

O índice antigo, único e esparso para `bankAccountId` e `importFingerprint`,
pode impedir mais de um lançamento manual na mesma conta, mesmo sem impressão
digital. A definição corrigida usa filtro parcial para aplicar unicidade apenas
quando `importFingerprint` é uma string. Alterar o schema não substitui um
índice já existente no MongoDB.

Antes de publicar, planejar com o responsável uma janela controlada, cópia de
segurança e verificação das duplicidades de importação. Confirmar o índice e o
banco de destino; suspender gravações concorrentes, substituir explicitamente o
índice antigo pela definição parcial aprovada e verificar unicidade de importados
e múltiplos lançamentos manuais antes de reabrir gravações. Não executar
`syncIndexes` indiscriminadamente: ele pode remover outros índices. O índice foi
substituído apenas no banco temporário da homologação, nunca em produção.
