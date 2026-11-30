# Instituições de Leilões no Brasil - Pesquisa para Scraping

## Bancos Públicos (Imóveis Retomados)

### 1. Caixa Econômica Federal ⚠️ **DIFÍCIL**
- **Site**: https://venda-imoveis.caixa.gov.br
- **Proteção**: Radware Bot Manager (muito forte)
- **Estrutura**: ASP.NET WebForms legado
- **Detalhes**: 
  - Busca: `busca-imovel.asp`
  - Detalhe: `detalhe-imovel.asp` (POST com hdnimovel)
  - Imagens: `/fotos/F{id}{num}.jpg`
  - Paginação: hidden inputs hdnImov1-18
- **Status**: Bloqueado por Radware - precisa de proxy residencial ou API alternativa

### 2. Banco do Brasil 🟡 **MÉDIO**
- **Site**: https://vendas.imoveisbb.com.br
- **Alternativa**: https://www.bb.com.br/pbb/pagina-inicial/imoveis-a-venda
- **Possível API**: Verificar network requests
- **Estrutura**: Site mais moderno, pode ter API REST

### 3. BNDES
- **Site**: https://www.bndes.gov.br/wps/portal/site/home/imoveis
- **Menos comum** para varejo

---

## Bancos Privados

### 4. Bradesco 🟡 **MÉDIO**
- **Site**: https://leiloes.bradesco.com.br
- **Parceiro**: VIP Leilões, Sodré Santoro
- **Possível API**: Verificar

### 5. Itaú 🟡 **MÉDIO**
- **Site**: https://leiloes.itau.com.br
- **Parceiro**: Freitas Leilões, Zuk
- **Estrutura**: Pode usar plataforma de leiloeiro terceirizada

### 6. Santander 🟡 **MÉDIO**
- **Site**: https://leiloes.santander.com.br
- **Parceiro**: Leiloeiros credenciados

---

## Leiloeiros Oficiais / Plataformas de Leilão (MAIS ACESSÍVEIS)

### 7. VIP Leilões 🟢 **FÁCIL**
- **Site**: https://www.vipleiloes.com.br
- **API**: Possui API pública para busca
- **Dados**: Imóveis, veículos, bens diversos
- **Formato**: JSON via endpoints internos

### 8. Sodré Santoro 🟢 **FÁCIL**
- **Site**: https://www.sodresantoro.com.br
- **Uma das maiores** do Brasil
- **API**: Endpoints internos para busca de lotes
- **Dados**: Veículos, imóveis, equipamentos

### 9. Freitas Leilões 🟢 **FÁCIL**
- **Site**: https://www.freitasleiloes.com.br
- **Foco**: Imóveis bancários (Itaú, Bradesco, etc.)
- **Estrutura**: Site moderno, provavelmente API

### 10. Zuk (Kleiner) 🟢 **FÁCIL**
- **Site**: https://www.zuk.com.br
- **Plataforma**: Tecnologia própria
- **API**: Endpoints REST para lotes
- **Dados**: Imóveis, veículos, industriais

### 11. Biasi Leilões 🟢 **FÁCIL**
- **Site**: https://www.biasileiloes.com.br
- **Foco**: Imóveis rurais, urbanos, industriais
- **Estrutura**: Site bem estruturado

### 12. Yuleilões 🟢 **FÁCIL**
- **Site**: https://www.yuleiloes.com.br
- **Plataforma**: Moderna
- **Dados**: Bens diversos

### 13. Superbid 🟢 **FÁCIL** (Marketplace)
- **Site**: https://www.superbid.net
- **API**: **API PÚBLICA DOCUMENTADA** ✅
- **Endpoint**: `https://api.superbid.net/v1/auctions`
- **Dados**: Imóveis, veículos, equipamentos, industriais
- **Autenticação**: Token simples
- **Documentação**: Disponível para parceiros

### 14. Bem Leilões 🟢 **FÁCIL**
- **Site**: https://www.bemleiloes.com.br
- **Plataforma**: Própria

### 15. Cene Leilões 🟢 **FÁCIL**
- **Site**: https://www.ceneleiloes.com.br
- **Foco**: Imóveis judiciais e extrajudiciais

### 16. Meia Lu Leilões 🟢 **FÁCIL**
- **Site**: https://www.mealuleiloes.com.br

### 17. Leilões Online 🟡 **MÉDIO**
- **Site**: https://www.leiloesonline.com.br
- **Agregador** de vários leiloeiros

### 18. Leilões Judiciais 🟡 **MÉDIO**
- **Site**: https://www.leiloesjudiciais.com.br
- **Foco**: Leilões judiciais (TJ, TRT, etc.)

---

## Tribunais de Justiça (Leilões Judiciais)

