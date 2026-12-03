// VOA · Central Administrativa
import { connect, stamp, initialConfig, OWNER_EMAIL } from "./runtime.js";
import { $, esc, brl, busy, toast, fmtDate, statusPill, TIPOS, parseBRL } from "./ui.js";
import {
  analyzeDiagnostic, priceLabel, SEGMENTS, unitEconomics, breakEvenSales, timeStatsByType,
  taxCompliancePendencies, variableTaxRate, fixedMonthlyTaxCents, hourlyCostCents, revenueTargetFeasibility,
} from "./voa-core.js";
import { mountQuestionnaire } from "./questionnaire.js";
import { renderResult } from "./results-view.js";
import { loginScreen, LOCAL_OWNER } from "./login.js";

const be = await connect();
const root = $("#root");
const S = { user: null, role: null, view: "painel", arg: null };

be.auth.onUser(async user => {
  S.user = user;
  if (!user) return loginScreen(root, be, { title: "Central Administrativa", subtitle: "Acesso exclusivo da equipe da Consultoria Inteligente.",
    localIdentities: [LOCAL_OWNER, ["colab@teste.local", "Colaborador de teste"], ["cliente@teste.local", "Cliente de teste (deve ser barrado)"]] });
  S.role = await roleOf(user.email);
  if (!S.role) {
    root.innerHTML = `<div class="login"><div class="card"><h2>Acesso restrito</h2><p class="small">A conta ${esc(user.email)} não faz parte da equipe.</p>
      <button class="btn sec" id="out">Sair</button> <a class="btn ghost" href="cliente.html">Ir para a Área do cliente</a></div></div>`;
    $("#out").onclick = () => be.auth.signOut();
    return;
  }
  shell();
});

async function roleOf(email) {
  if (email === OWNER_EMAIL) return "owner";
  try {
    const a = await be.db.get("equipe/acesso");
    if (a?.admins?.includes(email)) return "admin";
    if (a?.colaboradores?.includes(email)) return "colaborador";
  } catch (_) { /* sem permissão = não é da equipe */ }
  return null;
}
const isAdmin = () => S.role === "owner" || S.role === "admin";

const NAV = [
  ["painel", "Painel", false], ["leads", "Leads", false], ["clientes", "Clientes", false], ["diagnosticos", "Diagnósticos", false],
  ["tempo", "Tempo", false], ["rentabilidade", "Rentabilidade", true], ["config", "Configurações", true],
];

function shell() {
  root.innerHTML = `<div class="app">
    <aside class="side"><div class="brand"><img class="mark" src="icons/voa.svg" alt="" aria-hidden="true"><span><b>VOA</b><br><span>Central</span></span></div>
      ${NAV.filter(([, , adm]) => !adm || isAdmin()).map(([k, t]) => `<a href="#" data-v="${k}" class="${S.view === k ? "on" : ""}">${t}</a>`).join("")}
      <a href="#" id="sair">Sair</a>
      <div class="who">${esc(S.user.email)}<br>${{ owner: "Proprietária", admin: "Administrador", colaborador: "Colaborador" }[S.role]}</div></aside>
    <main class="main" id="main"></main></div>`;
  root.querySelectorAll("[data-v]").forEach(a => a.onclick = e => { e.preventDefault(); go(a.dataset.v); });
  $("#sair").onclick = e => { e.preventDefault(); be.auth.signOut(); };
  render();
}
function go(view, arg = null) { S.view = view; S.arg = arg; shell(); }
async function render() {
  const m = $("#main");
  m.innerHTML = `<p class="muted">Carregando…</p>`;
  try { await V[S.view](m); } catch (e) { console.error(e); m.innerHTML = `<div class="alert neg">${esc(e.message)}</div>`; }
}
const log = (acao, detalhe) => be.db.add("historico", { quem: S.user.email, acao, detalhe, em: stamp() }).catch(() => {});

async function allDiagnostics() {
  const clientes = await be.db.list("clientes");
  const out = [];
  for (const c of clientes) for (const d of await be.db.list(`clientes/${c.id}/diagnosticos`)) out.push({ ...d, cliente: c });
  return { clientes, diags: out.sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || "")) };
}
async function config() {
  const [trib, val, pag, cus, cat] = await Promise.all(["interno/tributario", "interno/validacao", "interno/pagamentos", "interno/custos", "publico/catalogo"].map(p => be.db.get(p)));
  return { trib, val, pag, cus, cat };
}
const taxSettings = trib => ({ regime: trib?.regime || "mei", meiDasMonthlyCents: trib?.dasMensalCents ?? null,
  rates: (trib?.aliquotas || []).map(a => ({ regime: trib.regime, appliesTo: a.appliesTo || "*", effectiveRate: a.rate, sourceNote: a.fonte, validFrom: a.validFrom, validTo: a.validTo || null })) });

