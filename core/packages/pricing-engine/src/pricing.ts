/**
 * Precificação por custo e esforço — uso INTERNO (Central Administrativa).
 * Valores monetários em centavos (inteiros). Percentuais como fração (0.06 = 6%).
 *
 * Fórmula (docs/PRECIFICACAO.md):
 *   custo-hora      h = (pró-labore desejado + custos fixos mensais) / horas faturáveis no mês
 *   horas faturáveis no mês = horas semanais × fração faturável × 52 / 12
 *   custo direto    C = Σ horas × h + ferramentas + terceiros + taxa fixa de pagamento + rateio de fixos (DAS-MEI)
 *   preço           P = C / (1 − tributo − taxa% − reserva − margem)
 *   arredondado para cima ao múltiplo de `roundToCents`.
 * O preço garante que, após tributo, taxa, reserva e margem, sobra exatamente C (ou mais, pelo arredondamento).
 */

export const HOUR_CATEGORIES = [
  'diagnostico', 'pesquisa', 'planejamento', 'reunioes', 'execucao', 'revisoes', 'atendimento', 'administracao',
] as const;
export type HourCategory = (typeof HOUR_CATEGORIES)[number];

export interface HourlyCostInputs {
  targetMonthlyIncomeCents: number;   // pró-labore desejado
  monthlyFixedCostsCents: number;      // ferramentas fixas, contador, hospedagem...
  weeklyHours: number;                 // 30 na fase inicial
  billableRatio: number;               // fração das horas que vira trabalho faturável
}

export function billableHoursPerMonth(i: Pick<HourlyCostInputs, 'weeklyHours' | 'billableRatio'>): number {
  if (i.weeklyHours <= 0 || i.billableRatio <= 0 || i.billableRatio > 1) throw new RangeError('horas semanais e fração faturável inválidas');
  return (i.weeklyHours * i.billableRatio * 52) / 12;
}

export function hourlyCostCents(i: HourlyCostInputs): number {
  return Math.ceil((i.targetMonthlyIncomeCents + i.monthlyFixedCostsCents) / billableHoursPerMonth(i));
}

export interface PriceInputs {
  hours: Partial<Record<HourCategory, number>>;
  hourlyCostCents: number;
  toolsCents: number;
  thirdPartyCents: number;
  paymentFeePct: number;       // ex.: 0.0299 cartão
  paymentFeeFixedCents: number; // ex.: 49 ou 199
  /** Tributo VARIÁVEL sobre a venda. No MEI é 0: use variableTaxRate() de tax.ts e informe o DAS em fixedAllocationCents. */
  taxPct: number;
  /** Rateio de custos fixos mensais (inclui DAS-MEI) atribuído a esta venda. */
  fixedAllocationCents?: number;
  reservePct: number;
  marginPct: number;
  roundToCents?: number;       // padrão: R$ 10,00
}

export interface PriceBreakdown {
  totalHours: number;
  laborCents: number;
  directCostCents: number;
  priceCents: number;
  taxCents: number;
  paymentFeeCents: number;
  reserveCents: number;
  marginCents: number;
  /** O que sobra após tributo, taxa e reserva, menos o custo direto. Igual ou acima da margem pedida. */
  profitCents: number;
  effectiveMarginPct: number;
}

export function priceService(p: PriceInputs): PriceBreakdown {
  for (const [k, v] of Object.entries(p.hours)) {
    if (!HOUR_CATEGORIES.includes(k as HourCategory)) throw new Error(`categoria de hora desconhecida: ${k}`);
    if (!(v! >= 0)) throw new RangeError(`horas negativas em ${k}`);
  }
  const pctSum = p.taxPct + p.paymentFeePct + p.reservePct + p.marginPct;
  if ([p.taxPct, p.paymentFeePct, p.reservePct, p.marginPct].some((x) => x < 0)) throw new RangeError('percentuais não podem ser negativos');
  if (pctSum >= 1) throw new RangeError(`soma de tributo, taxa, reserva e margem (${(pctSum * 100).toFixed(1)}%) precisa ser menor que 100%`);
  const totalHours = Object.values(p.hours).reduce((s, h) => s + (h ?? 0), 0);
  const laborCents = Math.round(totalHours * p.hourlyCostCents);
  const directCostCents = laborCents + p.toolsCents + p.thirdPartyCents + p.paymentFeeFixedCents + (p.fixedAllocationCents ?? 0);
  const raw = directCostCents / (1 - pctSum);
  const step = p.roundToCents ?? 1000;
  const priceCents = Math.ceil(raw / step) * step;
  const taxCents = Math.round(priceCents * p.taxPct);
  const paymentFeeCents = Math.round(priceCents * p.paymentFeePct) + p.paymentFeeFixedCents;
  const reserveCents = Math.round(priceCents * p.reservePct);
  const marginCents = Math.round(priceCents * p.marginPct);
  const profitCents = priceCents - taxCents - (paymentFeeCents - p.paymentFeeFixedCents) - reserveCents - directCostCents;
  return {
    totalHours, laborCents, directCostCents, priceCents, taxCents, paymentFeeCents, reserveCents, marginCents,
    profitCents, effectiveMarginPct: priceCents ? Math.round((profitCents / priceCents) * 10000) / 10000 : 0,
  };
}

/** Compara estimado x realizado em horas e custo (controle de horas e custos). */
export function compareEstimate(estimatedHours: number, actualHours: number, hourlyCost: number) {
  const diffHours = Math.round((actualHours - estimatedHours) * 100) / 100;
  return {
    estimatedHours, actualHours, diffHours,
    diffPct: estimatedHours ? Math.round((diffHours / estimatedHours) * 10000) / 10000 : null,
    extraCostCents: Math.round(Math.max(0, diffHours) * hourlyCost),
    status: actualHours <= estimatedHours ? 'dentro' : actualHours <= estimatedHours * 1.15 ? 'atencao' : 'estourado',
  } as const;
}

/** A meta de faturamento cabe nas horas faturáveis ao preço-hora médio praticado? */
export function revenueTargetFeasibility(targetGrossCents: number, avgRealizedHourlyPriceCents: number,
  cap: Pick<HourlyCostInputs, 'weeklyHours' | 'billableRatio'>) {
  const available = billableHoursPerMonth(cap);
  const needed = targetGrossCents / avgRealizedHourlyPriceCents;
  return {
    hoursNeeded: Math.round(needed * 10) / 10,
    billableHoursAvailable: Math.round(available * 10) / 10,
    utilization: Math.round((needed / available) * 1000) / 1000,
    feasible: needed <= available,
  };
}
