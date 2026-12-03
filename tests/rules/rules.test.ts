/**
 * Testes das regras do Firestore contra o EMULADOR oficial.
 * Rodam com:  npm run test:rules   (exige Java; o GitHub Actions executa a cada envio).
 * Dados fictícios. Projeto "demo-voa" nunca toca o Firebase real.
 */
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, addDoc, collection, getDocs, deleteDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;
const OWNER = 'palomasaaa@gmail.com';
const as = (uid: string, email: string, verified = true) =>
  env.authenticatedContext(uid, { email, email_verified: verified }).firestore();
const owner = () => as('u-owner', OWNER);
const admin = () => as('u-admin', 'admin@teste.local');
const colab = () => as('u-colab', 'colab@teste.local');
const clienteA = () => as('u-a', 'a@teste.local');
const clienteB = () => as('u-b', 'b@teste.local');
const anon = () => env.unauthenticatedContext().firestore();

const lead = {
  nome: 'Visitante Teste', empresa: 'Teste', email: 'v@teste.local', whatsapp: '11999999999', segmento: 'comercio',
  interesse: 'essential', origem: 'pre-diagnostico', status: 'novo', respostas: { 'FIN-01': 'mesma' },
  consentimento: true, consentimentoVersao: 'v1', criadoEm: '2026-12-02T22:00:00Z', teste: false,
};

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-voa', firestore: { rules: readFileSync('firestore.rules', 'utf8') } });
});
afterAll(async () => env.cleanup());
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'equipe/acesso'), { admins: ['admin@teste.local'], colaboradores: ['colab@teste.local'] });
    await setDoc(doc(db, 'publico/catalogo'), { produtos: { essential: { priceCents: 4990 } } });
    await setDoc(doc(db, 'clientes/A'), { empresa: 'Loja A', membrosEmails: ['a@teste.local'], teste: true });
    await setDoc(doc(db, 'clientes/B'), { empresa: 'Lanchonete B', membrosEmails: ['b@teste.local'], teste: true });
    await setDoc(doc(db, 'clientes/A/diagnosticos/d1'), { tipo: 'essential', segmento: 'comercio', status: 'liberado', respostas: {} });
    await setDoc(doc(db, 'clientes/B/diagnosticos/d2'), { tipo: 'essential', segmento: 'alimentacao', status: 'liberado', respostas: {} });
    await setDoc(doc(db, 'clientes/A/resultados/pub'), { publicado: true });
    await setDoc(doc(db, 'clientes/A/resultados/rasc'), { publicado: false });
    await setDoc(doc(db, 'interno/tributario'), { regime: 'mei' });
    await setDoc(doc(db, 'tempo/t1'), { quem: 'admin@teste.local', minutos: 45 });
    await setDoc(doc(db, 'leads/l1'), lead);
  });
});

describe('Isolamento entre clientes', () => {
  it('cliente A lê a própria empresa', () => assertSucceeds(getDoc(doc(clienteA(), 'clientes/A'))));
  it('cliente A não lê a empresa B', () => assertFails(getDoc(doc(clienteA(), 'clientes/B'))));
  it('cliente A não lê diagnóstico de B', () => assertFails(getDoc(doc(clienteA(), 'clientes/B/diagnosticos/d2'))));
  it('cliente A não lista diagnósticos de B', () => assertFails(getDocs(collection(clienteA(), 'clientes/B/diagnosticos'))));
  it('cliente A não escreve no diagnóstico de B', () =>
    assertFails(updateDoc(doc(clienteA(), 'clientes/B/diagnosticos/d2'), { respostas: { x: 1 }, status: 'em_andamento' })));
  it('cliente A não se adiciona à empresa B', () =>
    assertFails(updateDoc(doc(clienteA(), 'clientes/B'), { membrosEmails: ['b@teste.local', 'a@teste.local'] })));
  it('e-mail não verificado não dá acesso', () => assertFails(getDoc(doc(as('u-a2', 'a@teste.local', false), 'clientes/A'))));
});

describe('Resultados só depois de publicados', () => {
  it('cliente lê resultado publicado', () => assertSucceeds(getDoc(doc(clienteA(), 'clientes/A/resultados/pub'))));
  it('cliente não lê resultado em revisão', () => assertFails(getDoc(doc(clienteA(), 'clientes/A/resultados/rasc'))));
  it('cliente não publica o próprio resultado', () =>
    assertFails(setDoc(doc(clienteA(), 'clientes/A/resultados/rasc'), { publicado: true })));
});