// =====================================================================
const V = {
  async painel(m) {
    const [{ clientes, diags }, leads] = await Promise.all([allDiagnostics(), be.db.list("leads")]);
    const cfg = isAdmin() ? await config() : null;
    const count = s => diags.filter(d => d.status === s).length;
    const pend = [];
    if (cfg) {
      if (!cfg.cat || !cfg.trib) pend.push("Configuração inicial ainda não criada (Configurações).");
      const tp = taxCompliancePendencies(taxSettings(cfg.trib), (cfg.val?.ofertas || []).map(o => ({ code: o.code, name: o.name, status: o.status })));
      const cnae = tp.filter(t => t.startsWith("Validar com o contador"));
      pend.push(...tp.filter(t => !t.startsWith("Validar com o contador")));
      if (cnae.length) pend.push(`${cnae.length} oferta(s) aguardam validação de CNAE/enquadramento com o contador antes de serem vendidas (Configurações › Validação de CNAE).`);
      if (cfg.cus && cfg.cus.proLaboreCents == null) pend.push("Informar o pró-labore desejado (Configurações › Custos e trabalho) para calcular custo-hora e rentabilidade.");
      if (cfg.pag && !cfg.pag.provedorAtivo) pend.push("Escolher o provedor de pagamento ativo (Configurações › Pagamentos).");
    }
    const k = (n, l, v) => `<div class="card"><div class="kpi">${n}</div><div class="kpi-l">${l}</div>${v ? `<button class="btn ghost sm" data-go="${v}">Abrir</button>` : ""}</div>`;
    const receita = diags.filter(d => d.precoCobradoCents && !["solicitado", "cancelado"].includes(d.status)).reduce((s, d) => s + d.precoCobradoCents, 0);
    m.innerHTML = `<header><h2>Painel</h2></header>
      <div class="grid">
        ${k(leads.filter(l => l.status === "novo").length, "leads novos", "leads")}
        ${k(clientes.length, "clientes", "clientes")}
        ${k(count("solicitado"), "diagnósticos aguardando pagamento", "diagnosticos")}
        ${k(count("enviado") + count("em_revisao"), "diagnósticos para analisar/publicar", "diagnosticos")}
        ${k(count("publicado"), "diagnósticos publicados", "diagnosticos")}
        ${isAdmin() ? k(brl(receita), "faturamento bruto registrado em diagnósticos (não é lucro)", "rentabilidade") : ""}
      </div>
      ${pend.length ? `<div class="card" style="margin-top:14px"><h3>Pendências</h3>${pend.map(p => `<div class="alert ${/NÃO|tributári|contador|CNAE|DAS/.test(p) ? "warn" : "info"} small">${esc(p)}</div>`).join("")}</div>` : ""}`;
    m.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));
  },

  async leads(m) {
    const leads = (await be.db.list("leads")).sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
    m.innerHTML = `<header><h2>Leads</h2></header>${leads.length ? `<div class="card"><table><thead><tr><th>Contato</th><th>Origem / interesse</th><th>Data</th><th>Situação</th><th></th></tr></thead><tbody>
      ${leads.map(l => `<tr><td><strong>${esc(l.nome)}</strong>${l.empresa ? ` · ${esc(l.empresa)}` : ""}<div class="small muted">${esc(l.email)} ${esc(l.whatsapp)}</div>${l.mensagem ? `<div class="small">“${esc(l.mensagem)}”</div>` : ""}</td>
        <td class="small">${esc(l.origem)}<br>${esc(TIPOS[l.interesse] || l.interesse)} · ${esc(SEGMENTS.find(s => s.code === l.segmento)?.name || l.segmento)}<br>${Object.keys(l.respostas || {}).length} respostas do pré-diagnóstico</td>
        <td class="small">${fmtDate(l.criadoEm)}</td>
        <td><select data-st="${l.id}">${["novo", "contatado", "qualificado", "convertido", "perdido"].map(s => `<option ${l.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
        <td>${l.status !== "convertido" && l.email ? `<button class="btn sec sm" data-conv="${l.id}">Converter em cliente</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="card empty">Nenhum lead ainda. Eles chegam pelo pré-diagnóstico e pelo contato do site.</div>`}`;
    m.querySelectorAll("[data-st]").forEach(s => s.onchange = async () => { await be.db.update(`leads/${s.dataset.st}`, { status: s.value }); toast("Situação atualizada."); });
    m.querySelectorAll("[data-conv]").forEach(b => b.onclick = () => busy(b, async () => {
      const l = leads.find(x => x.id === b.dataset.conv);
      const id = await be.db.add("clientes", { empresa: l.empresa || l.nome, contato: l.nome, email: l.email, telefone: l.whatsapp, segmento: l.segmento,
        membrosEmails: [l.email], origem: l.origem, leadId: l.id, criadoEm: stamp(), teste: false, historico: [{ em: stamp(), evento: "Convertido de lead" }] });
      await be.db.update(`leads/${l.id}`, { status: "convertido" });
      log("lead_convertido", { lead: l.id, cliente: id });
      toast("Cliente criado. Ele já pode entrar na Área do cliente com o e-mail " + l.email);
      go("cliente", id);
    }));
  },

  async clientes(m) {
    const cs = (await be.db.list("clientes")).sort((a, b) => (a.empresa || "").localeCompare(b.empresa || ""));
    m.innerHTML = `<header><h2>Clientes</h2><div class="sp"><button class="btn pri sm" id="novo">Novo cliente</button></div></header>
      <div id="form"></div>
      ${cs.length ? `<div class="card"><table><thead><tr><th>Empresa</th><th>Responsável</th><th>Ramo</th><th>Desde</th></tr></thead><tbody>
      ${cs.map(c => `<tr><td><a href="#" data-c="${c.id}"><strong>${esc(c.empresa)}</strong></a>${c.teste ? ` <span class="pill warn">teste</span>` : ""}</td><td>${esc(c.contato)}</td><td>${esc(SEGMENTS.find(s => s.code === c.segmento)?.name || "")}</td><td class="small">${fmtDate(c.criadoEm)}</td></tr>`).join("")}
      </tbody></table></div>` : `<div class="card empty">Nenhum cliente cadastrado.</div>`}`;
    m.querySelectorAll("[data-c]").forEach(a => a.onclick = e => { e.preventDefault(); go("cliente", a.dataset.c); });
    $("#novo").onclick = () => { $("#form").innerHTML = clientForm({}); bindClientForm(null); };
  },

  async cliente(m) {
    const path = `clientes/${S.arg}`;
    const c = await be.db.get(path);
    c._obs = (await be.db.get(`notas/cliente_${S.arg}`))?.texto || "";
    const ds = (await be.db.list(path + "/diagnosticos")).sort((a, b) => (b.criadoEm || "").localeCompare(a.criadoEm || ""));
    const sols = await be.db.list(path + "/solicitacoes");
    m.innerHTML = `<header><h2>${esc(c.empresa)}</h2><div class="sp"><button class="btn sec sm" id="voltar">Voltar</button><button class="btn sec sm" id="editar">Editar cadastro</button><button class="btn pri sm" id="nd">Criar diagnóstico</button></div></header>
      <div id="form"></div>
      <div class="grid"><div class="card small">
        <p><strong>Responsável:</strong> ${esc(c.contato)}<br><strong>E-mails com acesso:</strong> ${esc((c.membrosEmails || []).join(", "))}<br><strong>Telefone:</strong> ${esc(c.telefone || "—")} · <strong>Cidade:</strong> ${esc(c.cidade || "—")}<br><strong>CPF/CNPJ:</strong> ${esc(c.documento || "—")} · <strong>Origem:</strong> ${esc(c.origem || "—")}</p>
        ${c._obs ? `<p><strong>Observações internas:</strong> ${esc(c._obs)}</p>` : ""}
      </div>
      <div class="card"><h3>Pedidos de proposta</h3>${sols.length ? sols.map(s => `<p class="small">${fmtDate(s.criadoEm)} · ${s.servicos.map(esc).join(", ")} · estimativa ${s.totalEstimado ? brl(s.totalEstimado) : "a definir"}${s.observacao ? ` · “${esc(s.observacao)}”` : ""}</p>`).join("") : `<p class="muted small">Nenhum.</p>`}</div></div>
      <div class="card"><h3>Diagnósticos</h3>${ds.length ? `<table><thead><tr><th>Tipo</th><th>Data</th><th>Situação</th><th>Valor cobrado</th><th></th></tr></thead><tbody>
        ${ds.map(d => `<tr><td>${esc(TIPOS[d.tipo])}</td><td class="small">${fmtDate(d.criadoEm)}</td><td>${statusPill(d.status)}</td><td class="num">${d.precoCobradoCents != null ? brl(d.precoCobradoCents) : "—"}</td>
          <td class="num">${d.status === "solicitado" ? `<button class="btn pri sm" data-lib="${d.id}">Confirmar pagamento e liberar</button>` : ""}
          ${["enviado", "em_revisao", "publicado"].includes(d.status) ? `<button class="btn sec sm" data-an="${d.id}">Analisar</button>` : ""}</td></tr>`).join("")}</tbody></table>` : `<p class="muted small">Nenhum diagnóstico.</p>`}</div>`;
    $("#voltar").onclick = () => go("clientes");
    $("#editar").onclick = () => { $("#form").innerHTML = clientForm(c); bindClientForm(S.arg); };
    $("#nd").onclick = () => newDiagForm(c);
    m.querySelectorAll("[data-lib]").forEach(b => b.onclick = () => releaseForm(c, ds.find(d => d.id === b.dataset.lib)));
    m.querySelectorAll("[data-an]").forEach(b => b.onclick = () => go("analise", { c: S.arg, d: b.dataset.an }));
  },

  async diagnosticos(m) {
    const { diags } = await allDiagnostics();
    const groups = [["solicitado", "Aguardando pagamento"], ["enviado", "Enviados pelo cliente — analisar"], ["em_revisao", "Em revisão — publicar"], ["liberado", "Liberados (cliente respondendo)"], ["em_andamento", "Em andamento"], ["publicado", "Publicados"]];
    m.innerHTML = `<header><h2>Diagnósticos</h2></header>${groups.map(([s, t]) => {
      const list = diags.filter(d => d.status === s);
      return list.length ? `<div class="card"><h3>${t} (${list.length})</h3><table><tbody>${list.map(d => `<tr><td><a href="#" data-c="${d.cliente.id}">${esc(d.cliente.empresa)}</a></td><td>${esc(TIPOS[d.tipo])}</td><td class="small">${fmtDate(d.atualizadoEm || d.criadoEm)}</td>
        <td class="num">${["enviado", "em_revisao", "publicado"].includes(s) ? `<button class="btn sec sm" data-an="${d.cliente.id}|${d.id}">Analisar</button>` : ""}</td></tr>`).join("")}</tbody></table></div>` : "";
    }).join("") || `<div class="card empty">Nenhum diagnóstico ainda.</div>`}`;
    m.querySelectorAll("[data-c]").forEach(a => a.onclick = e => { e.preventDefault(); go("cliente", a.dataset.c); });
    m.querySelectorAll("[data-an]").forEach(b => b.onclick = () => { const [c, d] = b.dataset.an.split("|"); go("analise", { c, d }); });
  },

  async analise(m) {
    const { c, d } = S.arg;
    const dPath = `clientes/${c}/diagnosticos/${d}`, rPath = `clientes/${c}/resultados/${d}`;
    const [cli, diag, res, notas] = await Promise.all([be.db.get(`clientes/${c}`), be.db.get(dPath), be.db.get(rPath), be.db.where("notas", "diagnostico", "==", d)]);
    const ver = { type: diag.tipo, segment: diag.segmento, answers: { ...(diag.verificadas || {}) }, naoAplica: [] };
    const compute = () => analyzeDiagnostic(diag.tipo, diag.segmento, diag.respostas || {}, diag.naoAplica || [], ver.answers);
    let analysis = compute();
    m.innerHTML = `<header><h2>Análise · ${esc(cli.empresa)} · ${esc(TIPOS[diag.tipo])}</h2><div class="sp no-print">
        <button class="btn sec sm" id="voltar">Voltar</button>
        ${diag.status !== "publicado" ? `<button class="btn sec sm" id="salvar">Salvar resultado (em revisão)</button><button class="btn pri sm" id="publicar">Publicar para o cliente</button>` : `<span class="pill pos">Publicado em ${fmtDate(res?.publicadoEm)}</span>`}</div></header>
      <div class="alert info small">O cálculo é determinístico (metodologia ${esc(analysis.result.methodologyVersion)}). Revise as respostas, registre observações e confira as recomendações antes de publicar. O cliente só vê o resultado depois da publicação.</div>
      <details class="card"><summary>Respostas verificadas presencialmente (opcional)</summary>
        <p class="small muted">Preencha apenas o que você observou. A resposta verificada substitui a declarada no cálculo e fica identificada no resultado.</p>
        <div id="ver"></div><button class="btn sec sm" id="salvarVer">Salvar verificações</button></details>
      <div class="card"><h3>Observações internas</h3>${notas.map(n => `<p class="small">${fmtDate(n.em)} · ${esc(n.quem)}: ${esc(n.texto)}</p>`).join("")}
        <textarea id="nota" placeholder="Nunca aparece para o cliente"></textarea><button class="btn sec sm" id="addNota" style="margin-top:8px">Registrar observação</button>
        <p class="small" style="margin-top:12px"><a href="#" id="tempoLink">Registrar tempo gasto neste diagnóstico</a></p></div>
      <div id="preview"></div>`;
    const draw = () => { analysis = compute(); $("#preview").innerHTML = renderResult(analysis); };
    draw();
    mountQuestionnaire($("#ver"), ver, () => draw());
    $("#voltar").onclick = () => go("cliente", c);
    $("#tempoLink").onclick = e => { e.preventDefault(); go("tempo", { c, d, tipo: diag.tipo, empresa: cli.empresa }); };
    $("#salvarVer").onclick = e => busy(e.target, async () => { await be.db.update(dPath, { verificadas: ver.answers }); toast("Verificações salvas."); });
    $("#addNota").onclick = e => busy(e.target, async () => {
      const t = $("#nota").value.trim(); if (!t) return;
      await be.db.add("notas", { diagnostico: d, cliente: c, texto: t, quem: S.user.email, em: stamp() }); render();
    });
    const saveResult = async publicar => {
      await be.db.set(rPath, { analise: analysis, publicado: publicar, calculadoEm: analysis.computedAt, ...(publicar ? { publicadoEm: stamp(), publicadoPor: S.user.email } : {}) });
      await be.db.update(dPath, { status: publicar ? "publicado" : "em_revisao", atualizadoEm: stamp() });
      log(publicar ? "diagnostico_publicado" : "diagnostico_revisao", { cliente: c, diagnostico: d });
    };
    const sb = $("#salvar"), pb = $("#publicar");
    if (sb) sb.onclick = () => busy(sb, async () => { await saveResult(false); toast("Resultado salvo, ainda invisível ao cliente."); render(); });
    if (pb) pb.onclick = () => { if (confirm("Publicar? O cliente passa a ver o resultado e as recomendações.")) busy(pb, async () => { await saveResult(true); toast("Publicado."); render(); }); };
  },

  async tempo(m) {
    const pre = S.arg && S.arg.d ? S.arg : null;
    const { diags } = await allDiagnostics();
    const mine = isAdmin() ? await be.db.list("tempo") : await be.db.where("tempo", "quem", "==", S.user.email);
    mine.sort((a, b) => (b.data || "").localeCompare(a.data || ""));
    const stats = timeStatsByType(mine.filter(t => t.tipo).map(t => ({ diagnosticType: t.tipo, minutes: t.minutos })));
    m.innerHTML = `<header><h2>Tempo gasto</h2></header>
      <form class="card" id="f"><div class="row">
        <div class="field"><label for="alvo">Referente a</label><select id="alvo"><option value="">Administração / outro</option>
          ${diags.map(d => `<option value="${d.cliente.id}|${d.id}|${d.tipo}" ${pre && pre.d === d.id ? "selected" : ""}>${esc(d.cliente.empresa)} · ${esc(TIPOS[d.tipo])}</option>`).join("")}</select></div>
        <div class="field"><label for="ativ">Atividade</label><select id="ativ">${["diagnostico", "pesquisa", "planejamento", "reunioes", "execucao", "revisoes", "atendimento", "administracao"].map(a => `<option>${a}</option>`).join("")}</select></div>
        <div class="field"><label for="min">Minutos</label><input id="min" type="number" min="1" max="720" inputmode="numeric"></div>
        <div class="field"><label for="data">Data</label><input id="data" type="date" value="${new Date().toISOString().slice(0, 10)}"></div>
      </div><button class="btn pri" type="submit">Registrar</button></form>
      ${stats.length ? `<div class="card"><h3>Tempo real por tipo de diagnóstico</h3><table><thead><tr><th>Tipo</th><th class="num">Registros</th><th class="num">Média</th><th class="num">Mediana</th><th class="num">Máximo</th></tr></thead><tbody>
        ${stats.map(s => `<tr><td>${esc(TIPOS[s.type])}</td><td class="num">${s.count}</td><td class="num">${s.avgMinutes} min</td><td class="num">${s.medianMinutes} min</td><td class="num">${s.maxMinutes} min</td></tr>`).join("")}</tbody></table>
        <p class="small muted">Soma de todos os registros de cada diagnóstico dividida pelo número de registros. Para custo por diagnóstico, veja Rentabilidade.</p></div>` : ""}
      <div class="card"><h3>Registros ${isAdmin() ? "" : "(seus)"}</h3>${mine.length ? `<table><tbody>${mine.slice(0, 50).map(t => `<tr><td class="small">${esc(t.data)}</td><td>${esc(t.empresa || "Administração")}${t.tipo ? " · " + esc(TIPOS[t.tipo]) : ""}</td><td>${esc(t.atividade)}</td><td class="num">${t.minutos} min</td><td class="small muted">${esc(t.quem)}</td></tr>`).join("")}</tbody></table>` : `<p class="muted small">Nenhum registro.</p>`}</div>`;
    $("#f").onsubmit = ev => {
      ev.preventDefault();
      const minutos = parseInt($("#min").value, 10);
      if (!(minutos > 0 && minutos <= 720)) return toast("Informe entre 1 e 720 minutos.", "warn");
      const [cid, did, tipo] = $("#alvo").value.split("|");
      const empresa = cid ? diags.find(d => d.id === did)?.cliente.empresa : null;
      busy(ev.submitter, async () => {
        await be.db.add("tempo", { quem: S.user.email, minutos, atividade: $("#ativ").value, data: $("#data").value, ...(cid ? { cliente: cid, diagnostico: did, tipo, empresa } : {}), criadoEm: stamp() });
        toast("Tempo registrado."); S.arg = null; render();
      });
    };
  },

  async rentabilidade(m) {
    const { trib, pag, cus, cat } = await config();
    if (!cat || !trib || !cus || !pag) { m.innerHTML = `<div class="alert warn">Crie a configuração inicial em Configurações.</div>`; return; }
    const tempos = await be.db.list("tempo");
    const { diags } = await allDiagnostics();
    const stats = Object.fromEntries(timeStatsByType(tempos.filter(t => t.tipo).map(t => ({ diagnosticType: t.tipo, minutes: t.minutos }))).map(s => [s.type, s]));
    // minutos por diagnóstico = soma dos registros de cada diagnóstico; média entre diagnósticos
    const perDiag = {};
    for (const t of tempos.filter(t => t.diagnostico)) perDiag[t.diagnostico] = { tipo: t.tipo, min: (perDiag[t.diagnostico]?.min || 0) + t.minutos };
    const avgPerDiag = tipo => { const v = Object.values(perDiag).filter(x => x.tipo === tipo).map(x => x.min); return v.length ? Math.round(v.reduce((a, b) => a + b, 0) / v.length) : null; };
    const ts = taxSettings(trib);
    const issues = [];
    let das = 0; try { das = fixedMonthlyTaxCents(ts); } catch (e) { issues.push(e.message); }
    const fixos = (cus.fixos || []).reduce((s, f) => s + (f.ativo === false ? 0 : f.cents), 0);
    const hourly = cus.proLaboreCents != null ? hourlyCostCents({ targetMonthlyIncomeCents: cus.proLaboreCents, monthlyFixedCostsCents: 0, weeklyHours: cus.horasSemana, billableRatio: cus.fracaoFaturavel }) : null;
    if (hourly == null) issues.push("Pró-labore desejado não informado: sem custo-hora, o custo do trabalho não pode ser calculado.");
    const fee = (pag.taxas || []).find(t => t.provider === pag.provedorAtivo && t.method === "pix");
    if (!fee) issues.push("Provedor de pagamento ativo não definido: a taxa de Pix não entra no cálculo.");
    const totalFixed = das + fixos;
    const rows = ["essential", "complete", "onsite"].map(k => {
      const p = cat.produtos[k]; if (!p) return "";
      let rate = 0; try { rate = variableTaxRate(ts, "DIAG-" + k.toUpperCase(), new Date().toISOString().slice(0, 10)); } catch (e) { issues.push(e.message); }
      const minutes = avgPerDiag(k);
      const u = unitEconomics({ priceCents: p.priceCents, paymentFee: fee ? { pct: fee.pct, fixedCents: fee.fixedCents } : { pct: 0, fixedCents: 0 }, variableTaxRate: rate, minutesSpent: minutes ?? 0, hourlyCostCents: hourly ?? 0 });
      const be_ = hourly && minutes != null ? breakEvenSales(totalFixed, u.contributionCents) : null;
      return `<tr><td><strong>${esc(p.name)}</strong></td><td class="num">${esc(priceLabel(p))}</td><td class="num">${brl(u.paymentFeeCents)}</td><td class="num">${brl(u.variableTaxCents)}</td><td class="num">${brl(u.netRevenueCents)}</td>
        <td class="num">${minutes == null ? "sem registros" : minutes + " min"}</td><td class="num">${hourly && minutes != null ? brl(u.laborCostCents) : "—"}</td>
        <td class="num">${hourly && minutes != null ? `<span class="pill ${u.contributionCents > 0 ? "pos" : "neg"}">${brl(u.contributionCents)}</span>` : "—"}</td>
        <td class="num">${hourly ? u.breakEvenMinutes + " min" : "—"}</td><td class="num">${be_ ?? "—"}</td></tr>`;
    }).join("");
    const meta = cus.metaMensalCents;
    const realized = diags.filter(d => d.precoCobradoCents && !["solicitado", "cancelado"].includes(d.status)).reduce((s, d) => s + d.precoCobradoCents, 0);
    m.innerHTML = `<header><h2>Rentabilidade</h2></header>
      <div class="alert info small">Preço de venda não é lucro. Abaixo: o que sobra de cada venda depois da taxa de pagamento, do tributo variável (zero no MEI) e do tempo de trabalho, e quantas vendas por mês cobrem os custos fixos (DAS ${brl(das)} + outros fixos ${brl(fixos)} = ${brl(totalFixed)}).</div>
      ${[...new Set(issues)].map(i => `<div class="alert warn small">${esc(i)}</div>`).join("")}
      <div class="card" style="overflow-x:auto"><table><thead><tr><th>Produto</th><th class="num">Preço</th><th class="num">Taxa pgto.</th><th class="num">Tributo var.</th><th class="num">Líquido</th><th class="num">Tempo médio real</th><th class="num">Custo do trabalho</th><th class="num">Contribuição</th><th class="num">Tempo máx. p/ não ter prejuízo</th><th class="num">Vendas/mês p/ cobrir fixos</th></tr></thead><tbody>${rows}</tbody></table>
      <p class="small muted">Custo-hora: ${hourly ? brl(hourly) : "não calculado"} (pró-labore ÷ horas faturáveis: ${cus.horasSemana} h/semana × ${Math.round(cus.fracaoFaturavel * 100)}%). Tempo médio = soma do tempo registrado por diagnóstico, média entre diagnósticos do mesmo tipo.</p></div>
      <div class="card"><h3>Meta mensal</h3><p>Meta de faturamento bruto: <strong>${brl(meta)}</strong> · registrado em diagnósticos até agora: <strong>${brl(realized)}</strong>.</p>
      ${hourly ? (() => { const f = revenueTargetFeasibility(meta, hourly, { weeklyHours: cus.horasSemana, billableRatio: cus.fracaoFaturavel }); return `<p class="small">Para atingir a meta cobrando apenas o custo-hora, seriam necessárias ${f.hoursNeeded} h faturáveis de ${f.billableHoursAvailable} h disponíveis no mês.</p>`; })() : ""}</div>`;
  },

  async config(m) {
    const { trib, val, pag, cus, cat } = await config();
    if (!cat || !trib) {
      m.innerHTML = `<header><h2>Configurações</h2></header><div class="card"><p>Ainda não há configuração. Criar agora com os preços de lançamento definidos (R$ 0 / R$ 49,90 / R$ 79,90 / a partir de R$ 350), regime MEI com DAS a informar e todas as ofertas com validação de CNAE pendente?</p>
        <button class="btn pri" id="init">Criar configuração inicial</button></div>`;
      $("#init").onclick = e => busy(e.target, async () => { for (const [p, d] of Object.entries(initialConfig())) if (!(await be.db.get(p).catch(() => null))) await be.db.set(p, d); log("config_inicial", {}); render(); });
      return;
    }
    const prods = ["free", "essential", "complete", "onsite"];
    const pct = x => (x * 100).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
    m.innerHTML = `<header><h2>Configurações</h2></header>
    <form class="card" id="fp"><h3>Preços dos diagnósticos</h3><p class="small muted">Hipóteses de lançamento. Alterações valem imediatamente no site e ficam no histórico.</p>
      <table><thead><tr><th>Produto</th><th>Preço (R$)</th><th>“A partir de”</th><th>Ativo</th></tr></thead><tbody>
      ${prods.map(k => { const p = cat.produtos[k]; return `<tr><td>${esc(p.name)}</td><td><input data-price="${k}" value="${(p.priceCents / 100).toFixed(2).replace(".", ",")}" inputmode="decimal" style="max-width:140px"></td>
        <td><input type="checkbox" data-start="${k}" ${p.starting ? "checked" : ""} style="width:20px"></td><td><input type="checkbox" data-ativo="${k}" ${p.ativo !== false ? "checked" : ""} style="width:20px"></td></tr>`; }).join("")}
      </tbody></table><button class="btn pri sm" type="submit" style="margin-top:10px">Salvar preços</button></form>

    <form class="card" id="ft"><h3>Regime tributário</h3>
      <div class="row"><div class="field"><label for="reg">Regime</label><select id="reg">${[["mei", "MEI"], ["simples_nacional", "Simples Nacional"], ["outro", "Outro"]].map(([v, t]) => `<option value="${v}" ${trib.regime === v ? "selected" : ""}>${t}</option>`).join("")}</select></div>
      <div class="field"><label for="das">DAS-MEI mensal (R$) <span class="hint">valor da sua guia no PGMEI</span></label><input id="das" inputmode="decimal" value="${trib.dasMensalCents != null ? (trib.dasMensalCents / 100).toFixed(2).replace(".", ",") : ""}" placeholder="não informado"></div>
      <div class="field"><label for="rat">Rateio dos custos fixos</label><select id="rat">${[["por_hora", "Por hora trabalhada"], ["por_venda", "Por venda"], ["por_receita", "Por receita"]].map(([v, t]) => `<option value="${v}" ${trib.rateio === v ? "selected" : ""}>${t}</option>`).join("")}</select></div></div>
      <p class="small muted">No MEI o DAS é custo fixo mensal: nenhum percentual é aplicado sobre as vendas.</p>
      <h3 style="margin-top:12px">Alíquotas (Simples Nacional ou outro)</h3>
      <p class="small muted">Nenhuma alíquota vem cadastrada. Informe a alíquota efetiva e a orientação contábil que a sustenta. Sem alíquota, o cálculo é recusado.</p>
      <table><tbody>${(trib.aliquotas || []).map((a, i) => `<tr><td>${esc(a.label)}</td><td>${esc(a.appliesTo)}</td><td class="num">${pct(a.rate)}%</td><td class="small">${esc(a.fonte)}</td><td class="small">desde ${esc(a.validFrom)}</td><td><button class="btn ghost sm" type="button" data-rmaliq="${i}">remover</button></td></tr>`).join("") || `<tr><td class="muted small">Nenhuma.</td></tr>`}</tbody></table>
      <div class="row" style="margin-top:8px"><input id="al-label" placeholder="Descrição (ex.: anexo informado pelo contador)"><input id="al-applies" placeholder="Aplica a (* = todas)" value="*"><input id="al-rate" placeholder="Alíquota efetiva %" inputmode="decimal"><input id="al-fonte" placeholder="Fonte: contador, data"><input id="al-from" type="date"></div>
      <button class="btn sec sm" type="button" id="addAliq" style="margin-top:8px">Adicionar alíquota</button>
      <div class="field" style="margin-top:12px"><label for="rev">Revisão do contador (anotações)</label><textarea id="rev">${esc(trib.revisaoContador || "")}</textarea></div>
      <button class="btn pri sm" type="submit">Salvar tributário</button></form>

    <form class="card" id="fv"><h3>Validação de CNAE e enquadramento</h3>
      <div class="alert warn small">Fontes contábeis indicam que o CNAE 7020-4/00 (consultoria em gestão empresarial) não consta entre as ocupações permitidas ao MEI. Valide cada oferta com seu contador antes de vender.</div>
      <div style="overflow-x:auto"><table><thead><tr><th>Oferta</th><th>Situação</th><th>CNAE</th><th>Data</th><th>Observação</th></tr></thead><tbody>
      ${(val?.ofertas || []).map((o, i) => `<tr><td class="small">${esc(o.name)}</td><td><select data-vs="${i}">${["pendente", "permitido", "nao_permitido"].map(s => `<option ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}</select></td>
        <td><input data-vc="${i}" value="${esc(o.cnae)}" style="min-width:110px"></td><td><input type="date" data-vd="${i}" value="${esc(o.data)}"></td><td><input data-vn="${i}" value="${esc(o.nota)}"></td></tr>`).join("")}
      </tbody></table></div><button class="btn pri sm" type="submit" style="margin-top:10px">Salvar validações</button></form>

    <form class="card" id="fg"><h3>Pagamentos</h3>
      <div class="field"><label for="prov">Provedor ativo</label><select id="prov"><option value="">Não definido</option>${[...new Set((pag.taxas || []).map(t => t.provider))].map(p => `<option ${pag.provedorAtivo === p ? "selected" : ""}>${esc(p)}</option>`).join("")}</select></div>
      <table><thead><tr><th>Provedor</th><th>Meio</th><th>% sobre a venda</th><th>Fixo (R$)</th><th>Fonte / conferido</th><th></th></tr></thead><tbody>
      ${(pag.taxas || []).map((t, i) => `<tr><td>${esc(t.provider)}</td><td>${esc(t.method)}</td><td><input data-tp="${i}" value="${pct(t.pct)}" style="max-width:90px"></td><td><input data-tf="${i}" value="${(t.fixedCents / 100).toFixed(2).replace(".", ",")}" style="max-width:90px"></td><td class="small">${t.fonte ? `<a href="${esc(t.fonte)}" target="_blank" rel="noopener">fonte</a>` : ""} ${esc(t.conferidoEm || "")}</td><td><button class="btn ghost sm" type="button" data-rmtx="${i}">remover</button></td></tr>`).join("")}
      </tbody></table>
      <div class="row" style="margin-top:8px"><input id="tx-prov" placeholder="Provedor"><select id="tx-met"><option>pix</option><option>boleto</option><option>cartao_vista</option><option>cartao_parcelado</option></select><input id="tx-pct" placeholder="% (ex.: 0,99)" inputmode="decimal"><input id="tx-fix" placeholder="Fixo R$" inputmode="decimal"><input id="tx-fonte" placeholder="Endereço da fonte"></div>
      <button class="btn sec sm" type="button" id="addTx" style="margin-top:8px">Adicionar taxa</button>
      <p class="small muted">A cobrança ainda é feita fora do sistema; a integração automática com o provedor depende da sua escolha e da conta aberta.</p>
      <button class="btn pri sm" type="submit">Salvar pagamentos</button></form>

    <form class="card" id="fc"><h3>Custos e trabalho</h3>
      <div class="row"><div class="field"><label for="pl">Pró-labore desejado (R$/mês)</label><input id="pl" inputmode="decimal" value="${cus.proLaboreCents != null ? (cus.proLaboreCents / 100).toFixed(2).replace(".", ",") : ""}" placeholder="não informado"></div>
      <div class="field"><label for="hs">Horas por semana</label><input id="hs" type="number" min="1" max="80" value="${cus.horasSemana}"></div>
      <div class="field"><label for="ff">Parte faturável (%)</label><input id="ff" type="number" min="1" max="100" value="${Math.round(cus.fracaoFaturavel * 100)}"></div>
      <div class="field"><label for="mt">Meta de faturamento bruto (R$/mês)</label><input id="mt" inputmode="decimal" value="${(cus.metaMensalCents / 100).toFixed(2).replace(".", ",")}"></div></div>
      <h3>Custos fixos mensais (além do DAS)</h3>
      <table><tbody>${(cus.fixos || []).map((f, i) => `<tr><td>${esc(f.nome)}</td><td>${esc(f.categoria)}</td><td class="num">${brl(f.cents)}</td><td><button class="btn ghost sm" type="button" data-rmfix="${i}">remover</button></td></tr>`).join("") || `<tr><td class="muted small">Nenhum.</td></tr>`}</tbody></table>
      <div class="row" style="margin-top:8px"><input id="fx-nome" placeholder="Nome (ex.: contador)"><select id="fx-cat"><option>ferramenta</option><option>contabilidade</option><option>hospedagem</option><option>telefonia</option><option>outro</option></select><input id="fx-val" placeholder="R$/mês" inputmode="decimal"></div>
      <button class="btn sec sm" type="button" id="addFix" style="margin-top:8px">Adicionar custo fixo</button><br><br>
      <button class="btn pri sm" type="submit">Salvar custos e trabalho</button></form>

    ${S.role === "owner" ? `<form class="card" id="fe"><h3>Equipe</h3><p class="small muted">E-mails Google, separados por vírgula. Administradores veem finanças e configurações; colaboradores operam leads, clientes e diagnósticos.</p>
      <div class="field"><label for="adm">Administradores</label><input id="adm"></div><div class="field"><label for="col">Colaboradores</label><input id="col"></div>
      <button class="btn pri sm" type="submit">Salvar equipe</button></form>` : ""}`;

    // preços
    $("#fp").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
      const produtos = structuredClone(cat.produtos); const hist = [];
      for (const k of prods) {
        const c = parseBRL(m.querySelector(`[data-price=${k}]`).value);
        if (!Number.isFinite(c) || c < 0) throw new Error(`Preço inválido em ${produtos[k].name}.`);
        if (c !== produtos[k].priceCents) hist.push({ produto: k, de: produtos[k].priceCents, para: c });
        Object.assign(produtos[k], { priceCents: c, starting: m.querySelector(`[data-start=${k}]`).checked, ativo: m.querySelector(`[data-ativo=${k}]`).checked });
      }
      await be.db.update("publico/catalogo", { produtos, atualizadoEm: stamp() });
      for (const h of hist) await be.db.add("precos_historico", { ...h, quem: S.user.email, em: stamp() });
      toast(hist.length ? "Preços atualizados e registrados no histórico." : "Configuração salva.");
    }); };

    // tributário
    const saveTrib = async patch => { await be.db.update("interno/tributario", patch); log("tributario", patch); };
    m.querySelectorAll("[data-rmaliq]").forEach(b => b.onclick = () => busy(b, async () => { const a = [...trib.aliquotas]; a.splice(+b.dataset.rmaliq, 1); await saveTrib({ aliquotas: a }); render(); }));
    $("#addAliq").onclick = e => busy(e.target, async () => {
      const rate = Number($("#al-rate").value.replace(",", ".")) / 100;
      if (!$("#al-label").value.trim() || !(rate >= 0 && rate < 1) || !$("#al-fonte").value.trim() || !$("#al-from").value) throw new Error("Preencha descrição, alíquota (0 a 100%), fonte contábil e data de início.");
      if ($("#reg").value === "mei") throw new Error("No MEI não se cadastra alíquota sobre a venda: o DAS é custo fixo mensal.");
      await saveTrib({ aliquotas: [...(trib.aliquotas || []), { label: $("#al-label").value.trim(), appliesTo: $("#al-applies").value.trim() || "*", rate, fonte: $("#al-fonte").value.trim(), validFrom: $("#al-from").value }] });
      render();
    });
    $("#ft").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
      const das = $("#das").value.trim() ? parseBRL($("#das").value) : null;
      if (das !== null && !(das >= 0)) throw new Error("Valor do DAS inválido.");
      await saveTrib({ regime: $("#reg").value, dasMensalCents: das, rateio: $("#rat").value, revisaoContador: $("#rev").value });
      toast("Configuração tributária salva."); render();
    }); };

    // validação CNAE
    $("#fv").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
      const ofertas = val.ofertas.map((o, i) => ({ ...o, status: m.querySelector(`[data-vs="${i}"]`).value, cnae: m.querySelector(`[data-vc="${i}"]`).value.trim(), data: m.querySelector(`[data-vd="${i}"]`).value, nota: m.querySelector(`[data-vn="${i}"]`).value.trim() }));
      const semData = ofertas.find(o => o.status !== "pendente" && !o.data);
      if (semData) throw new Error(`Informe a data da validação de "${semData.name}".`);
      await be.db.update("interno/validacao", { ofertas }); log("validacao_cnae", {}); toast("Validações salvas.");
    }); };

    // pagamentos
    const savePag = async patch => { await be.db.update("interno/pagamentos", patch); log("pagamentos", patch); };
    m.querySelectorAll("[data-rmtx]").forEach(b => b.onclick = () => busy(b, async () => { const t = [...pag.taxas]; t.splice(+b.dataset.rmtx, 1); await savePag({ taxas: t }); render(); }));
    $("#addTx").onclick = e => busy(e.target, async () => {
      const p = $("#tx-prov").value.trim().toLowerCase(), pc = Number(($("#tx-pct").value || "0").replace(",", ".")) / 100, fx = $("#tx-fix").value ? parseBRL($("#tx-fix").value) : 0;
      if (!p || !(pc >= 0 && pc < 1) || !(fx >= 0)) throw new Error("Informe provedor, percentual e valor fixo válidos.");
      await savePag({ taxas: [...pag.taxas, { provider: p, method: $("#tx-met").value, pct: pc, fixedCents: fx, fonte: $("#tx-fonte").value.trim(), conferidoEm: new Date().toISOString().slice(0, 10) }] });
      render();
    });
    $("#fg").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
      const taxas = pag.taxas.map((t, i) => ({ ...t, pct: Number(m.querySelector(`[data-tp="${i}"]`).value.replace(",", ".")) / 100, fixedCents: parseBRL(m.querySelector(`[data-tf="${i}"]`).value) }));
      if (taxas.some(t => !(t.pct >= 0 && t.pct < 1) || !(t.fixedCents >= 0))) throw new Error("Taxa inválida.");
      await savePag({ taxas, provedorAtivo: $("#prov").value }); toast("Pagamentos salvos.");
    }); };

    // custos
    const saveCus = async patch => { await be.db.update("interno/custos", patch); log("custos", patch); };
    m.querySelectorAll("[data-rmfix]").forEach(b => b.onclick = () => busy(b, async () => { const f = [...cus.fixos]; f.splice(+b.dataset.rmfix, 1); await saveCus({ fixos: f }); render(); }));
    $("#addFix").onclick = e => busy(e.target, async () => {
      const c = parseBRL($("#fx-val").value);
      if (!$("#fx-nome").value.trim() || !(c >= 0)) throw new Error("Informe nome e valor.");
      await saveCus({ fixos: [...(cus.fixos || []), { nome: $("#fx-nome").value.trim(), categoria: $("#fx-cat").value, cents: c, ativo: true }] }); render();
    });
    $("#fc").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
      const pl = $("#pl").value.trim() ? parseBRL($("#pl").value) : null, hs = Number($("#hs").value), ff = Number($("#ff").value) / 100, mt = parseBRL($("#mt").value);
      if ((pl !== null && !(pl >= 0)) || !(hs > 0 && hs <= 80) || !(ff > 0 && ff <= 1) || !(mt >= 0)) throw new Error("Valores inválidos.");
      await saveCus({ proLaboreCents: pl, horasSemana: hs, fracaoFaturavel: ff, metaMensalCents: mt }); toast("Custos e trabalho salvos.");
    }); };

    // equipe
    if (S.role === "owner") {
      const eq = await be.db.get("equipe/acesso") || { admins: [], colaboradores: [] };
      $("#adm").value = (eq.admins || []).join(", "); $("#col").value = (eq.colaboradores || []).join(", ");
      const list = s => s.split(",").map(x => x.trim().toLowerCase()).filter(Boolean);
      $("#fe").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => { await be.db.set("equipe/acesso", { admins: list($("#adm").value), colaboradores: list($("#col").value) }); log("equipe", {}); toast("Equipe atualizada."); }); };
    }
  },
};

