// VOA · Área do cliente: diagnósticos, questionário, resultados, simulador e dados
import { connect, stamp } from "./runtime.js";
import { $, esc, brl, busy, toast, fmtDate, statusPill, TIPOS } from "./ui.js";
import { priceLabel, simulateQuote, DISCLAIMER, SEGMENTS } from "./voa-core.js";
import { mountQuestionnaire } from "./questionnaire.js";
import { renderResult } from "./results-view.js";
import { loginScreen } from "./login.js";

const be = await connect();
const root = $("#root");
const params = new URLSearchParams(location.search);
let ctx = { user: null, empresa: null, catalogo: null, view: "painel", arg: null };

be.auth.onUser(async user => {
  ctx.user = user;
  if (!user) return loginScreen(root, be, { title: "Área do cliente", subtitle: "Acompanhe seus diagnósticos, resultados e propostas.",
    localIdentities: [["cliente@teste.local", "Cliente de teste (Empresa Teste A)"], ["semacesso@teste.local", "Pessoa sem empresa cadastrada"]] });
  try {
    const empresas = await be.db.where("clientes", "membrosEmails", "array-contains", user.email);
    ctx.empresa = empresas[0] || null;
    ctx.catalogo = await be.db.get("publico/catalogo");
  } catch (e) { root.innerHTML = `<div class="login"><div class="alert neg">${esc(e.message)}</div></div>`; return; }
  if (!ctx.empresa) {
    root.innerHTML = `<div class="login"><div class="card"><h2>Cadastro não encontrado</h2>
      <p class="small">O e-mail <strong>${esc(user.email)}</strong> ainda não está ligado a uma empresa. Depois do primeiro contato, a consultoria cadastra sua empresa e libera o acesso.</p>
      <a class="btn pri" href="index.html#pre">Fazer o pré-diagnóstico</a> <button class="btn ghost" id="out">Sair</button></div></div>`;
    $("#out").onclick = () => be.auth.signOut();
    return;
  }
  if (params.get("solicitar")) { ctx.view = "solicitar"; ctx.arg = params.get("solicitar"); history.replaceState(null, "", "cliente.html"); }
  shell();
});

const base = () => `clientes/${ctx.empresa.id}`;
const NAV = [["painel", "Meus diagnósticos"], ["solicitar", "Solicitar diagnóstico"], ["simulador", "Serviços e orçamento"], ["dados", "Meus dados"]];

function shell() {
  root.innerHTML = `<div class="app">
    <aside class="side"><div class="brand"><img class="mark" src="icons/voa.svg" alt="" aria-hidden="true"><span><b>VOA</b><br><span>Área do cliente</span></span></div>
      ${NAV.map(([k, t]) => `<a href="#" data-v="${k}" class="${ctx.view === k ? "on" : ""}">${t}</a>`).join("")}
      <a href="#" id="sair">Sair</a>
      <div class="who">${esc(ctx.empresa.empresa)}<br>${esc(ctx.user.email)}</div></aside>
    <main class="main" id="main"></main></div>`;
  root.querySelectorAll("[data-v]").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.v); });
  $("#sair").onclick = e => { e.preventDefault(); be.auth.signOut(); };
  render();
}
function go(view, arg = null) { ctx.view = view; ctx.arg = arg; shell(); }

async function render() {
  const m = $("#main");
  m.innerHTML = `<p class="muted">Carregando…</p>`;
  try { await VIEWS[ctx.view](m); } catch (e) { console.error(e); m.innerHTML = `<div class="alert neg">${esc(e.message)}</div>`; }
}

