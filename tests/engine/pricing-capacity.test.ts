import { describe, expect, it } from 'vitest';
import { billableHoursPerMonth, compareEstimate, hourlyCostCents, priceService, revenueTargetFeasibility } from '../../core/packages/pricing-engine/src/pricing';
import { analyzeCapacity, weeklyBillableHours } from '../../core/packages/pricing-engine/src/capacity';
import { DISCLAIMER, simulateQuote, type PublicService } from '../../core/packages/pricing-engine/src/simulator';
import { catalogDraft } from '../../core/methodology/v0.1/catalog-draft';

const cap = { weeklyHours: 30, billableRatio: 0.6, maxParallelProjects: 3, warnUtilization: 0.85 };

describe('Precificação (valores fictícios de teste)', () => {
  it('horas faturáveis: 30 h × 60% × 52/12 = 78 h/mês', () => {
    expect(billableHoursPerMonth(cap)).toBe(78);
  });

  it('custo-hora = (pró-labore + fixos) / horas faturáveis', () => {
    // (R$ 2.500 + R$ 400) / 78 = R$ 37,1795 → arredonda para cima em centavos
    expect(hourlyCostCents({ targetMonthlyIncomeCents: 250000, monthlyFixedCostsCents: 40000, ...cap })).toBe(3718);
  });

  it('preço cobre custo direto após tributo, taxa, reserva e margem', () => {
    const p = priceService({
      hours: { diagnostico: 2, execucao: 4, reunioes: 1, revisoes: 1 }, hourlyCostCents: 4000,
      toolsCents: 2000, thirdPartyCents: 0, paymentFeePct: 0.0299, paymentFeeFixedCents: 49,
      taxPct: 0.06, reservePct: 0.05, marginPct: 0.2,
    });
    // C = 8 h × 40 + 20 + 0,49 = 340,49 ; P = 340,49 / (1 − 0,3399) = 515,81 → R$ 520,00
    expect(p.totalHours).toBe(8);
    expect(p.directCostCents).toBe(34049);
    expect(p.priceCents).toBe(52000);
    expect(p.profitCents).toBeGreaterThanOrEqual(p.marginCents - 1);
    expect(p.priceCents - p.taxCents - p.paymentFeeCents - p.reserveCents - p.profitCents).toBe(p.directCostCents - 49);
  });

  it('recusa percentuais que somam 100% ou mais', () => {
    expect(() => priceService({ hours: {}, hourlyCostCents: 1, toolsCents: 0, thirdPartyCents: 0, paymentFeePct: 0.5, paymentFeeFixedCents: 0, taxPct: 0.3, reservePct: 0.1, marginPct: 0.1 }))
      .toThrow(/menor que 100%/);
  });

  it('recusa categoria de hora desconhecida', () => {
    expect(() => priceService({ hours: { lazer: 1 } as any, hourlyCostCents: 1, toolsCents: 0, thirdPartyCents: 0, paymentFeePct: 0, paymentFeeFixedCents: 0, taxPct: 0, reservePct: 0, marginPct: 0 }))
      .toThrow(/desconhecida/);
  });

  it('compara horas estimadas x realizadas', () => {
    expect(compareEstimate(10, 9, 4000).status).toBe('dentro');
    expect(compareEstimate(10, 11, 4000)).toMatchObject({ status: 'atencao', diffHours: 1, extraCostCents: 4000 });
    expect(compareEstimate(10, 13, 4000).status).toBe('estourado');
  });

  it('meta de R$ 3.000 brutos: viável só se o preço-hora médio couber nas horas faturáveis', () => {
    expect(revenueTargetFeasibility(300000, 5000, cap)).toMatchObject({ hoursNeeded: 60, billableHoursAvailable: 78, feasible: true });
    expect(revenueTargetFeasibility(300000, 3500, cap).feasible).toBe(false); // 85,7 h > 78 h
  });
});

