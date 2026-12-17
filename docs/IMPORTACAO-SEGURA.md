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

Na tela de lançamentos, os itens pendentes aparecem em uma fila própria. O usuário pode abrir **Editar classificação** e depois usar **Concluir revisão**. Transferências exigem origem e destino; resgates e estornos não possuem natureza dedicada no modelo atual e devem permanecer pendentes até uma decisão contábil explícita.

O parser monetário converte strings decimais diretamente em centavos. Isso evita rejeitar valores grandes como `1226597.59` por erro de representação binária.

## Homologação do CSV de janeiro de 2026

O arquivo homologado contém 333 movimentos e, após a correção do parser monetário, foi validado com:

- entradas: `R$ 2.067.008,62`;
- saídas: `R$ 2.059.052,19`;
- saldo inicial: `-R$ 7.956,43`;
- saldo final calculado: `R$ 0,00`.

Para a carga integrada, selecionar a conta correta e conferir:

- 333 linhas, datas e referências preservadas;
- totais de entradas e saídas contra a planilha;
- todos os lançamentos ligados à conta escolhida;
- lista de resgates, transferências, empréstimos, estornos e demais itens marcados;
- saldo inicial de `-7.956,43` em 31/12/2025 mais o movimento de janeiro;
- repetição do mesmo arquivo sem novos lançamentos e sem ocultar movimentos legítimos.

A carga integrada em `install_financeiro_dev` foi tentada com conta fictícia, mas a validação de sessão/conexão excedeu o timeout e retornou 503. A conta fictícia e a sessão temporária foram removidas; nenhum lançamento permaneceu gravado.

## Ativação posterior

1. Criar/confirmar um banco de homologação separado do Atlas de produção.
2. Fazer backup e validar restauração antes de qualquer carga real.
3. Homologar o CSV e OFX nesse banco com a conta correta e revisar todos os alertas.
4. Confirmar manualmente dashboard, saldo bancário, listagem e relatório da conta.
5. Publicar este código em uma janela controlada, mantendo `MVP_ENABLE_IMPORT=false`.
6. Após aprovação do cliente, alterar somente `MVP_ENABLE_IMPORT=true` no ambiente planejado do Render, sem importar dados na primeira inicialização.
7. Monitorar logs e primeira carga; manter o commit anterior disponível para rollback.

Nenhuma credencial, `.env.local`, configuração do Atlas, dado real ou serviço Render foi alterado nesta etapa.
# Atualização da homologação local

A conectividade foi recuperada e o teste integrado foi concluído em `install_financeiro_dev`, sem uso de produção. O CSV gravou 333 de 333 linhas, com os totais acima, saldo da conta fictícia em R$ 0,00 antes dos testes adicionais e duas pendências de revisão. A reimportação retornou 333 duplicidades. O teste de lote repetido gravou uma ocorrência e ignorou a repetida; o lote inválido retornou 400 sem alterar a contagem. Os dados temporários foram removidos e os contadores finais ficaram em zero.

Para preservar ocorrências legítimas que tenham todos os campos iguais, CSV e OFX enviados pela interface incluem a posição original (`sourceRow`) na impressão digital. A mesma posição no mesmo arquivo é idempotente. Se o banco não fornecer referência estável, reordenar ou inserir linhas antes de uma reimportação pode gerar uma identidade diferente; por isso a ordem do arquivo deve ser preservada. A referência bancária, inclusive quando aparece como `Documento:`, é apenas contexto e não transforma automaticamente a operação em DOC, TED ou PIX.
