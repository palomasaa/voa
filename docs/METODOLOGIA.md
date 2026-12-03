# Manual da metodologia de diagnóstico — v0.1.0 (piloto)

> **Status: piloto, rascunho para validação.** Nenhum resultado desta versão deve ser
> apresentado como “índice de maturidade” validado. O índice geral está desligado.

## 1. Princípio

Entender o negócio antes de recomendar tecnologia. O diagnóstico mede **práticas observáveis**
(“você registra as vendas por produto?”), não opiniões (“sua gestão é boa?”), para reduzir o viés
de autodeclaração e permitir verificação presencial.

## 2. Estrutura

| Elemento | Quantidade (v0.1) | Onde está |
| --- | --- | --- |
| Dimensões | 11 | `methodology/v0.1/methodology.ts` |
| Indicadores (cada um com 5 descritores objetivos, níveis 0–4) | 22 | idem |
| Perguntas (5 de contexto ou mapeamento, não pontuadas) | 31 | idem |
| Perguntas exibidas por questionário | gratuito 12 · essencial 26–27 · completo 27–28 (varia por segmento e equipe) | calculado pelo motor |
| Regras de recomendação | 15 | `methodology/v0.1/rules.ts` |

### Avaliação crítica das 11 dimensões propostas

- **Mantidas as 11**, porque cada uma gera recomendações distintas e o cliente reconhece os nomes.
- **Pessoas e organização do trabalho** só se aplica a quem tem equipe. Quem trabalha sozinho
  recebe “não avaliada”, e não nota baixa (mesma lógica da pergunta-filtro do IMD Sebrae/ABDI).
- **Módulos de segmento não criam dimensões novas**: estoque (comércio) e produção/perecíveis
  (alimentação) são indicadores dentro de *Processos operacionais*. Assim o resultado de empresas
  de segmentos diferentes continua comparável por dimensão.
- **Candidata a divisão futura:** *Gestão comercial e vendas* pode separar “canais” de “marketing”
  quando houver perguntas suficientes de divulgação. Decidir após o piloto.

## 3. Estrutura obrigatória de cada pergunta

Código único · texto · dimensão · indicador · objetivo · justificativa · tipo de resposta · opções
com pontuação · peso · condição de exibição (`showIf`) · regra de aplicabilidade (`applicableIf`) ·
permissão de “não se aplica” · regras de recomendação relacionadas. O motor **recusa** metodologias
com pergunta sem objetivo, sem justificativa, com indicador inexistente ou opções fora de 0–4.

## 4. Escala e fórmulas

Escala por pergunta: 0 inexistente · 1 inicial · 2 em desenvolvimento · 3 estruturado ·
4 integrado e monitorado. Cada **indicador** tem descritores próprios para cada nível.

```
Indicador  I = Σ(peso_pergunta × nota) / Σ(peso_pergunta)      perguntas pontuadas e respondidas
Dimensão   D = Σ(peso_indicador × I) / Σ(peso_indicador)        indicadores com dados
Nível      [0;0,5)→0  [0,5;1,5)→1  [1,5;2,5)→2  [2,5;3,5)→3  [3,5;4]→4
Escala 100 D ÷ 4 × 100   (desligada na v0.1)
```

**Exclusões e ausências**

| Situação | Tratamento |
| --- | --- |
| Pergunta oculta pela condição ou de outro segmento | Fora do cálculo e da completude |
| “Não se aplica” (quando permitido) | Fora do numerador e do denominador |
| “Não se aplica” em pergunta que não permite | Tratado como ausente |
| Sem resposta | Dado ausente — **nunca zero**; listado em “informações ausentes” |
| “Não sei” | Não pontua; conta como respondida para completude |
| Dimensão com cobertura de indicadores < 50% | Sem nota (“dados insuficientes”) |
| Resposta declarada e verificada | Verificada prevalece; o percentual verificado é exibido |

**Índice geral:** desligado (`overallIndexEnabled: false`). Só será ligado após o piloto, e mesmo
assim o motor recusa calculá-lo se alguma dimensão avaliada estiver sem dados suficientes.

