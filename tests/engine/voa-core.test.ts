import { describe, expect, it } from 'vitest';
import { analyzeDiagnostic, buildLead, freeSynthesis, priceLabel, questionsFor, LAUNCH_PRODUCTS } from '../../core/app/voa-core';

const base = { nome: 'Teste Silva', empresa: 'Loja Teste', email: 'teste@exemplo.com', whatsapp: '(11) 98888-7777',
  segmento: 'comercio', interesse: 'essential', consentimento: true, respostas: {} };

describe('Lead do pré-diagnóstico', () => {
  it('monta documento no formato aceito pelas regras', () => {
    const r = buildLead({ ...base, respostas: { 'FIN-01': 'mesma', 'hack': 'x', 'ATD-01': 'a'.repeat(99) } }, '2026-12-02T22:00:00Z');
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.doc.whatsapp).toBe('11988887777');
      expect(r.doc.respostas).toEqual({ 'FIN-01': 'mesma' }); // chaves e tamanhos inválidos descartados
      expect(r.doc.status).toBe('novo');
      expect(r.doc.consentimento).toBe(true);
    }
  });
  it('recusa sem consentimento', () => {
    const r = buildLead({ ...base, consentimento: false }, 'x');
    expect(r.ok).toBe(false);
  });
  it('exige ao menos um meio de contato', () => {
    const r = buildLead({ ...base, email: '', whatsapp: '' }, 'x');
    expect(r.ok === false && r.errors.join()).toMatch(/e-mail ou WhatsApp/);
  });
});

describe('Pré-diagnóstico gratuito', () => {
  it('é curto e muda conforme o segmento', () => {
    expect(questionsFor('free', 'comercio', {}).length).toBeLessThanOrEqual(12);
  });
  it('síntese é preliminar: sem notas, no máximo 3 pontos, com a resposta que originou cada ponto', () => {
    const s = freeSynthesis('alimentacao', { 'FIN-01': 'mesma', 'FIN-02': 'nao', 'ATD-01': 'pessoal', 'EST-01': 'nao', 'TEC-02': 'nao_aparece' });
    expect(s.attentionPoints).toHaveLength(3);
    expect(JSON.stringify(s)).not.toMatch(/score|nivel|level/i);
    expect(s.attentionPoints[0].because).toMatch(/“/);
    expect(s.caveat).toMatch(/preliminar/);
  });
  it('sem respostas não inventa pontos de atenção', () => {
    expect(freeSynthesis('comercio', {}).attentionPoints).toEqual([]);
  });
});

describe('Análise completa', () => {
  it('resposta verificada presencialmente prevalece', () => {
    const a = analyzeDiagnostic('onsite', 'comercio', { 'FIN-01': 'revisado' }, [], { 'FIN-01': 'mesma' });
    const fin = a.result.dimensions.find((d) => d.code === 'FIN')!;
    expect(fin.indicators.find((i) => i.code === 'FIN-SEP')!.score).toBe(0);
    expect(a.recommendations.map((r) => r.ruleId)).toContain('R-FIN-01');
  });
});

describe('Preços de lançamento', () => {
  it('rótulos', () => {
    expect(priceLabel(LAUNCH_PRODUCTS.free)).toBe('Gratuito');
    expect(priceLabel(LAUNCH_PRODUCTS.essential)).toMatch(/49,90/);
    expect(priceLabel(LAUNCH_PRODUCTS.onsite)).toMatch(/^a partir de R\$\s?350,00$/);
  });
});
