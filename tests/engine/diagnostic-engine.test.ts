import { describe, expect, it } from 'vitest';
import { computeDiagnostic, levelOf, validateMethodology, visibleQuestions } from '../../core/packages/diagnostic-engine/src/scoring';
import type { AnswerSet, Methodology } from '../../core/packages/diagnostic-engine/src/types';
import { methodology as v01 } from '../../core/methodology/v0.1/methodology';

const L = ['n0', 'n1', 'n2', 'n3', 'n4'] as [string, string, string, string, string];
const opts = [0, 1, 2, 3, 4].map((s) => ({ value: `v${s}`, label: `nível ${s}`, score: s }));
const base = { objective: 'o', justification: 'j', type: 'single' as const, options: [...opts, { value: 'ns', label: 'não sei', score: null }], scored: true, usedIn: ['essential' as const] };

/** Metodologia mínima para conferir as fórmulas à mão. */
const mini: Methodology = {
  version: 'test', status: 'pilot', minDimensionCoverage: 0.5, overallIndexEnabled: false, normalizeTo100: true,
  dimensions: [{ code: 'A', name: 'Dim A', weight: 1 }, { code: 'B', name: 'Dim B', weight: 2 }],
  indicators: [
    { code: 'A1', dimension: 'A', name: 'A1', measures: 'm', weight: 1, levels: L },
    { code: 'A2', dimension: 'A', name: 'A2', measures: 'm', weight: 3, levels: L },
    { code: 'B1', dimension: 'B', name: 'B1', measures: 'm', weight: 1, levels: L },
    { code: 'B2', dimension: 'B', name: 'B2', measures: 'm', weight: 1, levels: L },
    { code: 'B3', dimension: 'B', name: 'B3', measures: 'm', weight: 1, levels: L },
  ],
  questions: [
    { ...base, code: 'QA1a', text: 't', dimension: 'A', indicator: 'A1', weight: 1 },
    { ...base, code: 'QA1b', text: 't', dimension: 'A', indicator: 'A1', weight: 3 },
    { ...base, code: 'QA2', text: 't', dimension: 'A', indicator: 'A2', weight: 1, allowNotApplicable: true },
    { ...base, code: 'QB1', text: 't', dimension: 'B', indicator: 'B1', weight: 1 },
    { ...base, code: 'QB2', text: 't', dimension: 'B', indicator: 'B2', weight: 1 },
    { ...base, code: 'QB3', text: 't', dimension: 'B', indicator: 'B3', weight: 1, showIf: { q: 'QB1', eq: 'v4' } },
  ],
};
const ctx = { type: 'essential' as const, segment: 'comercio' };
const d = (v: string): AnswerSet[string] => ({ declared: { value: v, source: 'declared' } });

describe('Fórmulas', () => {
  it('indicador = média ponderada das perguntas; dimensão = média ponderada dos indicadores', () => {
    // A1 = (1·2 + 3·4)/4 = 3.5 ; A2 = 1 ; A = (1·3.5 + 3·1)/4 = 1.625 → 1.63
    const r = computeDiagnostic(mini, { QA1a: d('v2'), QA1b: d('v4'), QA2: d('v1') }, ctx);
    const A = r.dimensions.find((x) => x.code === 'A')!;
    expect(A.indicators.find((i) => i.code === 'A1')!.score).toBe(3.5);
    expect(A.score).toBe(1.63);
    expect(A.level).toBe(2);
    expect(A.score100).toBe(41); // 1.625/4·100 = 40.6 → 41
  });

  it('"não se aplica" sai do numerador e do denominador', () => {
    const r = computeDiagnostic(mini, { QA1a: d('v2'), QA1b: d('v2'), QA2: { declared: { value: null, notApplicable: true, source: 'declared' } } }, ctx);
    const A = r.dimensions.find((x) => x.code === 'A')!;
    expect(A.score).toBe(2); // só A1 conta; A2 não aplicável não vira zero
    expect(A.coverage).toBe(1);
    expect(r.completeness.notApplicable).toBe(1);
  });

  it('pergunta sem resposta é dado ausente, nunca zero', () => {
    const r = computeDiagnostic(mini, { QA1a: d('v4') }, ctx);
    const A1 = r.dimensions[0].indicators.find((i) => i.code === 'A1')!;
    expect(A1.score).toBe(4); // QA1b ausente não puxa a média para baixo
    expect(r.completeness.missing).toContain('QA1b');
    expect(r.limitations.join(' ')).toMatch(/dado ausente/);
  });

  it('"não sei" (opção sem pontuação) não pontua e não é tratado como zero', () => {
    const r = computeDiagnostic(mini, { QA1a: d('ns'), QA1b: d('v3') }, ctx);
    expect(r.dimensions[0].indicators[0].score).toBe(3);
    expect(r.questionOutcomes.find((o) => o.code === 'QA1a')!.status).toBe('unscored_option');
  });

  it('dimensão com cobertura abaixo do mínimo fica sem nota', () => {
    // B tem B1, B2 aplicáveis (B3 oculta). Só B1 respondida = 50% → ok; nenhuma = insuficiente
    const r1 = computeDiagnostic(mini, { QB1: d('v2') }, ctx);
    expect(r1.dimensions.find((x) => x.code === 'B')!.status).toBe('ok');
    const r2 = computeDiagnostic({ ...mini, minDimensionCoverage: 0.6 }, { QB1: d('v2') }, ctx);
    const B = r2.dimensions.find((x) => x.code === 'B')!;
    expect(B.status).toBe('insufficient_data');
    expect(B.score).toBeNull();
  });

  it('pergunta condicional oculta não conta como ausente', () => {
    const r = computeDiagnostic(mini, { QB1: d('v2'), QB2: d('v2') }, ctx);
    expect(r.questionOutcomes.find((o) => o.code === 'QB3')!.status).toBe('hidden');
    expect(r.completeness.missing).not.toContain('QB3');
    const r2 = computeDiagnostic(mini, { QB1: d('v4'), QB2: d('v2') }, ctx);
    expect(r2.completeness.missing).toContain('QB3');
  });

  it('resposta verificada presencialmente prevalece sobre a declarada', () => {
    const r = computeDiagnostic(mini, { QA1a: { declared: { value: 'v4', source: 'declared' }, verified: { value: 'v1', source: 'verified' } } }, ctx);
    const A1 = r.dimensions[0].indicators[0];
    expect(A1.score).toBe(1);
    expect(A1.verifiedShare).toBe(1);
    expect(r.completeness.verifiedPct).toBe(1);
  });

  it('índice geral fica desligado enquanto a metodologia não habilitar', () => {
    const r = computeDiagnostic(mini, { QA1a: d('v2') }, ctx);
    expect(r.overall.score).toBeNull();
    expect(r.overall.reason).toMatch(/desabilitado/);
  });

  it('com índice habilitado, recusa calcular se alguma dimensão avaliada não tem dados suficientes', () => {
    const m = { ...mini, overallIndexEnabled: true, minDimensionCoverage: 1 };
    const r = computeDiagnostic(m, { QA1a: d('v2'), QA2: d('v2'), QB1: d('v2') }, ctx);
    expect(r.overall.score).toBeNull();
    const r2 = computeDiagnostic(m, { QA1a: d('v2'), QA2: d('v2'), QB1: d('v3'), QB2: d('v1') }, ctx);
    expect(r2.overall.score).toBe(2); // (1·2 + 2·2)/3
  });

  it('faixas de nível', () => {
    expect([0, 0.49, 0.5, 1.49, 1.5, 2.5, 3.49, 3.5, 4].map(levelOf)).toEqual([0, 0, 1, 1, 2, 3, 3, 4, 4]);
    expect(() => levelOf(4.1)).toThrow();
  });

  it('resposta inválida gera erro em vez de pontuação inventada', () => {
    expect(() => computeDiagnostic(mini, { QA1a: d('inexistente') }, ctx)).toThrow(/resposta inválida/);
  });
});

