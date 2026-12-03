import type { AnswerSet, AnswerValue, Condition, DiagnosticContext } from './types';

/** Resposta efetiva: a verificada presencialmente prevalece sobre a declarada. */
export function effectiveAnswer(answers: AnswerSet, code: string) {
  const a = answers[code];
  return a?.verified ?? a?.declared;
}

function isAnswered(v: AnswerValue | undefined): boolean {
  if (v === null || v === undefined) return false;
  if (typeof v === 'string') return v.trim() !== '';
  if (Array.isArray(v)) return v.length > 0;
  return true;
}

export function evaluate(cond: Condition | undefined, answers: AnswerSet, ctx: DiagnosticContext): boolean {
  if (!cond) return true;
  if ('all' in cond) return cond.all.every((c) => evaluate(c, answers, ctx));
  if ('any' in cond) return cond.any.some((c) => evaluate(c, answers, ctx));
  if ('not' in cond) return !evaluate(cond.not, answers, ctx);
  if ('segment' in cond) {
    const list = Array.isArray(cond.segment) ? cond.segment : [cond.segment];
    return list.includes(ctx.segment);
  }
  if ('diagnosticType' in cond) {
    const list = Array.isArray(cond.diagnosticType) ? cond.diagnosticType : [cond.diagnosticType];
    return list.includes(ctx.type);
  }
  const ans = effectiveAnswer(answers, cond.q);
  const v = ans?.notApplicable ? undefined : ans?.value;
  if (cond.answered !== undefined) return isAnswered(v) === cond.answered;
  if (!isAnswered(v)) return false; // condição sobre resposta ausente nunca é verdadeira
  if (cond.eq !== undefined) return v === cond.eq;
  if (cond.in !== undefined) return cond.in.includes(v as AnswerValue);
  if (cond.includes !== undefined) return Array.isArray(v) && v.includes(cond.includes);
  if (cond.gte !== undefined) return typeof v === 'number' && v >= cond.gte;
  if (cond.lte !== undefined) return typeof v === 'number' && v <= cond.lte;
  return isAnswered(v);
}

export { isAnswered };