const VIEWS = {
  async painel(m) {
    const ds = (await be.db.list(base() + "/diagnosticos")).sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
    m.innerHTML = `<header><h2>Meus diagnósticos</h2><div class="sp"><button class="btn pri sm" data-go="solicitar">Solicitar diagnóstico</button></div></header>
      ${ds.length ? `<div class="card"><table><thead><tr><th>Diagnóstico</th><th>Solicitado em</th><th>Situação</th><th></th></tr></thead><tbody>
        ${ds.map(d => `<tr><td>${esc(TIPOS[d.tipo])}<div class="small muted">${esc(SEGMENTS.find(s => s.code === d.segmento)?.name || "")}</div></td>
          <td>${fmtDate(d.criadoEm)}</td><td>${statusPill(d.status)}</td>
          <td class="num">${["liberado", "em_andamento"].includes(d.status) ? `<button class="btn pri sm" data-q="${d.id}">Responder</button>`
            : d.status === "publicado" ? `<button class="btn sec sm" data-r="${d.id}">Ver resultado</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div>
      ${ds.some(d => d.status === "solicitado") ? `<div class="alert info small" style="margin-top:12px">Diagnósticos “aguardando pagamento”: a consultoria envia a cobrança pelo seu contato cadastrado. O questionário é liberado assim que o pagamento for confirmado.</div>` : ""}`
      : `<div class="card empty">Você ainda não tem diagnósticos. <br><br><button class="btn pri" data-go="solicitar">Solicitar o primeiro</button></div>`}`;
    m.querySelectorAll("[data-q]").forEach(b => b.onclick = () => go("questionario", b.dataset.q));
    m.querySelectorAll("[data-r]").forEach(b => b.onclick = () => go("resultado", b.dataset.r));
    m.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  },

  async solicitar(m) {
    const prods = ctx.catalogo?.produtos || {};
    const opts = ["essential", "complete", "onsite"].filter(k => prods[k] && prods[k].ativo !== false);
    m.innerHTML = `<header><h2>Solicitar diagnóstico</h2></header>
      <form class="card" id="f" style="max-width:640px">
        <fieldset class="q" style="border:0;padding:0"><legend>Qual diagnóstico?</legend>
        ${opts.map(k => `<label class="opt"><input type="radio" name="tipo" value="${k}" ${ctx.arg === k ? "checked" : ""}> <span><strong>${esc(prods[k].name)} — ${esc(priceLabel(prods[k]))}</strong><br><span class="small muted">${esc(prods[k].promise)}</span></span></label>`).join("")}
        </fieldset>
        <div class="field" style="margin-top:12px"><label for="seg">Ramo do negócio</label><select id="seg">${SEGMENTS.map(s => `<option value="${s.code}" ${ctx.empresa.segmento === s.code ? "selected" : ""}>${s.name}</option>`).join("")}</select></div>
        <p class="small muted">Ao solicitar, a consultoria envia a cobrança pelo seu contato. Para o presencial, o escopo e o valor final são confirmados antes. Nenhum valor é cobrado automaticamente por esta tela.</p>
        <button class="btn pri" type="submit">Solicitar</button></form>`;
    $("#f").onsubmit = async ev => {
      ev.preventDefault();
      const tipo = m.querySelector("input[name=tipo]:checked")?.value;
      if (!tipo) return toast("Escolha um diagnóstico.", "warn");
      await busy(ev.submitter, async () => {
        await be.db.add(base() + "/diagnosticos", { tipo, segmento: $("#seg").value, status: "solicitado", respostas: {}, criadoEm: stamp() });
        toast("Solicitação registrada. A consultoria vai enviar a cobrança.");
        go("painel");
      });
    };
  },

  async questionario(m) {
    const path = `${base()}/diagnosticos/${ctx.arg}`;
    const d = await be.db.get(path);
    if (!d || !["liberado", "em_andamento"].includes(d.status)) { m.innerHTML = `<div class="alert warn">Este questionário não está disponível para respostas.</div>`; return; }
    const state = { type: d.tipo, segment: d.segmento, answers: { ...(d.respostas || {}) }, naoAplica: [...(d.naoAplica || [])] };
    m.innerHTML = `<header><h2>${esc(TIPOS[d.tipo])}: questionário</h2><div class="sp"><button class="btn sec sm" id="salvar">Salvar e continuar depois</button></div></header>
      <div class="card"><div id="qs"></div></div>
      <div class="card"><p class="small">Ao enviar, as respostas ficam bloqueadas para edição e seguem para análise da consultoria. O resultado aparece aqui quando for publicado.</p>
      <button class="btn pri" id="enviar">Enviar para análise</button></div>`;
    mountQuestionnaire($("#qs"), state);
    const save = status => be.db.update(path, { respostas: state.answers, naoAplica: state.naoAplica, status, atualizadoEm: stamp() });
    $("#salvar").onclick = e => busy(e.target, async () => { await save("em_andamento"); toast("Respostas salvas."); });
    $("#enviar").onclick = e => {
      const p = state.progress || { answered: 0, total: 1 };
      const msg = p.answered < p.total ? `Você respondeu ${p.answered} de ${p.total} perguntas. As não respondidas serão tratadas como informação ausente. Enviar mesmo assim?` : "Enviar respostas para análise?";
      if (!confirm(msg)) return;
      busy(e.target, async () => { await save("enviado"); toast("Enviado. Avisaremos quando o resultado estiver pronto."); go("painel"); });
    };
  },

  async resultado(m) {
    const r = await be.db.get(`${base()}/resultados/${ctx.arg}`);
    if (!r || !r.publicado) { m.innerHTML = `<div class="alert warn">Resultado ainda não publicado.</div>`; return; }
    m.innerHTML = `<header><h2>Resultado do diagnóstico</h2><div class="sp no-print"><button class="btn sec sm" id="pdf">Baixar PDF</button></div></header>
      <div class="card"><h3>${esc(ctx.empresa.empresa)}</h3><p class="small muted">Objetivo: identificar dificuldades, gargalos e oportunidades de melhoria na gestão, nos processos e na presença digital, para priorizar ações.</p></div>
      ${renderResult(r.analise, { publishedAt: r.publicadoEm })}`;
    $("#pdf").onclick = () => window.print();
  },

  async simulador(m) {
    const servicos = (ctx.catalogo?.servicos || []).filter(s => s.ativo !== false);
    const sel = new Set();
    const draw = () => {
      let q = null, err = "";
      try { q = sel.size ? simulateQuote(servicos, [...sel]) : null; } catch (e) { err = e.message; }
      $("#res").innerHTML = err ? `<div class="alert neg">${esc(err)}</div>` : !q ? `<p class="muted small">Selecione serviços para ver a estimativa.</p>` : `
        <table><tbody>${q.lines.map(l => `<tr><td><strong>${esc(l.name)}</strong>${l.addedBecause ? `<div class="small muted">Incluído porque é ${esc(l.addedBecause)}</div>` : ""}<div class="small">${l.deliverables.map(esc).join(" · ")}</div></td>
          <td class="num">${l.referencePriceCents ? brl(l.referencePriceCents) : "sob consulta"}</td></tr>`).join("")}</tbody></table>
        ${q.suggestions.length ? `<p class="small" style="margin-top:10px">Pode complementar: ${q.suggestions.map(s => esc(s.name)).join(", ")}</p>` : ""}
        <p style="margin-top:12px"><strong>Estimativa: ${q.lines.some(l => !l.referencePriceCents) ? "a definir na proposta" : brl(q.estimatedTotalCents)}</strong></p>
        <p class="small muted">${esc(DISCLAIMER)}</p>
        <div class="field"><label for="obs">Observação (opcional)</label><textarea id="obs" maxlength="600"></textarea></div>
        <button class="btn pri" id="pedir">Pedir proposta</button>`;
      const b = $("#pedir");
      if (b) b.onclick = () => busy(b, async () => {
        await be.db.add(base() + "/solicitacoes", { servicos: q.lines.map(l => l.code), totalEstimado: q.estimatedTotalCents, observacao: $("#obs").value.slice(0, 600), criadoEm: stamp(), status: "novo" });
        toast("Pedido de proposta enviado à consultoria."); sel.clear(); m.querySelectorAll("input[type=checkbox]").forEach(x => x.checked = false); draw();
      });
    };
    m.innerHTML = `<header><h2>Serviços e orçamento</h2></header>
      <div class="grid"><div class="card"><h3>Serviços</h3>${servicos.map(s => `<label class="opt"><input type="checkbox" value="${esc(s.code)}"> <span><strong>${esc(s.name)}</strong><br><span class="small muted">${esc(s.description)}</span></span></label>`).join("") || `<p class="muted">Catálogo em atualização.</p>`}</div>
      <div class="card"><h3>Estimativa</h3><div id="res"></div></div></div>`;
    m.querySelectorAll("input[type=checkbox]").forEach(c => c.onchange = () => { c.checked ? sel.add(c.value) : sel.delete(c.value); draw(); });
    draw();
  },

  async dados(m) {
    const e = ctx.empresa;
    m.innerHTML = `<header><h2>Meus dados</h2></header><div class="card" style="max-width:640px"><table><tbody>
      ${[["Empresa", e.empresa], ["Responsável", e.contato], ["Ramo", SEGMENTS.find(s => s.code === e.segmento)?.name], ["Cidade", e.cidade], ["Telefone", e.telefone], ["E-mails com acesso", (e.membrosEmails || []).join(", ")]]
        .map(([k, v]) => `<tr><th>${k}</th><td>${esc(v || "—")}</td></tr>`).join("")}</tbody></table>
      <p class="small muted" style="margin-top:12px">Para corrigir dados ou pedir acesso, correção ou exclusão de informações pessoais (LGPD), fale com a consultoria pelo <a href="index.html#contato">formulário de contato</a>. <a href="legal.html#privacidade">Política de privacidade</a>.</p></div>`;
  },
};
