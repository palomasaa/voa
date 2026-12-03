/**
 * Rentabilidade por venda e por produto — separa preço, receita líquida,
 * margem de contribuição e resultado após rateio de custos fixos.
 * Preço de venda ≠ lucro: este módulo existe para deixar isso explícito.
 */

export interface PaymentFee { pct: number; fixedCents: number }

export interface UnitEconomicsInput {
  priceCents: number;
  paymentFee: PaymentFee;
  variableTaxRate: number;      // 0 no MEI
  minutesSpent: number;         // tempo efetivamente registrado (ou estimado)
  hourlyCostCents: number;      // custo-hora do trabalho
  variableToolsCents?: number;  // custo de ferramenta por unidade (ex.: geração de PDF, IA)
  fixedAllocationCents?: number; // rateio de custos fixos + DAS por unidade
}

export interface UnitEconomics {
  priceCents: number;
  paymentFeeCents: number;
  variableTaxCents: number;
  netRevenueCents: number;       // o que entra de fato após taxa e tributo variável
  laborCostCents: number;
  contributionCents: number;     // líquido − trabalho − ferramentas variáveis
  fixedAllocationCents: number;
  resultCents: number;           // contribuição − rateio de fixos
  resultPct: number | null;
  /** Minutos de trabalho que a venda comporta antes do resultado ficar negativo. */
  breakEvenMinutes: number | null;
  status: 'positivo' | 'empate' | 'negativo';
}

export function unitEconomics(i: UnitEconomicsInput): UnitEconomics {
  if (i.priceCents < 0 || i.minutesSpent < 0 || i.hourlyCostCents < 0) throw new RangeError('valores negativos');
  const paymentFeeCents = i.priceCents === 0 ? 0 : Math.round(i.priceCents * i.paymentFee.pct) + i.paymentFee.fixedCents;
  const variableTaxCents = Math.round(i.priceCents * i.variableTaxRate);
  const netRevenueCents = i.priceCents - paymentFeeCents - variableTaxCents;
  const laborCostCents = Math.round((i.minutesSpent / 60) * i.hourlyCostCents);
  const tools = i.variableToolsCents ?? 0;
  const contributionCents = netRevenueCents - laborCostCents - tools;
  const fixedAllocationCents = i.fixedAllocationCents ?? 0;
  const resultCents = contributionCents - fixedAllocationCents;
  const room = netRevenueCents - tools - fixedAllocationCents;
  return {
    priceCents: i.priceCents, paymentFeeCents, variableTaxCents, netRevenueCents, laborCostCents,
    contributionCents, fixedAllocationCents, resultCents,
    resultPct: i.priceCents ? Math.round((resultCents / i.priceCents) * 10000) / 10000 : null,
    breakEvenMinutes: i.hourlyCostCents > 0 ? Math.max(0, Math.floor((room / i.hourlyCostCents) * 60)) : null,
    status: resultCents > 0 ? 'positivo' : resultCents === 0 ? 'empate' : 'negativo',
  };
}

export type AllocationMethod = 'por_hora' | 'por_venda' | 'por_receita';

export interface MonthTotals { billableHours: number; sales: number; revenueCents: number }

/** Rateio dos custos fixos do mês (incluindo DAS-MEI) para uma unidade vendida. */
export function allocateFixedCosts(monthlyFixedCents: number, method: AllocationMethod, month: MonthTotals,
  unit: { hours: number; priceCents: number }): number {
  if (monthlyFixedCents === 0) return 0;
  const base = method === 'por_hora' ? month.billableHours : method === 'por_venda' ? month.sales : month.revenueCents;
  if (base <= 0) throw new RangeError(`sem base de rateio (${method}) no mês: nenhuma hora, venda ou receita registrada`);
  const share = method === 'por_hora' ? unit.hours : method === 'por_venda' ? 1 : unit.priceCents;
  return Math.round((monthlyFixedCents * share) / base);
}

/** Quantas vendas por mês cobrem os custos fixos, dada a contribuição unitária. */
export function breakEvenSales(monthlyFixedCents: number, contributionPerSaleCents: number): number | null {
  if (contributionPerSaleCents <= 0) return null; // nunca cobre
  return Math.ceil(monthlyFixedCents / contributionPerSaleCents);
}

export interface TimeRecord { diagnosticType: string; minutes: number }

/** Tempo real por tipo de diagnóstico (base para revisar preço). */
export function timeStatsByType(records: TimeRecord[]) {
  const by = new Map<string, number[]>();
  for (const r of records) by.set(r.diagnosticType, [...(by.get(r.diagnosticType) ?? []), r.minutes]);
  return [...by.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([type, mins]) => {
    const sorted = [...mins].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return {
      type, count: mins.length,
      avgMinutes: Math.round(mins.reduce((s, m) => s + m, 0) / mins.length),
      medianMinutes: sorted.length % 2 ? sorted[mid] : Math.round((sorted[mid - 1] + sorted[mid]) / 2),
      maxMinutes: sorted.at(-1)!,
    };
  });
}