### 19. TJSP - Tribunal de Justiça de SP 🟡 **MÉDIO**
- **Site**: https://www.tjsp.jus.br/leiloes
- **Sistema**: e-Leilões / hastas públicas
- **API**: Alguns TJs têm API

### 20. TRT - Tribunais Regionais do Trabalho
- **Sistema**: Unificado em alguns estados
- **Dados**: Imóveis penhorados em execuções trabalhistas

### 21. JF - Justiça Federal
- **Sistema**: Leilões judiciais federais

---

## Receita Federal / Órgãos Públicos

### 22. Receita Federal - Leilões de Mercadorias 🟢 **FÁCIL**
- **Site**: https://www.gov.br/receitafederal/pt-br/assuntos/aduana-e-comercio-exterior/leilao
- **Dados**: Mercadorias apreendidas, veículos, eletrônicos
- **Estrutura**: Editais em PDF, mas lista disponível

### 23. DETRANs Estaduais 🟡 **MÉDIO**
- **Veículos**: Leilões de veículos apreendidos
- **Exemplos**: DETRAN SP, RJ, MG, RS
- **Estrutura**: Varia por estado, alguns têm portal unificado

---

## Marketplaces / Agregadores (MELHORES OPÇÕES)

### 24. Mega Leilões 🟢 **FÁCIL**
- **Site**: https://www.megaleiloes.com.br
- **Agrega**: Vários leiloeiros

### 25. Leilão Brasil 🟢 **FÁCIL**
- **Site**: https://www.leilaobrasil.com.br

### 26. BidBaz 🟢 **FÁCIL**
- **Site**: https://www.bidbaz.com.br
- **Plataforma**: Moderna, API provável

### 27. Sold 🟢 **FÁCIL**
- **Site**: https://www.sold.com.br
- **Foco**: Imóveis bancários e judiciais

---

## ESTRATÉGIA RECOMENDADA

### Prioridade 1 - APIs / Sites Acessíveis (Implementar AGORA):
1. **Superbid** - API pública documentada ✅
2. **VIP Leilões** - Endpoints internos acessíveis
3. **Sodré Santoro** - Endpoints internos
4. **Zuk/Kleiner** - API REST
5. **Freitas Leilões** - Site moderno
6. **Biasi Leilões** - Site estruturado
7. **Yuleilões** - Plataforma moderna
8. **Receita Federal** - Lista de editais

### Prioridade 2 - Sites com Dificuldade Média:
9. **Banco do Brasil** - Verificar API
10. **Bradesco/Itaú/Santander** - Via leiloeiros parceiros
11. **DETRANs** - Por estado
12. **TJSP / Tribunais** - Sistemas e-Leilões

### Prioridade 3 - Difíceis (Precisam Proxy/Residencial):
13. **Caixa** - Radware forte ⚠️
    - **Solução**: Usar proxy residencial (BrightData, Oxylabs, Smartproxy)
    - **Alternativa**: Parceria oficial ou API de terceiros que já agregam

---

## PRÓXIMOS PASSOS

1. **Testar Superbid API** - Tem documentação pública
2. **Mapear endpoints** de VIP, Sodré, Zuk, Freitas
3. **Criar scrapers genéricos** baseados em padrões comuns
4. **Para Caixa**: Configurar proxy residencial ou buscar parceiro que já tenha os dados

## EXEMPLO DE ENDPOINTS CONHECIDOS

### Superbid (Público)
```
GET https://api.superbid.net/v1/auctions?category=real_estate&state=SP&page=1
Headers: Authorization: Bearer {token}
```

### VIP Leilões (Interno - precisa inspecionar)
```
POST https://www.vipleiloes.com.br/api/search
Body: {category: "imovel", state: "SP", page: 1}
```

### Zuk (Interno)
```
GET https://api.zuk.com.br/v1/lots?type=real_estate&state=SP
```

---

## CONTATOS PARA PARCERIA OFICIAL

### Caixa Econômica Federal
- **Portal de Parcerias**: https://www.caixa.gov.br/voce/habitacao/imoveis-venda/Paginas/parceiros.aspx
- **Credenciamento**: Leiloeiros oficiais

### Banco do Brasil
- **Credenciamento**: https://www.bb.com.br/pbb/pagina-inicial/imoveis-a-venda/credenciamento

### Superbid
- **Parceiros**: https://www.superbid.net/parceiros
- **API**: Disponível para integração

---

## RESUMO: POR ONDE COMEÇAR HOJE

```typescript
// 1. Superbid - API pública ✅
// 2. VIP Leilões - Reverse engineering dos endpoints
// 3. Sodré Santoro - Reverse engineering
// 4. Zuk - Reverse engineering
// 5. Freitas Leilões - Reverse engineering
// 6. Receita Federal - Parsing de editais PDF/HTML

// Caixa - Deixar por último (precisa proxy residencial $50-200/mês)
```