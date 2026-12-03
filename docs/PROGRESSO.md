# Registro de progresso — VOA

Atualizado em 02/12/2026, 23h.

## Concluído e testado

| Item | Evidência |
| --- | --- |
| Motores (diagnóstico, recomendações, preço, capacidade, simulador, tributo MEI/Simples, rentabilidade) | 68 testes em `tests/engine` — executados, todos aprovados |
| Site público, pré-diagnóstico com síntese preliminar, contato com consentimento | Teste de navegador `tests/e2e` — executado |
| Área do cliente: solicitar, responder (perguntas condicionais), enviar, ver resultado, PDF por impressão, simulador com dependências, pedido de proposta | idem |
| Central: painel com pendências, leads, conversão em cliente, clientes, liberação após pagamento, análise, observações internas, respostas verificadas, publicação, tempo, rentabilidade, configurações (preços com histórico, tributário, CNAE, pagamentos, custos, equipe) | idem — 14 passos aprovados em modo local |
| Celular sem rolagem horizontal | idem |

## Escrito, ainda NÃO executado

| Item | Motivo | Como executar |
| --- | --- | --- |
| 38 testes das regras do Firestore (`tests/rules`) | O download do emulador oficial é bloqueado neste ambiente | Rodam sozinhos no GitHub Actions ao enviar o código, ou `npm run test:rules` num computador com Java |
| Login Google real e regras no servidor | Depende do projeto Firebase em seu nome | `docs/PUBLICACAO.md`, etapa 2 |

## Pendente

1. Projeto Firebase próprio e publicação no GitHub Pages (sua conta).
2. Integração automática de pagamento (exige servidor; hoje confirmação manual).
3. E-mail/WhatsApp automáticos; agenda; propostas formais; projetos; parceiros; financeiro completo.
4. Diagnóstico completo com perguntas próprias além das do essencial (hoje +2 perguntas).
5. Revisão jurídica de `legal.html`.

## Bloqueado por você

Validação de CNAE com o contador · valor do DAS · pró-labore e custos fixos · escolha do provedor de pagamento.