**Pesos:** todos iguais a 1 na v0.1. Não porque as dimensões tenham a mesma importância, mas porque
ainda não há dados para diferenciá-las. Diferenciar pesos é uma decisão da fase de validação.

## 5. Qualidade e confiabilidade exibidas ao cliente

Percentual respondido · dimensões avaliadas e não avaliadas · lista de perguntas sem resposta ·
percentual verificado presencialmente · limitações textuais geradas pelo motor (piloto,
autodeclaração, dados ausentes, dimensões insuficientes).

## 6. Recomendações

Cada regra lista as perguntas de evidência. Se alguma não foi respondida, a regra **não dispara**.
Saída rastreável: problema, evidência (pergunta, texto, resposta, origem), indicador e nota,
justificativa, solução, benefício esperado, esforço, urgência, custo indicativo, dependências,
especialidade, serviços do catálogo e versão da metodologia.
Prioridade = impacto × urgência ÷ esforço (cada um de 1 a 3). A IA pode redigir a explicação em
linguagem simples a partir desse objeto, mas não altera notas, regras nem evidências.

## 7. Validação (antes de sair do piloto)

1. Revisão das perguntas pela proprietária e por 1 a 2 empresários de cada segmento (clareza).
2. Aplicação em 5 a 10 empresas reais, com visita presencial em pelo menos 3: comparar declarado × verificado por pergunta.
3. Registrar, por pergunta: taxa de “não sei”, divergência declarado × verificado, tempo de resposta.
4. Ajustar perguntas com divergência alta; avaliar pesos; só então decidir sobre o índice geral.
5. Cada ajuste gera nova versão (`0.2.0`…), com changelog. Diagnósticos antigos mantêm a versão usada.

## 8. Referências consultadas

| Título | Instituição | Ano | Endereço | Contribuição para a metodologia |
| --- | --- | --- | --- | --- |
| Metodologia de cálculo do Índice de Maturidade Digital (IMD) dos Pequenos Negócios | Sebrae Nacional / ABDI | 2025 | https://datasebrae.com.br/wp-content/uploads/2025/10/METODOLOGIA-DE-CALCULO-DO-IMD.pdf | Escala 0–4 por item; pergunta-filtro sobre funcionários; objetivos como clientes, dados, inovação e tecnologias habilitadoras |
| Pesquisa Maturidade Digital dos Pequenos Negócios 2024 | Sebrae Nacional / ABDI | 2024 | https://datasebrae.com.br/wp-content/uploads/2024/09/Maturidade-Digital-PN-2024-V5.pdf | Estrutura de 20 itens em blocos; referência de média nacional |
| Transformação Digital nos Pequenos Negócios 2025 (7ª ed.) | Sebrae Nacional | 2025 | https://datasebrae.com.br/wp-content/uploads/2025/07/VERSAO-COMPLETA-corrigido.pdf | Contexto de uso de internet e ferramentas pelos pequenos negócios |
| TIC Empresas 2025 — Resumo executivo | Cetic.br / NIC.br / CGI.br | 2026 | https://cetic.br/media/docs/publicacoes/2/pt-br/20260831091252/TIC_EMPRESAS_2025_PT_RE.pdf | Indicadores de venda online, uso de IA, CRM/ERP; módulos de segurança e software |
| Guia orientativo sobre segurança da informação para agentes de tratamento de pequeno porte | ANPD | 2021 | https://www.gov.br/anpd/pt-br/centrais-de-conteudo/materiais-educativos-e-publicacoes/anonimizado___guia_orientat-_seg_da_inf_p_atpp.pdf | Base das perguntas e recomendações de cópia de segurança, acesso e proteção de dados |
| Resolução CD/ANPD nº 2, de 27/01/2022 | ANPD | 2022 | (citada no guia do encarregado da ANPD) | Regime simplificado da LGPD para agentes de pequeno porte |

**A fazer na Fase 2:** incluir referências acadêmicas sobre maturidade digital em MPEs e sobre
gestão financeira/precificação (Sebrae e artigos revisados por pares), lidas na íntegra antes de citar.
