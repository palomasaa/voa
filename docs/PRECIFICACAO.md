# Manual de precificação e capacidade (uso interno)

Código: `packages/pricing-engine/src/`. Nada deste manual aparece para o cliente.

## Fórmula

```
Horas faturáveis/mês  H = horas semanais × fração faturável × 52 ÷ 12
Custo-hora            h = (pró-labore desejado + custos fixos mensais) ÷ H
Custo direto          C = Σ horas por categoria × h + ferramentas + terceiros + taxa fixa de pagamento
Preço                 P = C ÷ (1 − tributo − taxa% − reserva − margem), arredondado para cima (padrão R$ 10)
```

Categorias de hora: diagnóstico, pesquisa, planejamento, reuniões, execução, revisões, atendimento,
administração. O motor recusa categorias desconhecidas e percentuais que somem 100% ou mais.

## Exemplo (valores fictícios, só para conferir a conta)

30 h/semana × 60% faturável = 78 h/mês. Pró-labore R$ 2.500 + fixos R$ 400 → custo-hora R$ 37,18.
Serviço de 8 h a R$ 40/h + R$ 20 de ferramenta + R$ 0,49 de taxa fixa = C = R$ 340,49.
Com tributo 6%, cartão 2,99%, reserva 5% e margem 20%: P = 340,49 ÷ 0,6601 = R$ 515,81 → **R$ 520,00**.

## O que precisa de você antes de usar números reais

- **Tributo:** depende do regime (MEI, Simples Nacional/anexo) — confirmar com o contador.
- **Pró-labore desejado e custos fixos reais** (contador, ferramentas, hospedagem).
- **Fração faturável real:** comece com 50–60% e ajuste com o controle de horas.
- **Taxa de pagamento:** Pix Asaas R$ 1,99 fixo; cartão R$ 0,49 + 2,99% (conferido em 02/12/2026).

## Capacidade

Horas restantes de cada projeto são distribuídas igualmente pelas semanas até o prazo.
Alertas: **sobrecarga** (>100% das horas faturáveis), **atenção** (≥85%), **projetos simultâneos**
acima do limite (padrão 3), **prazo incompatível** (um projeto sozinho já excede a capacidade).

## Meta de R$ 3.000/mês

`revenueTargetFeasibility` responde se a meta cabe nas horas faturáveis ao preço-hora médio
praticado. Com 78 h faturáveis, a meta exige preço-hora médio de pelo menos R$ 38,47 —
sem contar tributos e taxas, que reduzem o líquido. Faturamento bruto ≠ lucro.

## Regime tributário (definição de 02/12/2026)

- **MEI (atual):** o DAS é **custo fixo mensal**, informado em *Configurações › Tributário* com o valor da
  guia do PGMEI. Nenhum percentual incide sobre a venda. O DAS soma-se aos demais custos fixos e é
  rateado por hora, por venda ou por receita (configurável).
- **Simples Nacional ou outro:** alíquotas efetivas cadastradas com a orientação contábil que as
  sustenta (campo obrigatório) e vigência. O sistema não traz nenhuma alíquota pré-cadastrada e
  **recusa calcular** se faltar alíquota para a oferta.
- **CNAE/enquadramento:** cada oferta começa “pendente”. O painel alerta até que o contador valide.
  Atenção: fontes contábeis indicam que o CNAE 7020-4/00 (consultoria em gestão empresarial) não
  consta entre as ocupações permitidas ao MEI — por isso a validação é bloqueante.

## Preços de lançamento dos diagnósticos (hipóteses, editáveis)

| Produto | Preço | Observação |
| --- | --- | --- |
| Pré-diagnóstico | R$ 0,00 | captação; o tempo gasto entra como custo de aquisição |
| Essencial | R$ 49,90 | |
| Completo | R$ 79,90 | |
| Presencial | a partir de R$ 350,00 | exige aprovação de escopo |

Alterações ficam no histórico (valor anterior, novo, autor, data).

## Quanto tempo cada diagnóstico comporta

`unitEconomics` devolve `breakEvenMinutes`: os minutos de trabalho que a venda paga antes do resultado
ficar negativo. Exemplo **ilustrativo** com custo-hora hipotético de R$ 40 e Pix a R$ 1,99:
essencial (líquido R$ 47,91) comporta 71 minutos, **antes** do rateio do DAS e das ferramentas.
O tempo real é registrado por diagnóstico (`time_entries.diagnostic_id`) e comparado com esse limite.

Taxa de pagamento em ticket baixo: tarifa fixa de R$ 1,99 = 4,0% de R$ 49,90; tarifa de 0,99% = R$ 0,49.
As taxas ficam em *Configurações › Pagamentos*, editáveis, com fonte e data de conferência.
