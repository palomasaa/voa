/**
 * VOA — núcleo de regras usado pelas telas (navegador).
 * Reexporta os motores testados e acrescenta funções do app.
 * Nenhuma função aqui acessa rede ou banco: tudo é testável em Node.
 */
import { methodology } from '../methodology/v0.1/methodology';
import { rules } from '../methodology/v0.1/rules';
import { catalogDraft } from '../methodology/v0.1/catalog-draft';
import { computeDiagnostic, visibleQuestions } from '../packages/diagnostic-engine/src/scoring';
import { recommend } from '../packages/recommendation-engine/src';
import type { AnswerSet, DiagnosticType } from '../packages/diagnostic-engine/src/types';

export { methodology, rules, catalogDraft, computeDiagnostic, visibleQuestions, recommend };
export { simulateQuote, DISCLAIMER } from '../packages/pricing-engine/src/simulator';
export { unitEconomics, allocateFixedCosts, breakEvenSales, timeStatsByType } from '../packages/pricing-engine/src/profitability';
export { variableTaxRate, fixedMonthlyTaxCents, taxCompliancePendencies, TaxConfigError } from '../packages/pricing-engine/src/tax';
export { hourlyCostCents, billableHoursPerMonth, revenueTargetFeasibility, compareEstimate } from '../packages/pricing-engine/src/pricing';
export { analyzeCapacity } from '../packages/pricing-engine/src/capacity';

export const SEGMENTS = [
  { code: 'comercio', name: 'Comércio e varejo' },
  { code: 'alimentacao', name: 'Alimentação' },
] as const;

