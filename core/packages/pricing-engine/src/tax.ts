/**
 * Tratamento tributário configurável. NENHUMA alíquota é presumida pelo código.
 *
 *  MEI: o DAS é custo mensal FIXO. Não incide percentual sobre cada venda;
 *       o valor é rateado entre as vendas/horas do mês como custo fixo.
 *  Simples Nacional / outro: alíquota efetiva informada pela proprietária com
 *       base em orientação contábil (tabela tax_rates). Sem alíquota → erro explícito.
 *  Em qualquer regime: oferta cuja validação de CNAE não está "permitido"
 *       gera pendência bloqueante no painel.
 */

export type TaxRegime = 'mei' | 'simples_nacional' | 'outro';
export type ValidationStatus = 'pendente' | 'permitido' | 'nao_permitido';

export interface TaxRate {
  regime: Exclude<TaxRegime, 'mei'>;
  appliesTo: string;        // '*' ou código da oferta
  effectiveRate: number;    // fração
  sourceNote: string;
  validFrom: string;        // ISO
  validTo?: string | null;
}

export interface TaxSettings {
  regime: TaxRegime;
  meiDasMonthlyCents: number | null;
  rates: TaxRate[];
}

export class TaxConfigError extends Error {
  constructor(message: string, readonly code: 'das_nao_configurado' | 'aliquota_nao_configurada') {
    super(message);
  }
}

/** Alíquota variável sobre a venda. MEI → 0 (o DAS entra como custo fixo). */
export function variableTaxRate(s: TaxSettings, offeringCode: string, onDate: string): number {
  if (s.regime === 'mei') return 0;
  const valid = s.rates.filter((r) => r.regime === s.regime && r.validFrom <= onDate && (!r.validTo || r.validTo >= onDate));
  const specific = valid.filter((r) => r.appliesTo === offeringCode).sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
  const fallback = valid.filter((r) => r.appliesTo === '*').sort((a, b) => b.validFrom.localeCompare(a.validFrom))[0];
  const rate = specific ?? fallback;
  if (!rate) {
    throw new TaxConfigError(
      `Nenhuma alíquota configurada para "${offeringCode}" no regime ${s.regime} em ${onDate}. Cadastre a alíquota efetiva informada pelo contador.`,
      'aliquota_nao_configurada');
  }
  return rate.effectiveRate;
}

/** Tributo fixo mensal do regime (DAS-MEI). Fora do MEI → 0 (tributo é variável). */
export function fixedMonthlyTaxCents(s: TaxSettings): number {
  if (s.regime !== 'mei') return 0;
  if (s.meiDasMonthlyCents === null) {
    throw new TaxConfigError('Valor mensal do DAS-MEI não configurado. Informe o valor da sua guia (PGMEI).', 'das_nao_configurado');
  }
  return s.meiDasMonthlyCents;
}

export interface OfferingValidation { code: string; name: string; status: ValidationStatus }

/** Pendências tributárias que precisam aparecer no painel da proprietária. */
export function taxCompliancePendencies(s: TaxSettings, offerings: OfferingValidation[]): string[] {
  const out: string[] = [];
  if (s.regime === 'mei' && s.meiDasMonthlyCents === null) out.push('Informar o valor mensal do DAS-MEI.');
  for (const o of offerings) {
    if (o.status === 'pendente') out.push(`Validar com o contador se "${o.name}" pode ser prestado no regime ${s.regime.toUpperCase()} (CNAE).`);
    if (o.status === 'nao_permitido') out.push(`"${o.name}" NÃO é permitido no regime atual: não vender até regularizar o enquadramento.`);
  }
  return out;
}
