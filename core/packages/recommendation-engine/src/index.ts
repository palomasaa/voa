/**
 * Motor de recomendações por regras — rastreável e determinístico.
 * Uma recomendação só é emitida quando TODAS as perguntas de evidência foram
 * respondidas (dado ausente nunca gera recomendação) e a condição da regra é verdadeira.
 * A IA, se usada, apenas redige o texto final a partir deste resultado; não decide nada.
 */
import { effectiveAnswer, evaluate, isAnswered } from '../../diagnostic-engine/src/conditions';
import type { AnswerSet, Condition, DiagnosticContext, DiagnosticResult, Methodology } from '../../diagnostic-engine/src/types';

export type Level3 = 1 | 2 | 3;

export interface RecommendationRule {
  id: string;
  dimension: string;
  indicator?: string;
  /** Perguntas cuja resposta fundamenta a regra. Todas precisam estar respondidas. */
  evidence: string[];
  when: Condition;
  /** Opcional: só dispara se a nota do indicador for <= este valor (0–4). */
  indicatorMax?: number;
  problem: string;
  justification: string;
  solution: string;
  expectedBenefit: string;
  impact: Level3;
  urgency: Level3;
  effort: Level3;
  costRange: string;
  dependencies: string[];
  specialty: string;
  /** Serviços do catálogo relacionados. Precisam existir no catálogo. */
  serviceCodes: string[];
}

export interface Evidence {
  question: string;
  questionText: string;
  answer: string;
  source: 'declared' | 'verified';
}

export interface Recommendation {
  ruleId: string;
  dimension: string;
  indicator: string | null;
  indicatorScore: number | null;
  problem: string;
  evidence: Evidence[];
  justification: string;
  solution: string;
  expectedBenefit: string;
  effort: Level3;
  urgency: Level3;
  impact: Level3;
  priorityScore: number;
  costRange: string;
  dependencies: string[];
  specialty: string;
  serviceCodes: string[];
  methodologyVersion: string;
}

const EFFORT_LABEL = { 1: 'baixo', 2: 'médio', 3: 'alto' } as const;
export { EFFORT_LABEL };

export function validateRules(rules: RecommendationRule[], m: Methodology, catalogCodes: Set<string>): void {
  const errs: string[] = [];
  const qcodes = new Set(m.questions.map((q) => q.code));
  const ids = new Set<string>();
  for (const r of rules) {
    if (ids.has(r.id)) errs.push(`regra duplicada ${r.id}`);
    ids.add(r.id);
    if (!r.evidence.length) errs.push(`regra ${r.id}: sem evidência`);
    for (const e of r.evidence) if (!qcodes.has(e)) errs.push(`regra ${r.id}: pergunta ${e} inexistente`);
    for (const s of r.serviceCodes) if (!catalogCodes.has(s)) errs.push(`regra ${r.id}: serviço ${s} fora do catálogo`);
    if (!r.justification.trim()) errs.push(`regra ${r.id}: justificativa obrigatória`);
    if (r.indicator && !m.indicators.some((i) => i.code === r.indicator)) errs.push(`regra ${r.id}: indicador ${r.indicator} inexistente`);
  }
  if (errs.length) throw new Error('Regras inválidas:\n- ' + errs.join('\n- '));
}

function answerLabel(m: Methodology, code: string, value: unknown): string {
  const q = m.questions.find((x) => x.code === code)!;
  const label = (v: unknown) => q.options?.find((o) => o.value === String(v))?.label ?? String(v);
  return Array.isArray(value) ? value.map(label).join('; ') || '(nenhum)' : label(value);
}

export function recommend(
  m: Methodology,
  rules: RecommendationRule[],
  answers: AnswerSet,
  ctx: DiagnosticContext,
  result: DiagnosticResult,
): Recommendation[] {
  const indicatorScores = new Map(result.dimensions.flatMap((d) => d.indicators).map((i) => [i.code, i.score]));
  const out: Recommendation[] = [];
  for (const r of rules) {
    const evid: Evidence[] = [];
    let complete = true;
    for (const code of r.evidence) {
      const a = effectiveAnswer(answers, code);
      if (!a || a.notApplicable || !isAnswered(a.value)) { complete = false; break; }
      evid.push({
        question: code,
        questionText: m.questions.find((q) => q.code === code)!.text,
        answer: answerLabel(m, code, a.value),
        source: a.source,
      });
    }
    if (!complete) continue;
    if (!evaluate(r.when, answers, ctx)) continue;
    const indScore = r.indicator ? indicatorScores.get(r.indicator) ?? null : null;
    if (r.indicatorMax !== undefined && (indScore === null || indScore > r.indicatorMax)) continue;
    out.push({
      ruleId: r.id, dimension: r.dimension, indicator: r.indicator ?? null, indicatorScore: indScore,
      problem: r.problem, evidence: evid, justification: r.justification, solution: r.solution,
      expectedBenefit: r.expectedBenefit, effort: r.effort, urgency: r.urgency, impact: r.impact,
      priorityScore: Math.round(((r.impact * r.urgency) / r.effort) * 100) / 100,
      costRange: r.costRange, dependencies: r.dependencies, specialty: r.specialty,
      serviceCodes: r.serviceCodes, methodologyVersion: m.version,
    });
  }
  // Prioridade: maior pontuação primeiro; empate → menor esforço → id (estável)
  return out.sort((a, b) => b.priorityScore - a.priorityScore || a.effort - b.effort || a.ruleId.localeCompare(b.ruleId));
}
