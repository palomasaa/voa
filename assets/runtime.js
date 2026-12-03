// VOA · camada de dados e login.
// Modo Firebase: mesmo padrão do COTTA (login Google, Firestore com cache local).
// Modo local de teste: quando firebase-config.js está vazio. Dados ficam só neste navegador,
// as regras de segurança NÃO são aplicadas e uma faixa avisa isso em todas as telas.
import { firebaseConfig, OWNER_EMAIL, FB } from "../firebase-config.js";
import { LAUNCH_PRODUCTS, catalogDraft } from "./voa-core.js";

export const LOCAL = !firebaseConfig.apiKey;
export { OWNER_EMAIL };
const nowIso = () => new Date().toISOString();
const rid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36).slice(-4);

/** Configuração inicial real (não é dado fictício): preços de lançamento, regime MEI, validações pendentes. */
export function initialConfig() {
  return {
    "publico/catalogo": {
      produtos: Object.fromEntries(Object.entries(LAUNCH_PRODUCTS).map(([k, p]) => [k, { ...p, ativo: true }])),
      servicos: catalogDraft.map(s => ({ ...s, ativo: true })),
      atualizadoEm: nowIso(),
    },
    "interno/tributario": { regime: "mei", dasMensalCents: null, rateio: "por_hora", aliquotas: [], revisaoContador: "" },
    "interno/validacao": {
      ofertas: [
        { code: "DIAG-ESSENTIAL", name: "Diagnóstico online essencial", status: "pendente", cnae: "", nota: "", data: "" },
        { code: "DIAG-COMPLETE", name: "Diagnóstico online completo", status: "pendente", cnae: "", nota: "", data: "" },
        { code: "DIAG-ONSITE", name: "Diagnóstico presencial", status: "pendente", cnae: "", nota: "", data: "" },
        ...catalogDraft.map(s => ({ code: s.code, name: s.name, status: "pendente", cnae: "", nota: "", data: "" })),
      ],
    },
    "interno/pagamentos": {
      provedorAtivo: "",
      taxas: [
        { provider: "asaas", method: "pix", pct: 0, fixedCents: 199, fonte: "https://www.asaas.com/precos-e-taxas", conferidoEm: "2026-12-02" },
        { provider: "asaas", method: "cartao_vista", pct: 0.0299, fixedCents: 49, fonte: "https://www.asaas.com/precos-e-taxas", conferidoEm: "2026-12-02" },
      ],
    },
    "interno/custos": { fixos: [], proLaboreCents: null, horasSemana: 30, fracaoFaturavel: 0.6, metaMensalCents: 300000 },
    "equipe/acesso": { admins: [], colaboradores: [] },
  };
}

// ---------------------------------------------------------------- modo local
function localBackend() {
  const KEY = "voa-local-db", UKEY = "voa-local-user";
  const load = () => JSON.parse(localStorage.getItem(KEY) || "null");
  let store = load();
  if (!store) {
    store = { ...initialConfig() };
    store["clientes/teste-a"] = { empresa: "Empresa Teste A (fictícia)", contato: "Cliente Teste", segmento: "comercio", membrosEmails: ["cliente@teste.local"], teste: true, criadoEm: nowIso() };
    localStorage.setItem(KEY, JSON.stringify(store));
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(store));
  const listeners = new Set();
  let user = JSON.parse(localStorage.getItem(UKEY) || "null");
  const db = {
    async get(path) { return store[path] ? { id: path.split("/").pop(), ...structuredClone(store[path]) } : null; },
    async set(path, data) { store[path] = structuredClone(data); save(); },
    async update(path, data) { if (!store[path]) throw new Error("documento inexistente: " + path); store[path] = { ...store[path], ...structuredClone(data) }; save(); },
    async add(col, data) { const id = rid(); store[col + "/" + id] = structuredClone(data); save(); return id; },
    async remove(path) { delete store[path]; save(); },
    async where(col, field, op, value) {
      const all = await db.list(col);
      return all.filter(d => op === "array-contains" ? (d[field] || []).includes(value) : d[field] === value);
    },
    async list(col) {
      const depth = col.split("/").length + 1;
      return Object.keys(store).filter(k => k.startsWith(col + "/") && k.split("/").length === depth)
        .map(k => ({ id: k.split("/").pop(), ...structuredClone(store[k]) }));
    },
  };
  const auth = {
    get user() { return user; },
    onUser(cb) { listeners.add(cb); cb(user); return () => listeners.delete(cb); },
    async signIn(email) { user = { uid: "local-" + email, email, name: email.split("@")[0], verified: true }; localStorage.setItem(UKEY, JSON.stringify(user)); listeners.forEach(f => f(user)); },
    async signOut() { user = null; localStorage.removeItem(UKEY); listeners.forEach(f => f(null)); },
  };
  return { mode: "local", db, auth, reset() { localStorage.removeItem(KEY); localStorage.removeItem(UKEY); location.reload(); } };
}