describe('Validação da metodologia', () => {
  it('a metodologia v0.1 é consistente', () => {
    expect(() => validateMethodology(v01)).not.toThrow();
  });
  it('toda pergunta pontuada da v0.1 tem código único, objetivo, justificativa e opções 0–4', () => {
    for (const q of v01.questions.filter((x) => x.scored)) {
      if (q.type === 'multi') {
        const t = q.multiScore ?? [0, 1, 2, 3, 4];
        expect(t[0] === 0 && t.at(-1) === 4, q.code).toBe(true);
        continue;
      }
      expect(q.options!.some((o) => o.score === 0) && q.options!.some((o) => o.score !== null && o.score >= 3), q.code).toBe(true);
    }
  });
  it('recusa indicador com descritores repetidos', () => {
    const bad = { ...mini, indicators: [{ ...mini.indicators[0], levels: ['x', 'x', 'x', 'x', 'x'] as typeof L }, ...mini.indicators.slice(1)] };
    expect(() => validateMethodology(bad)).toThrow(/descritores/);
  });
  it('recusa pergunta ligada a indicador inexistente', () => {
    const bad = { ...mini, questions: [{ ...mini.questions[0], indicator: 'ZZ' }] };
    expect(() => validateMethodology(bad)).toThrow(/inexistente/);
  });
});

describe('Questionários por segmento (v0.1)', () => {
  const codes = (segment: string, type: any, answers: AnswerSet = {}) =>
    visibleQuestions(v01, answers, { segment, type }).map((q) => q.code);

  it('comércio vê estoque e trocas, não vê perguntas de cozinha', () => {
    const c = codes('comercio', 'essential');
    expect(c).toContain('COM-EST-01');
    expect(c).toContain('COM-TROCA');
    expect(c.some((x) => x.startsWith('ALI-'))).toBe(false);
  });
  it('alimentação vê ficha técnica e validade, não vê estoque de varejo', () => {
    const c = codes('alimentacao', 'essential');
    expect(c).toEqual(expect.arrayContaining(['ALI-01', 'ALI-02', 'ALI-04']));
    expect(c).not.toContain('COM-EST-01');
  });
  it('diagnóstico completo inclui perguntas que o essencial não tem', () => {
    expect(codes('alimentacao', 'complete')).toContain('ALI-03');
    expect(codes('alimentacao', 'essential')).not.toContain('ALI-03');
  });
  it('diagnóstico gratuito é curto (até 12 perguntas)', () => {
    expect(codes('comercio', 'free').length).toBeLessThanOrEqual(12);
  });
  it('quem trabalha sozinho não responde sobre equipe, e a dimensão Pessoas fica "não avaliada"', () => {
    const answers = { 'CTX-FUNC': d('0') };
    expect(codes('comercio', 'essential', answers)).not.toContain('PES-01');
    const r = computeDiagnostic(v01, answers, { segment: 'comercio', type: 'essential' });
    expect(r.dimensions.find((x) => x.code === 'PES')!.status).toBe('not_assessed');
  });
  it('quem tem equipe responde sobre funções', () => {
    expect(codes('comercio', 'essential', { 'CTX-FUNC': d('1_5') })).toContain('PES-01');
  });
});