export const brl = (cents: number) =>
  (cents / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

/** Preços iniciais (hipóteses de lançamento). O app lê os valores vigentes do banco; estes só semeiam a configuração. */
export const LAUNCH_PRODUCTS = {
  free: { name: 'Pré-diagnóstico gratuito', priceCents: 0, starting: false, scope: false,
    promise: 'Identificação preliminar das principais necessidades do negócio.' },
  essential: { name: 'Diagnóstico online essencial', priceCents: 4990, starting: false, scope: false,
    promise: 'Avaliação objetiva e personalizada, com resultados por dimensão e recomendações priorizadas.' },
  complete: { name: 'Diagnóstico online completo', priceCents: 7990, starting: false, scope: false,
    promise: 'Análise aprofundada, com recomendações priorizadas e plano de ação.' },
  onsite: { name: 'Diagnóstico presencial', priceCents: 35000, starting: true, scope: true,
    promise: 'Validação das informações e observação direta dos processos, conforme escopo contratado.' },
} as const;

export function priceLabel(p: { priceCents: number; starting: boolean }) {
  if (p.priceCents === 0) return 'Gratuito';
  return (p.starting ? 'a partir de ' : '') + brl(p.priceCents);
}

/** Respostas simples {codigo: valor} → AnswerSet declarado. */
export function declared(simple: Record<string, unknown>, notApplicable: string[] = []): AnswerSet {
  const out: AnswerSet = {};
  for (const [k, v] of Object.entries(simple)) {
    if (v === undefined || v === '' || (Array.isArray(v) && v.length === 0)) continue;
    out[k] = { declared: { value: v as any, source: 'declared' } };
  }
  for (const k of notApplicable) out[k] = { declared: { value: null, notApplicable: true, source: 'declared' } };
  return out;
}

export function questionsFor(type: DiagnosticType, segment: string, simple: Record<string, unknown>) {
  return visibleQuestions(methodology, declared(simple), { type, segment });
}

/**
 * Síntese PRELIMINAR do pré-diagnóstico gratuito.
 * Propositalmente rasa: aponta até 3 pontos de atenção com a resposta que os originou,
 * sem notas, níveis ou índices (amostra pequena demais para isso).
 */
export function freeSynthesis(segment: string, simple: Record<string, unknown>) {
  const answers = declared(simple);
  const ctx = { type: 'free' as const, segment };
  const result = computeDiagnostic(methodology, answers, ctx);
  const recs = recommend(methodology, rules, answers, ctx, result);
  const dims = new Map(methodology.dimensions.map((d) => [d.code, d.name]));
  return {
    answered: result.completeness.answered,
    total: result.completeness.applicableQuestions,
    attentionPoints: recs.slice(0, 3).map((r) => ({
      area: dims.get(r.dimension)!, problem: r.problem, because: r.evidence.map((e) => `“${e.answer}”`).join(', '),
    })),
    noAttentionPoints: recs.length === 0,
    caveat: 'Esta é uma leitura preliminar, feita com poucas perguntas e informações declaradas. ' +
      'Ela indica onde olhar com mais cuidado, não avalia a maturidade do negócio. ' +
      'O diagnóstico essencial ou completo analisa cada área com mais profundidade.',
  };
}

export interface LeadInput {
  nome: string; empresa: string; email: string; whatsapp: string; segmento: string;
  interesse: string; consentimento: boolean; respostas: Record<string, unknown>;
  origem?: 'pre-diagnostico' | 'contato'; mensagem?: string;
}

export const CONSENT_VERSION = 'consentimento-v1-2026-12';
export const CONSENT_TEXT =
  'Autorizo a Consultoria Inteligente a usar estes dados para responder ao meu contato e preparar o diagnóstico. ' +
  'Os dados não são vendidos nem compartilhados para publicidade. Posso pedir acesso, correção ou exclusão a qualquer momento.';

/** Valida e monta o documento de lead exatamente no formato aceito pelas regras do Firestore. */
export function buildLead(i: LeadInput, nowIso: string) {
  const errs: string[] = [];
  const nome = i.nome.trim(), empresa = i.empresa.trim(), email = i.email.trim().toLowerCase();
  const whatsapp = i.whatsapp.replace(/\D/g, '');
  if (nome.length < 2 || nome.length > 80) errs.push('Informe seu nome.');
  if (empresa.length > 80) errs.push('Nome da empresa muito longo.');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errs.push('E-mail inválido.');
  if (!email && whatsapp.length < 10) errs.push('Informe um e-mail ou WhatsApp para contato.');
  if (whatsapp && (whatsapp.length < 10 || whatsapp.length > 13)) errs.push('WhatsApp inválido (use DDD).');
  if (!SEGMENTS.some((s) => s.code === i.segmento) && i.segmento !== 'outro') errs.push('Escolha o ramo do negócio.');
  if (!['essential', 'complete', 'onsite', 'contato'].includes(i.interesse)) errs.push('Escolha o próximo passo.');
  const mensagem = (i.mensagem ?? '').trim();
  if (mensagem.length > 600) errs.push('Mensagem muito longa (máximo 600 caracteres).');
  if (!i.consentimento) errs.push('É preciso autorizar o uso dos dados para enviarmos o contato.');
  const respostas: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(i.respostas)) {
    if (!/^[A-Z]{2,4}-[A-Z0-9-]{1,10}$/.test(k)) continue;
    if (typeof v === 'string' && v.length <= 40) respostas[k] = v;
    else if (Array.isArray(v) && v.length <= 10 && v.every((x) => typeof x === 'string' && x.length <= 40)) respostas[k] = v as string[];
  }
  if (errs.length) return { ok: false as const, errors: errs };
  return { ok: true as const, doc: {
    nome, empresa, email, whatsapp, segmento: i.segmento, interesse: i.interesse,
    origem: i.origem ?? 'pre-diagnostico', status: 'novo', respostas,
    consentimento: true, consentimentoVersao: CONSENT_VERSION, criadoEm: nowIso, teste: false,
    ...(mensagem ? { mensagem } : {}),
  } };
}

/** Resultado pronto para salvar/publicar: cálculo + recomendações + rastreabilidade. */
export function analyzeDiagnostic(type: DiagnosticType, segment: string, simple: Record<string, unknown>, notApplicable: string[] = [], verified: Record<string, unknown> = {}) {
  const answers = declared(simple, notApplicable);
  for (const [k, v] of Object.entries(verified)) {
    if (v === undefined || v === '') continue;
    answers[k] = { ...(answers[k] ?? {}), verified: { value: v as any, source: 'verified' } };
  }
  const ctx = { type, segment };
  const result = computeDiagnostic(methodology, answers, ctx);
  const recommendations = recommend(methodology, rules, answers, ctx, result);
  return { result, recommendations, computedAt: new Date().toISOString() };
}