// ------------------------------------------------------------- formulários auxiliares
function clientForm(c) {
  return `<form class="card" id="cf"><h3>${c.empresa ? "Editar cliente" : "Novo cliente"}</h3>
    <div class="row"><div class="field"><label for="cf-emp">Empresa</label><input id="cf-emp" value="${esc(c.empresa || "")}" required></div>
      <div class="field"><label for="cf-con">Responsável</label><input id="cf-con" value="${esc(c.contato || "")}" required></div></div>
    <div class="row"><div class="field"><label for="cf-mem">E-mails Google com acesso <span class="hint">separados por vírgula</span></label><input id="cf-mem" value="${esc((c.membrosEmails || []).join(", "))}"></div>
      <div class="field"><label for="cf-tel">Telefone / WhatsApp</label><input id="cf-tel" value="${esc(c.telefone || "")}"></div></div>
    <div class="row"><div class="field"><label for="cf-seg">Ramo</label><select id="cf-seg">${SEGMENTS.map(s => `<option value="${s.code}" ${c.segmento === s.code ? "selected" : ""}>${s.name}</option>`).join("")}<option value="outro" ${c.segmento === "outro" ? "selected" : ""}>Outro</option></select></div>
      <div class="field"><label for="cf-cid">Cidade</label><input id="cf-cid" value="${esc(c.cidade || "")}"></div>
      <div class="field"><label for="cf-doc">CPF/CNPJ <span class="hint">só se necessário</span></label><input id="cf-doc" value="${esc(c.documento || "")}"></div>
      <div class="field"><label for="cf-ori">Origem</label><input id="cf-ori" value="${esc(c.origem || "")}"></div></div>
    <div class="field"><label for="cf-obs">Observações internas <span class="hint">guardadas fora do cadastro; o cliente nunca vê</span></label><textarea id="cf-obs">${esc(c._obs || "")}</textarea></div>
    <button class="btn pri" type="submit">Salvar</button></form>`;
}
function bindClientForm(id) {
  $("#cf").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
    const d = { empresa: $("#cf-emp").value.trim(), contato: $("#cf-con").value.trim(), membrosEmails: $("#cf-mem").value.split(",").map(x => x.trim().toLowerCase()).filter(Boolean),
      telefone: $("#cf-tel").value.trim(), segmento: $("#cf-seg").value, cidade: $("#cf-cid").value.trim(), documento: $("#cf-doc").value.trim(), origem: $("#cf-ori").value.trim() };
    const obs = $("#cf-obs").value.trim();
    if (!d.empresa || !d.contato) throw new Error("Informe empresa e responsável.");
    const cid = id || await be.db.add("clientes", { ...d, criadoEm: stamp(), teste: false });
    if (id) await be.db.update(`clientes/${id}`, d);
    await be.db.set(`notas/cliente_${cid}`, { cliente: cid, texto: obs, quem: S.user.email, em: stamp() });
    log(id ? "cliente_editado" : "cliente_criado", { id: cid }); go("cliente", cid);
  }); };
}
async function releaseForm(c, d) {
  const cat = await be.db.get("publico/catalogo");
  const p = cat?.produtos?.[d.tipo];
  $("#form").innerHTML = `<form class="card" id="rf"><h3>Confirmar pagamento · ${esc(TIPOS[d.tipo])}</h3>
    <p class="small">Confirme somente depois de ver o pagamento creditado no seu provedor. O cliente passa a poder responder.</p>
    <div class="row"><div class="field"><label for="rf-v">Valor efetivamente cobrado (R$)</label><input id="rf-v" inputmode="decimal" value="${p ? (p.priceCents / 100).toFixed(2).replace(".", ",") : ""}"></div>
    <div class="field"><label for="rf-m">Forma de pagamento</label><select id="rf-m"><option value="pix">Pix</option><option value="cartao_vista">Cartão à vista</option><option value="cartao_parcelado">Cartão parcelado</option><option value="boleto">Boleto</option><option value="cortesia">Cortesia (sem cobrança)</option></select></div></div>
    <button class="btn pri" type="submit">Confirmar e liberar</button> <button class="btn ghost" type="button" id="rf-x">Cancelar</button></form>`;
  $("#rf-x").onclick = () => $("#form").innerHTML = "";
  $("#rf").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
    const v = $("#rf-m").value === "cortesia" ? 0 : parseBRL($("#rf-v").value);
    if (!(v >= 0)) throw new Error("Valor inválido.");
    await be.db.update(`clientes/${c.id}/diagnosticos/${d.id}`, { status: "liberado", precoCobradoCents: v, formaPagamento: $("#rf-m").value, liberadoEm: stamp(), liberadoPor: S.user.email });
    log("pagamento_confirmado", { cliente: c.id, diagnostico: d.id, valor: v });
    toast("Liberado. O cliente já pode responder."); go("cliente", c.id);
  }); };
}
function newDiagForm(c) {
  $("#form").innerHTML = `<form class="card" id="nf"><h3>Criar diagnóstico para ${esc(c.empresa)}</h3>
    <div class="row"><div class="field"><label for="nf-t">Tipo</label><select id="nf-t"><option value="essential">Essencial</option><option value="complete">Completo</option><option value="onsite">Presencial</option></select></div>
    <div class="field"><label for="nf-s">Ramo</label><select id="nf-s">${SEGMENTS.map(s => `<option value="${s.code}" ${c.segmento === s.code ? "selected" : ""}>${s.name}</option>`).join("")}</select></div></div>
    <div class="field"><label for="nf-e">Escopo combinado <span class="hint">obrigatório no presencial</span></label><textarea id="nf-e"></textarea></div>
    <button class="btn pri" type="submit">Criar (aguardando pagamento)</button></form>`;
  $("#nf").onsubmit = ev => { ev.preventDefault(); busy(ev.submitter, async () => {
    if ($("#nf-t").value === "onsite" && !$("#nf-e").value.trim()) throw new Error("Descreva o escopo do diagnóstico presencial.");
    await be.db.add(`clientes/${c.id}/diagnosticos`, { tipo: $("#nf-t").value, segmento: $("#nf-s").value, status: "solicitado", respostas: {}, escopo: $("#nf-e").value.trim(), criadoEm: stamp(), criadoPor: S.user.email });
    go("cliente", c.id);
  }); };
}
