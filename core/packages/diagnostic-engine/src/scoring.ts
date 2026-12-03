/**
 * Motor de cálculo do diagnóstico — determinístico, sem IA.
 *
 * Fórmulas (documentadas em docs/METODOLOGIA.md):
 *   pontuação da pergunta  s_q ∈ [0, 4]
 *   indicador  I = Σ(w_q · s_q) / Σ w_q   sobre perguntas pontuadas e respondidas
 *   dimensão   D = Σ(w_i · I_i) / Σ w_i   sobre indicadores com dados
 *   nível      = faixa de I ou D: [0,0.5)→0, [0.5,1.5)→1, [1.5,2.5)→2, [2.5,3.5)→3, [3.5,4]→4
 *   escala 100 = D / 4 · 100 (somente se a metodologia habilitar)
 * Regras:
 *   - "não se aplica" e perguntas ocultas/inaplicáveis saem do numerador E do denominador;
 *   - pergunta sem resposta = dado ausente, nunca zero;
 *   - dimensão com cobertura de indicadores < minDimensionCoverage não recebe nota;
 *   - índice geral só existe se overallIndexEnabled (desligado na versão piloto).
 */
import { effectiveAnswer, evaluate, isAnswered } from './conditions';
import type {
  AnswerSet, DiagnosticContext, DiagnosticResult, DimensionResult, IndicatorResult,
  Methodology, Question, QuestionOutcome,
} from './types';

export const ENGINE_VERSION = 'diagnostic-engine/1.0.0';

const round2 = (n: number) => Math.round(n * 100) / 100;

export function levelOf(score: number): number {
  if (score < 0 || score > 4 || Number.isNaN(score)) throw new RangeError(`pontuação fora da escala 0–4: ${score}`);
  if (score < 0.5) return 0;
  if (score < 1.5) return 1;
  if (score < 2.5) return 2;
  if (score < 3.5) return 3;
  return 4;
}

export function isVisible(q: Question, answers: AnswerSet, ctx: DiagnosticContext): boolean {
  return q.usedIn.includes(ctx.type) && evaluate(q.showIf, answers, ctx) && evaluate(q.applicableIf, answers, ctx);
}

/** Lista as perguntas que devem ser exibidas, na ordem da metodologia (para o formulário). */
export function visibleQuestions(m: Methodology, answers: AnswerSet, ctx: DiagnosticContext): Question[] {
  return m.questions.filter((q) => isVisible(q, answers, ctx));
}

export function scoreQuestion(q: Question, answers: AnswerSet, ctx: DiagnosticContext): QuestionOutcome {
  const base = { code: q.code, weight: q.weight };
  if (!isVisible(q, answers, ctx)) return { ...base, status: 'hidden', score: null, source: null };
  const ans = effectiveAnswer(answers, q.code);
  if (ans?.notApplicable) {
    if (!q.allowNotApplicable) {
      // "não se aplica" indevido é tratado como ausente, não descarta a pergunta
      return { ...base, status: 'missing', score: null, source: ans.source };
    }
    return { ...base, status: 'not_applicable', score: null, source: ans.source };
  }
  if (!ans || !isAnswered(ans.value)) return { ...base, status: 'missing', score: null, source: null };
  if (!q.scored) return { ...base, status: 'unscored_option', score: null, source: ans.source };

  let score: number | null = null;
  if (q.type === 'single' || q.type === 'boolean') {
    const key = typeof ans.value === 'boolean' ? String(ans.value) : ans.value;
    const opt = q.options?.find((o) => o.value === key);
    if (!opt) throw new Error(`resposta inválida para ${q.code}: ${JSON.stringify(ans.value)}`);
    score = opt.score;
  } else if (q.type === 'multi') {
    if (!Array.isArray(ans.value)) throw new Error(`resposta de ${q.code} deveria ser lista`);
    const valid = ans.value.filter((v) => q.options?.some((o) => o.value === v && o.score !== null));
    const table = q.multiScore ?? [0, 1, 2, 3, 4];
    score = table[Math.min(valid.length, table.length - 1)];
  } else {
    throw new Error(`pergunta ${q.code} do tipo ${q.type} não pode ser pontuada`);
  }
  if (score === null) return { ...base, status: 'unscored_option', score: null, source: ans.source };
  if (score < 0 || score > 4) throw new RangeError(`opção de ${q.code} com pontuação fora de 0–4`);
  return { ...base, status: 'scored', score, source: ans.source };
}

