/** Valores de custo-hora e volumes são FICTÍCIOS (teste); preços são as hipóteses da proprietária. */
import { describe, expect, it } from 'vitest';
import { TaxConfigError, fixedMonthlyTaxCents, taxCompliancePendencies, variableTaxRate, type TaxSettings } from '../../core/packages/pricing-engine/src/tax';
import { allocateFixedCosts, breakEvenSales, timeStatsByType, unitEconomics } from '../../core/packages/pricing-engine/src/profitability';
import { priceService } from '../../core/packages/pricing-engine/src/pricing';

const mei: TaxSettings = { regime: 'mei', meiDasMonthlyCents: 8605, rates: [] };

describe('Regime tributário', () => {
  it('MEI: nenhum percentual sobre a venda; o DAS é custo fixo mensal', () => {
    expect(variableTaxRate(mei, 'DIAG-ESSENTIAL', '2026-12-02')).toBe(0);
    expect(fixedMonthlyTaxCents(mei)).toBe(8605);
  });

  it('MEI sem DAS informado gera erro explícito, não um valor inventado', () => {
    expect(() => fixedMonthlyTaxCents({ ...mei, meiDasMonthlyCents: null })).toThrow(TaxConfigError);
  });

  it('Simples Nacional sem alíquota cadastrada recusa calcular', () => {
    const s: TaxSettings = { regime: 'simples_nacional', meiDasMonthlyCents: null, rates: [] };
    expect(() => variableTaxRate(s, 'DIAG-ESSENTIAL', '2026-12-02')).toThrow(/Nenhuma alíquota configurada/);
    expect(fixedMonthlyTaxCents(s)).toBe(0);
  });

  it('Simples Nacional usa a alíquota específica da oferta, senão a padrão, respeitando vigência', () => {
    const s: TaxSettings = { regime: 'simples_nacional', meiDasMonthlyCents: null, rates: [
      { regime: 'simples_nacional', appliesTo: '*', effectiveRate: 0.1, sourceNote: 'teste', validFrom: '2027-01-01' },
      { regime: 'simples_nacional', appliesTo: 'DIAG-ONSITE', effectiveRate: 0.2, sourceNote: 'teste', validFrom: '2027-01-01' },
    ] };
    expect(variableTaxRate(s, 'DIAG-ESSENTIAL', '2027-02-01')).toBe(0.1);
    expect(variableTaxRate(s, 'DIAG-ONSITE', '2027-02-01')).toBe(0.2);
    expect(() => variableTaxRate(s, 'DIAG-ESSENTIAL', '2026-12-31')).toThrow(); // antes da vigência
  });

  it('pendências: CNAE não validado e oferta não permitida aparecem no painel', () => {
    const p = taxCompliancePendencies({ ...mei, meiDasMonthlyCents: null }, [
      { code: 'DIAG-ESSENTIAL', name: 'Diagnóstico essencial', status: 'pendente' },
      { code: 'CONS-EST', name: 'Consultoria estratégica', status: 'nao_permitido' },
      { code: 'WPP-ORG', name: 'WhatsApp', status: 'permitido' },
    ]);
    expect(p).toHaveLength(3);
    expect(p.join(' ')).toMatch(/DAS-MEI/);
    expect(p.join(' ')).toMatch(/NÃO é permitido/);
  });
});