describe('Capacidade operacional', () => {
  it('30 h/semana com 60% faturável = 18 h/semana', () => {
    expect(weeklyBillableHours(cap)).toBe(18);
  });

  it('distribui horas por semana e alerta sobrecarga', () => {
    const { weeks, alerts } = analyzeCapacity(cap, [
      { projectId: 'P1', remainingHours: 20, startsOn: '2027-01-04', dueOn: '2027-01-15' }, // 10 h/sem × 2
      { projectId: 'P2', remainingHours: 12, startsOn: '2027-01-11', dueOn: '2027-01-15' }, // 12 h/sem × 1
    ]);
    expect(weeks).toEqual([
      { weekStart: '2027-01-04', hours: 10, utilization: 0.556, projects: ['P1'] },
      { weekStart: '2027-01-11', hours: 22, utilization: 1.222, projects: ['P1', 'P2'] },
    ]);
    expect(alerts.map((a) => a.kind)).toEqual(['sobrecarga']);
  });

  it('alerta prazo incompatível mesmo sem outros projetos', () => {
    const { alerts } = analyzeCapacity(cap, [{ projectId: 'P3', remainingHours: 40, startsOn: '2027-02-01', dueOn: '2027-02-05' }]);
    expect(alerts.map((a) => a.kind)).toContain('prazo_incompativel');
  });

  it('alerta excesso de projetos simultâneos e utilização alta', () => {
    const many = ['A', 'B', 'C', 'D'].map((id) => ({ projectId: id, remainingHours: 4, startsOn: '2027-03-01', dueOn: '2027-03-05' }));
    const kinds = analyzeCapacity(cap, many).alerts.map((a) => a.kind);
    expect(kinds).toEqual(expect.arrayContaining(['atencao', 'projetos_simultaneos']));
  });
});

describe('Simulador do cliente', () => {
  const cat: PublicService[] = [
    { code: 'A', name: 'Ferramenta', description: '', deliverables: ['x'], referencePriceCents: 30000, requires: [] },
    { code: 'B', name: 'Automação', description: '', deliverables: ['y'], referencePriceCents: 50000, requires: ['A'], recommends: ['C'] },
    { code: 'C', name: 'Treinamento', description: '', deliverables: ['z'], referencePriceCents: 20000, requires: [] },
  ];

  it('adiciona dependências obrigatórias antes do serviço que as exige', () => {
    const q = simulateQuote(cat, ['B']);
    expect(q.lines.map((l) => l.code)).toEqual(['A', 'B']);
    expect(q.lines[0].addedBecause).toMatch(/Automação/);
    expect(q.estimatedTotalCents).toBe(80000);
    expect(q.suggestions.map((s) => s.code)).toEqual(['C']);
    expect(q.disclaimer).toBe(DISCLAIMER);
  });

  it('não duplica serviço já selecionado', () => {
    expect(simulateQuote(cat, ['A', 'B']).lines.map((l) => l.code)).toEqual(['A', 'B']);
  });

  it('detecta dependência circular', () => {
    const loop: PublicService[] = [
      { ...cat[0], code: 'X', requires: ['Y'] }, { ...cat[0], code: 'Y', requires: ['X'] },
    ];
    expect(() => simulateQuote(loop, ['X'])).toThrow(/circular/);
  });

  it('nunca devolve custos internos, mesmo se vierem no objeto de entrada', () => {
    const leaky = cat.map((s) => ({ ...s, internalCostCents: 999, hours: 7, marginPct: 0.3 })) as PublicService[];
    const json = JSON.stringify(simulateQuote(leaky, ['B', 'C']));
    expect(json).not.toMatch(/internalCost|hours|margin|999/);
  });

  it('rascunho do catálogo não tem dependências quebradas nem circulares', () => {
    expect(() => simulateQuote(catalogDraft, catalogDraft.map((s) => s.code))).not.toThrow();
  });
});
