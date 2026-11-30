# Editais de Exemplo

Esta pasta deve conter PDFs de editais reais para teste da análise de IA.

## Arquivo Necessário

- `exemplo-caixa.pdf` — Edital real da Caixa (imóveis) para testar o Módulo 3

## Como Obter

1. Acesse https://venda-imoveis.caixa.gov.br/
2. Baixe um edital de leilão real (PDF)
3. Salve como `exemplo-caixa.pdf` nesta pasta

## Notas

- O PDF deve ser **pesquisável** (não imagem escaneada) para que a extração de texto funcione
- Se o PDF for uma imagem, a API retornará erro `PDF_READ_ERROR`
- No MVP, apenas os primeiros 12 lotes do seed apontam para este PDF
- No Ciclo 2, o scraper fará download automático dos editais

## Estrutura Esperada do Edital

O prompt da IA espera encontrar no texto:
- Valor de avaliação e lance mínimo
- Endereço completo do imóvel
- Condição de ocupação (livre/ocupado)
- Dívidas de condomínio e IPTU
- Regras de pagamento (entrada, parcelas, financiamento)
- Ações judiciais ou restrições
- Data e modalidade do leilão