describe('Rentabilidade por diagnóstico', () => {
  it('essencial a R$ 49,90 via Pix com tarifa fixa de R$ 1,99, 45 min a R$ 40/h', () => {
    const u = unitEconomics({ priceCents: 4990, paymentFee: { pct: 0, fixedCents: 199 }, variableTaxRate: 0, minutesSpent: 45, hourlyCostCents: 4000 });
    expect(u).toMatchObject({ paymentFeeCents: 199, netRevenueCents: 4791, laborCostCents: 3000, contributionCents: 1791, status: 'positivo' });
    expect(u.breakEvenMinutes).toBe(71); // a venda comporta até 71 min de trabalho a R$ 40/h
  });

  it('mesma venda com Pix a 0,99%: tarifa de R$ 0,49', () => {
    const u = unitEconomics({ priceCents: 4990, paymentFee: { pct: 0.0099, fixedCents: 0 }, variableTaxRate: 0, minutesSpent: 45, hourlyCostCents: 4000 });
    expect(u.paymentFeeCents).toBe(49);
    expect(u.netRevenueCents).toBe(4941);
  });

  it('preço não é lucro: trabalho acima do limite torna a venda negativa', () => {
    const u = unitEconomics({ priceCents: 4990, paymentFee: { pct: 0, fixedCents: 199 }, variableTaxRate: 0, minutesSpent: 90, hourlyCostCents: 4000 });
    expect(u.status).toBe('negativo');
    expect(u.resultCents).toBe(4791 - 6000);
  });

  it('diagnóstico gratuito não paga taxa, mas consome trabalho (custo de captação)', () => {
    const u = unitEconomics({ priceCents: 0, paymentFee: { pct: 0, fixedCents: 199 }, variableTaxRate: 0, minutesSpent: 10, hourlyCostCents: 4000 });
    expect(u.paymentFeeCents).toBe(0);
    expect(u.resultCents).toBe(-667);
    expect(u.resultPct).toBeNull();
  });

  it('rateio do DAS + ferramentas por venda e ponto de equilíbrio mensal', () => {
    const fixed = 8605 + 5000; // DAS de teste + R$ 50 de ferramentas
    const alloc = allocateFixedCosts(fixed, 'por_venda', { billableHours: 0, sales: 20, revenueCents: 0 }, { hours: 0.75, priceCents: 4990 });
    expect(alloc).toBe(680);
    expect(breakEvenSales(fixed, 1791)).toBe(8);
    expect(breakEvenSales(fixed, 0)).toBeNull();
  });

  it('rateio por hora e por receita', () => {
    const month = { billableHours: 40, sales: 10, revenueCents: 100000 };
    expect(allocateFixedCosts(8000, 'por_hora', month, { hours: 2, priceCents: 0 })).toBe(400);
    expect(allocateFixedCosts(8000, 'por_receita', month, { hours: 0, priceCents: 7990 })).toBe(639);
    expect(() => allocateFixedCosts(8000, 'por_hora', { billableHours: 0, sales: 0, revenueCents: 0 }, { hours: 1, priceCents: 0 })).toThrow(/sem base/);
  });

  it('DAS rateado entra no preço calculado de serviços (MEI: tributo variável 0)', () => {
    const sem = priceService({ hours: { execucao: 2 }, hourlyCostCents: 4000, toolsCents: 0, thirdPartyCents: 0, paymentFeePct: 0, paymentFeeFixedCents: 199, taxPct: 0, reservePct: 0, marginPct: 0, roundToCents: 1 });
    const com = priceService({ hours: { execucao: 2 }, hourlyCostCents: 4000, toolsCents: 0, thirdPartyCents: 0, paymentFeePct: 0, paymentFeeFixedCents: 199, taxPct: 0, reservePct: 0, marginPct: 0, roundToCents: 1, fixedAllocationCents: 680 });
    expect(com.priceCents - sem.priceCents).toBe(680);
  });

  it('estatística de tempo real por tipo de diagnóstico', () => {
    expect(timeStatsByType([
      { diagnosticType: 'essential', minutes: 40 }, { diagnosticType: 'essential', minutes: 60 }, { diagnosticType: 'essential', minutes: 50 },
      { diagnosticType: 'complete', minutes: 120 },
    ])).toEqual([
      { type: 'complete', count: 1, avgMinutes: 120, medianMinutes: 120, maxMinutes: 120 },
      { type: 'essential', count: 3, avgMinutes: 50, medianMinutes: 50, maxMinutes: 60 },
    ]);
  });
});