// ---------------------------------------------------------------- Firebase
async function firebaseBackend() {
  const { initializeApp } = await import(FB + "firebase-app.js");
  const A = await import(FB + "firebase-auth.js");
  const F = await import(FB + "firebase-firestore.js");
  const app = initializeApp(firebaseConfig);
  const fauth = A.getAuth(app);
  let fs;
  try { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true, localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) }); }
  catch (_) { fs = F.initializeFirestore(app, { ignoreUndefinedProperties: true }); }
  const friendly = e => {
    const c = e && e.code || "";
    const msg = c.includes("permission-denied") ? "Você não tem permissão para esta ação."
      : c.includes("unavailable") ? "Sem conexão com o servidor. Tente novamente em instantes."
      : c.includes("resource-exhausted") ? "Limite de uso do plano gratuito atingido hoje." : "Não foi possível concluir a ação.";
    const err = new Error(msg); err.cause = e; return err;
  };
  const g = p => p.catch(e => { throw friendly(e); });
  const db = {
    async get(path) { const s = await g(F.getDoc(F.doc(fs, path))); return s.exists() ? { id: s.id, ...s.data() } : null; },
    set: (path, data) => g(F.setDoc(F.doc(fs, path), data)),
    update: (path, data) => g(F.updateDoc(F.doc(fs, path), data)),
    async add(col, data) { const r = await g(F.addDoc(F.collection(fs, col), data)); return r.id; },
    remove: path => g(F.deleteDoc(F.doc(fs, path))),
    async list(col) { const s = await g(F.getDocs(F.collection(fs, col))); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
    async where(col, field, op, value) { const s = await g(F.getDocs(F.query(F.collection(fs, col), F.where(field, op, value)))); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
  };
  let user = null;
  const map = u => u && { uid: u.uid, email: (u.email || "").toLowerCase(), name: u.displayName || u.email, verified: u.emailVerified };
  const auth = {
    get user() { return user; },
    onUser(cb) { return A.onAuthStateChanged(fauth, u => { user = map(u); cb(user); }); },
    async signIn() { await g(A.signInWithPopup(fauth, new A.GoogleAuthProvider())); },
    signOut: () => A.signOut(fauth),
  };
  return { mode: "firebase", db, auth };
}

export async function connect() {
  const be = LOCAL ? localBackend() : await firebaseBackend();
  if (LOCAL) localBanner(be);
  return be;
}

function localBanner(be) {
  const b = document.createElement("div");
  b.className = "local-banner";
  b.setAttribute("role", "status");
  b.innerHTML = `<strong>Ambiente local de teste.</strong> Os dados ficam só neste navegador e as regras de segurança do servidor não estão ativas. <button type="button">Apagar dados de teste</button>`;
  b.querySelector("button").onclick = () => { if (confirm("Apagar todos os dados de teste deste navegador?")) be.reset(); };
  document.body.prepend(b);
}

export const stamp = nowIso;
