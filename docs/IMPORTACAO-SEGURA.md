# Importação segura de extratos

## Fluxo implementado

1. O usuário escolhe uma conta ativa; banco, nome e número aparecem no seletor, na prévia e na confirmação.
2. CSV e OFX são lidos no navegador e exibem data de movimento, descrição, tipo, valor, situação, conta e referência quando disponível.
3. A gravação só é confirmada depois da conferência de quantidade, entradas, saídas e alertas de classificação.
4. O servidor exige uma conta ativa válida e grava o mesmo `bankAccountId` em todas as linhas do lote.

O limite permanece em 1.000 linhas. Linhas inválidas impedem o lote antes de qualquer gravação. Falhas de banco durante a gravação são reportadas por linha; linhas já gravadas permanecem gravadas e a resposta informa contagem, duplicados e falhas.

## Duplicidade

Cada importação grava uma impressão digital com conta, origem, tipo, descrição, valor, situação e datas. Se o arquivo fornecer uma referência externa (por exemplo, `FITID` do OFX), ela identifica o movimento dentro da conta e origem. O índice único e a verificação anterior protegem também contra duas tentativas concorrentes.

Movimentos com mesma data e valor, mas descrição ou demais dados diferentes, não são descartados automaticamente. A limitação é que um CSV sem referência e com todos os campos idênticos será considerado repetido; a revisão manual deve ser usada quando o banco não fornece identificador estável.

## Classificação

OFX fornece direção e valor bancários, mas não confirma se o movimento é receita, despesa, transferência, resgate, empréstimo ou estorno. Por isso, todo OFX fica marcado para revisão. CSVs classificados como transferência, empréstimo ou investimento, e descrições com indícios de resgate, estorno, reembolso ou transferência, também ficam marcados. Esses itens não entram nos indicadores operacionais do dashboard enquanto estiverem marcados, embora o saldo bancário continue representando os movimentos de caixa gravados.

O sistema não inventa uma regra contábil para transformar esses casos em receita ou despesa. A edição/triagem da classificação continua sendo uma etapa de homologação.

## Homologação do CSV de janeiro de 2026

O arquivo com 333 movimentos não está presente no workspace desta etapa, portanto sua aceitação e a lista exata de registros para revisão ainda não foram verificadas. Em ambiente isolado, selecionar a conta correta, carregar o arquivo e conferir:

- 333 linhas, datas e referências preservadas;
- totais de entradas e saídas contra a planilha;
- todos os lançamentos ligados à conta escolhida;
- lista de resgates, transferências, empréstimos, estornos e demais itens marcados;
- saldo inicial de `-7.956,43` em 31/12/2025 mais o movimento de janeiro;
- repetição do mesmo arquivo sem novos lançamentos e sem ocultar movimentos legítimos.

## Ativação posterior

1. Criar/confirmar um banco de homologação separado do Atlas de produção.
2. Fazer backup e validar restauração antes de qualquer carga real.
3. Homologar o CSV e OFX nesse banco com a conta correta e revisar todos os alertas.
4. Confirmar manualmente dashboard, saldo bancário, listagem e relatório da conta.
5. Publicar este código em uma janela controlada, mantendo `MVP_ENABLE_IMPORT=false`.
6. Após aprovação do cliente, alterar somente `MVP_ENABLE_IMPORT=true` no ambiente planejado do Render, sem importar dados na primeira inicialização.
7. Monitorar logs e primeira carga; manter o commit anterior disponível para rollback.

Nenhuma credencial, `.env.local`, configuração do Atlas, dado real ou serviço Render foi alterado nesta etapa.