describe('Respostas do cliente', () => {
  it('responde e envia diagnóstico liberado', () =>
    assertSucceeds(updateDoc(doc(clienteA(), 'clientes/A/diagnosticos/d1'), { respostas: { 'FIN-01': 'mesma' }, status: 'enviado', atualizadoEm: 'x' })));
  it('não muda o tipo nem o preço', () =>
    assertFails(updateDoc(doc(clienteA(), 'clientes/A/diagnosticos/d1'), { tipo: 'complete', status: 'em_andamento' })));
  it('não pula para publicado', () =>
    assertFails(updateDoc(doc(clienteA(), 'clientes/A/diagnosticos/d1'), { status: 'publicado' })));
  it('não altera depois de enviado', async () => {
    await env.withSecurityRulesDisabled((ctx) => updateDoc(doc(ctx.firestore(), 'clientes/A/diagnosticos/d1'), { status: 'enviado' }));
    await assertFails(updateDoc(doc(clienteA(), 'clientes/A/diagnosticos/d1'), { respostas: { 'FIN-01': 'revisado' }, status: 'em_andamento' }));
  });
  it('solicita novo diagnóstico vazio', () =>
    assertSucceeds(addDoc(collection(clienteA(), 'clientes/A/diagnosticos'), { tipo: 'complete', segmento: 'comercio', status: 'solicitado', respostas: {}, criadoEm: 'x' })));
  it('não cria diagnóstico já liberado (pularia o pagamento)', () =>
    assertFails(addDoc(collection(clienteA(), 'clientes/A/diagnosticos'), { tipo: 'complete', segmento: 'comercio', status: 'liberado', respostas: {} })));
});

describe('Dados internos', () => {
  for (const p of ['interno/tributario', 'tempo/t1', 'leads/l1', 'equipe/acesso']) {
    it(`cliente não lê ${p}`, () => assertFails(getDoc(doc(clienteA(), p))));
  }
  it('colaborador não lê configuração tributária', () => assertFails(getDoc(doc(colab(), 'interno/tributario'))));
  it('colaborador não lê tempo de outra pessoa', () => assertFails(getDoc(doc(colab(), 'tempo/t1'))));
  it('administrador lê configuração tributária', () => assertSucceeds(getDoc(doc(admin(), 'interno/tributario'))));
  it('proprietária lê tudo', () => assertSucceeds(getDoc(doc(owner(), 'interno/tributario'))));
  it('colaborador não altera preços', () => assertFails(setDoc(doc(colab(), 'publico/catalogo'), { produtos: {} })));
  it('administrador altera preços', () => assertSucceeds(setDoc(doc(admin(), 'publico/catalogo'), { produtos: { essential: { priceCents: 5990 } } })));
  it('colaborador registra o próprio tempo', () =>
    assertSucceeds(addDoc(collection(colab(), 'tempo'), { quem: 'colab@teste.local', minutos: 30, diagnostico: 'd1' })));
  it('ninguém registra tempo em nome de outra pessoa', () =>
    assertFails(addDoc(collection(colab(), 'tempo'), { quem: 'admin@teste.local', minutos: 30 })));
  it('colaborador não se promove a administrador', () =>
    assertFails(setDoc(doc(colab(), 'equipe/acesso'), { admins: ['colab@teste.local'] })));
});

describe('Visitante', () => {
  it('lê o catálogo público', () => assertSucceeds(getDoc(doc(anon(), 'publico/catalogo'))));
  it('cria lead com consentimento', () => assertSucceeds(addDoc(collection(anon(), 'leads'), lead)));
  it('não cria lead sem consentimento', () => assertFails(addDoc(collection(anon(), 'leads'), { ...lead, consentimento: false })));
  it('não cria lead com campo extra', () => assertFails(addDoc(collection(anon(), 'leads'), { ...lead, status: 'convertido' })));
  it('não lê leads', () => assertFails(getDoc(doc(anon(), 'leads/l1'))));
  it('não lê clientes', () => assertFails(getDoc(doc(anon(), 'clientes/A'))));
  it('não apaga o catálogo', () => assertFails(deleteDoc(doc(anon(), 'publico/catalogo'))));
});

describe('Consulta de empresas do cliente', () => {
  it('cliente lista só as empresas em que é membro', async () => {
    const { query, where } = await import('firebase/firestore');
    await assertSucceeds(getDocs(query(collection(clienteA(), 'clientes'), where('membrosEmails', 'array-contains', 'a@teste.local'))));
  });
  it('cliente não lista todas as empresas', () => assertFails(getDocs(collection(clienteA(), 'clientes'))));
});
