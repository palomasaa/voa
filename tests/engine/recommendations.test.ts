import { describe, expect, it } from 'vitest';
import { computeDiagnostic } from '../../core/packages/diagnostic-engine/src/scoring';
import type { AnswerSet } from '../../core/packages/diagnostic-engine/src/types';
import { recommend, validateRules } from '../../core/packages/recommendation-engine/src';
import { methodology } from '../../core/methodology/v0.1/methodology';
import { rules } from '../../core/methodology/v0.1/rules';
import { catalogDraft } from '../../core/methodology/v0.1/catalog-draft';

const d = (v: unknown): AnswerSet[string] => ({ declared: { value: v as any, source: 'declared' } });
const run = (answers: AnswerSet, segment = 'alimentacao') => {
  const ctx = { segment, type: 'essential' as const };
  const result = computeDiagnostic(methodology, answers, ctx);
  return recommend(methodology, rules, answers, ctx, result);
};

describe('Motor de recomendações', () => {
  it('as regras v0.1 citam perguntas existentes e só serviços do catálogo', () => {
    expect(() => validateRules(rules, methodology, new Set(catalogDraft.map((s) => s.code)))).not.toThrow();
  });

  it('recusa regra que recomenda serviço fora do catálogo', () => {
    const bad = [{ ...rules[0], serviceCodes: ['SERVICO-INVENTADO'] }];
    expect(() => validateRules(bad, methodology, new Set(catalogDraft.map((s) => s.code)))).toThrow(/fora do catálogo/);
  });

  it('nenhuma resposta → nenhuma recomendação (dado ausente não gera recomendação)', () => {
    expect(run({})).toEqual([]);
  });

  it('cada recomendação carrega evidência rastreável (pergunta, texto, resposta, origem)', () => {
    const recs = run({ 'FIN-01': d('mesma') });
    expect(recs).toHaveLength(1);
    expect(recs[0]).toMatchObject({
      ruleId: 'R-FIN-01', dimension: 'FIN', indicator: 'FIN-SEP', indicatorScore: 0, methodologyVersion: '0.1.0',
      evidence: [{ question: 'FIN-01', answer: 'Uso a mesma conta para tudo', source: 'declared' }],
    });
    expect(recs[0].justification.length).toBeGreaterThan(20);
  });

  it('boa prática não gera recomendação', () => {
    expect(run({ 'FIN-01': d('revisado'), 'ATD-01': d('medido') })).toEqual([]);
  });

  it('regra com duas evidências só dispara com as duas respondidas', () => {
    expect(run({ 'COM-02': d('nao') }).map((r) => r.ruleId)).not.toContain('R-COM-02');
    expect(run({ 'COM-02': d('nao'), 'TEC-01': d('papel') }).map((r) => r.ruleId)).toContain('R-COM-02');
    expect(run({ 'COM-02': d('nao'), 'TEC-01': d('sistema') }).map((r) => r.ruleId)).not.toContain('R-COM-02');
  });

  it('recomendação depende do segmento (cardápio x catálogo)', () => {
    expect(run({ 'COM-01': d('fotos') }, 'alimentacao').map((r) => r.serviceCodes).flat()).toEqual(['CARD-DIG']);
    expect(run({ 'COM-01': d('fotos') }, 'comercio').map((r) => r.serviceCodes).flat()).toEqual(['CAT-DIG']);
  });

  it('ordena por prioridade = impacto × urgência / esforço', () => {
    const recs = run({ 'FIN-01': d('mesma'), 'EST-01': d('nao'), 'SEG-01': d('perderia') });
    expect(recs.map((r) => [r.ruleId, r.priorityScore])).toEqual([['R-FIN-01', 9], ['R-SEG-01', 9], ['R-EST-01', 2]]);
  });

  it('"não se aplica" não dispara regra', () => {
    expect(run({ 'COM-EST-01': { declared: { value: null, notApplicable: true, source: 'declared' } } }, 'comercio')).toEqual([]);
  });

  it('resultado é determinístico', () => {
    const a = { 'FIN-01': d('mesma'), 'FIN-02': d('nao'), 'ATD-01': d('pessoal'), 'ALI-01': d('cabeca') };
    expect(run(a)).toEqual(run(a));
  });
});