export function computeDiagnostic(m: Methodology, answers: AnswerSet, ctx: DiagnosticContext): DiagnosticResult {
  validateMethodology(m);
  const outcomes = m.questions.map((q) => scoreQuestion(q, answers, ctx));
  const byCode = new Map(outcomes.map((o) => [o.code, o]));

  const indicatorResults: IndicatorResult[] = m.indicators.map((ind) => {
    const qs = m.questions.filter((q) => q.indicator === ind.code && q.scored);
    const os = qs.map((q) => byCode.get(q.code)!);
    const applicable = os.filter((o) => o.status === 'scored' || o.status === 'missing' || o.status === 'unscored_option');
    const scored = os.filter((o) => o.status === 'scored');
    const wsum = scored.reduce((s, o) => s + o.weight, 0);
    const score = wsum > 0 ? round2(scored.reduce((s, o) => s + o.weight * (o.score as number), 0) / wsum) : null;
    const level = score === null ? null : levelOf(score);
    return {
      code: ind.code, dimension: ind.dimension, name: ind.name, measures: ind.measures,
      score, level, levelDescriptor: level === null ? null : ind.levels[level],
      answered: scored.length, applicable: applicable.length,
      verifiedShare: scored.length ? round2(scored.filter((o) => o.source === 'verified').length / scored.length) : 0,
    };
  });

  const dimensions: DimensionResult[] = m.dimensions.map((d) => {
    const inds = indicatorResults.filter((i) => i.dimension === d.code);
    const relevant = inds.filter((i) => i.applicable > 0);
    const withData = relevant.filter((i) => i.score !== null);
    const coverage = relevant.length ? round2(withData.length / relevant.length) : 0;
    if (relevant.length === 0) {
      return { code: d.code, name: d.name, status: 'not_assessed', score: null, score100: null, level: null, coverage, indicators: inds };
    }
    if (coverage < m.minDimensionCoverage || withData.length === 0) {
      return { code: d.code, name: d.name, status: 'insufficient_data', score: null, score100: null, level: null, coverage, indicators: inds };
    }
    const weights = new Map(m.indicators.map((i) => [i.code, i.weight]));
    const wsum = withData.reduce((s, i) => s + weights.get(i.code)!, 0);
    const score = round2(withData.reduce((s, i) => s + weights.get(i.code)! * (i.score as number), 0) / wsum);
    return {
      code: d.code, name: d.name, status: 'ok', score,
      score100: m.normalizeTo100 ? Math.round((score / 4) * 100) : null,
      level: levelOf(score), coverage, indicators: inds,
    };
  });

  const applicableQs = outcomes.filter((o) => o.status === 'scored' || o.status === 'missing' || o.status === 'unscored_option');
  const answered = applicableQs.filter((o) => o.status !== 'missing');
  const missing = applicableQs.filter((o) => o.status === 'missing').map((o) => o.code);
  const verified = answered.filter((o) => o.source === 'verified');

  const limitations: string[] = [];
  if (m.status === 'pilot') limitations.push(`Metodologia ${m.version} em fase piloto: pesos e faixas ainda não foram validados com amostra de empresas.`);
  if (verified.length === 0) limitations.push('Todas as respostas são autodeclaradas; nenhuma informação foi verificada presencialmente.');
  if (missing.length) limitations.push(`${missing.length} pergunta(s) aplicável(is) sem resposta, tratadas como dado ausente (não como zero).`);
  for (const d of dimensions) {
    if (d.status === 'insufficient_data') limitations.push(`Dimensão "${d.name}" sem dados suficientes para resultado (cobertura ${Math.round(d.coverage * 100)}%).`);
  }

  return {
    engineVersion: ENGINE_VERSION,
    methodologyVersion: m.version,
    methodologyStatus: m.status,
    dimensions,
    overall: m.overallIndexEnabled
      ? overallIndex(m, dimensions)
      : { score: null, reason: 'Índice geral desabilitado até a validação da metodologia; resultados apresentados por dimensão.' },
    completeness: {
      applicableQuestions: applicableQs.length,
      answered: answered.length,
      missing,
      notApplicable: outcomes.filter((o) => o.status === 'not_applicable').length,
      answeredPct: applicableQs.length ? round2(answered.length / applicableQs.length) : 0,
      verifiedPct: answered.length ? round2(verified.length / answered.length) : 0,
    },
    limitations,
    questionOutcomes: outcomes,
  };
}

function overallIndex(m: Methodology, dims: DimensionResult[]): { score: number | null; reason: string } {
  const ok = dims.filter((d) => d.status === 'ok');
  const assessed = dims.filter((d) => d.status !== 'not_assessed');
  if (ok.length < assessed.length) {
    return { score: null, reason: 'Há dimensões avaliadas sem dados suficientes; índice geral não calculado.' };
  }
  const w = new Map(m.dimensions.map((d) => [d.code, d.weight]));
  const wsum = ok.reduce((s, d) => s + w.get(d.code)!, 0);
  return { score: round2(ok.reduce((s, d) => s + w.get(d.code)! * (d.score as number), 0) / wsum), reason: 'Média ponderada das dimensões avaliadas.' };
}

/** Recusa metodologias inconsistentes antes de calcular qualquer coisa. */
export function validateMethodology(m: Methodology): void {
  const errs: string[] = [];
  const dims = new Set(m.dimensions.map((d) => d.code));
  const inds = new Map(m.indicators.map((i) => [i.code, i]));
  const codes = new Set<string>();
  for (const i of m.indicators) {
    if (!dims.has(i.dimension)) errs.push(`indicador ${i.code}: dimensão ${i.dimension} inexistente`);
    if (i.levels.length !== 5 || new Set(i.levels).size !== 5) errs.push(`indicador ${i.code}: precisa de 5 descritores distintos`);
    if (!(i.weight > 0)) errs.push(`indicador ${i.code}: peso deve ser > 0`);
  }
  for (const q of m.questions) {
    if (codes.has(q.code)) errs.push(`pergunta duplicada ${q.code}`);
    codes.add(q.code);
    const ind = inds.get(q.indicator);
    if (!ind) errs.push(`pergunta ${q.code}: indicador ${q.indicator} inexistente`);
    else if (ind.dimension !== q.dimension) errs.push(`pergunta ${q.code}: dimensão diverge do indicador`);
    if (q.scored && !(q.weight > 0)) errs.push(`pergunta ${q.code}: peso deve ser > 0`);
    if (q.scored && (q.type === 'single' || q.type === 'boolean' || q.type === 'multi') && !q.options?.length) errs.push(`pergunta ${q.code}: sem opções`);
    for (const o of q.options ?? []) if (o.score !== null && (o.score < 0 || o.score > 4)) errs.push(`pergunta ${q.code}: opção ${o.value} fora de 0–4`);
    if (!q.objective || !q.justification) errs.push(`pergunta ${q.code}: objetivo e justificativa são obrigatórios`);
  }
  if (errs.length) throw new Error('Metodologia inválida:\n- ' + errs.join('\n- '));
}
