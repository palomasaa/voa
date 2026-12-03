// VOA · site público e pré-diagnóstico gratuito
import { connect, stamp } from "./runtime.js";
import { $, esc, busy, toast } from "./ui.js";
import { methodology, freeSynthesis, buildLead, priceLabel, CONSENT_TEXT } from "./voa-core.js";
import { mountQuestionnaire } from "./questionnaire.js";

const be = await connect();

// Metodologia: dimensões vindas do próprio motor
$("#dims").innerHTML = methodology.dimensions.map(d => {
  const inds = methodology.indicators.filter(i => i.dimension === d.code);
  return `<div class="card"><h3>${esc(d.name)}</h3><p class="small muted">${inds.map(i => esc(i.measures)).join(" ")}</p></div>`;
}).join("");

// Preços vigentes: lidos do banco (editáveis na Central), nunca fixos no código
try {
  const cat = await be.db.get("publico/catalogo");
  const order = ["free", "essential", "complete", "onsite"];
  const prods = cat && cat.produtos ? order.map(k => [k, cat.produtos[k]]).filter(([, p]) => p && p.ativo !== false) : [];
  $("#produtos").innerHTML = prods.length ? prods.map(([k, p]) => `<div class="card">
      <h3>${esc(p.name)}</h3><div class="price">${esc(priceLabel(p))}</div><p class="small">${esc(p.promise)}</p>
      <a class="btn ${k === "free" ? "pri" : "sec"} sm" href="${k === "free" ? "#pre" : "cliente.html?solicitar=" + k}">${k === "free" ? "Começar agora" : "Solicitar"}</a></div>`).join("")
    : `<p class="muted">Valores em atualização. Faça o pré-diagnóstico gratuito ou fale conosco.</p>`;
} catch (e) { $("#produtos").innerHTML = `<p class="muted">Não foi possível carregar os valores agora.</p>`; }

// ---------------- pré-diagnóstico
const state = { type: "free", segment: "", answers: {}, naoAplica: [] };
$("#pre-seg").addEventListener("change", e => {
  state.segment = e.target.value; state.answers = {}; state.naoAplica = [];
  if (!state.segment) { $("#pre-q").innerHTML = ""; $("#pre-actions").hidden = true; return; }
  mountQuestionnaire($("#pre-q"), state);
  $("#pre-actions").hidden = false;
});

$("#pre-next").addEventListener("click", () => {
  if ((state.progress?.answered ?? 0) < 4) { toast("Responda pelo menos 4 perguntas para uma leitura útil.", "warn"); return; }
  const s = freeSynthesis(state.segment, state.answers);
  $("#pre-card").innerHTML = `
    <h3>Sua leitura preliminar</h3>
    ${s.noAttentionPoints ? `<p>Nas respostas dadas não apareceu nenhum ponto de atenção evidente. Isso não significa que está tudo bem: o pré-diagnóstico cobre poucas áreas.</p>`
      : `<p>Com base em ${s.answered} respostas, estes são os pontos que merecem um olhar mais cuidadoso:</p>
         <ol>${s.attentionPoints.map(p => `<li><strong>${esc(p.area)}:</strong> ${esc(p.problem)} <span class="small muted">(você respondeu ${esc(p.because)})</span></li>`).join("")}</ol>`}
    <div class="alert info small">${esc(s.caveat)}</div>
    <h3 style="margin-top:20px">Quer receber o próximo passo?</h3>
    <form id="lead-form" novalidate>
      <div class="row">
        <div class="field"><label for="l-nome">Nome</label><input id="l-nome" autocomplete="name"></div>
        <div class="field"><label for="l-emp">Empresa</label><input id="l-emp" autocomplete="organization"></div>
      </div>
      <div class="row">
        <div class="field"><label for="l-email">E-mail</label><input id="l-email" type="email" autocomplete="email"></div>
        <div class="field"><label for="l-wpp">WhatsApp com DDD</label><input id="l-wpp" type="tel" autocomplete="tel"></div>
      </div>
      <div class="field"><label for="l-int">Próximo passo</label><select id="l-int">
        <option value="essential">Diagnóstico online essencial</option><option value="complete">Diagnóstico online completo</option>
        <option value="onsite">Diagnóstico presencial</option><option value="contato">Só quero conversar</option></select></div>
      <label class="check field"><input type="checkbox" id="l-ok"> <span class="small">${esc(CONSENT_TEXT)} <a href="legal.html#privacidade" target="_blank">Política de privacidade</a>.</span></label>
      <div id="l-err" role="alert"></div>
      <button class="btn pri" type="submit">Enviar e falar com a consultoria</button>
    </form>`;
  $("#lead-form").addEventListener("submit", async ev => {
    ev.preventDefault();
    const r = buildLead({ nome: $("#l-nome").value, empresa: $("#l-emp").value, email: $("#l-email").value, whatsapp: $("#l-wpp").value,
      segmento: state.segment, interesse: $("#l-int").value, consentimento: $("#l-ok").checked, respostas: state.answers }, stamp());
    if (!r.ok) { $("#l-err").innerHTML = `<div class="alert neg">${r.errors.map(esc).join("<br>")}</div>`; return; }
    await busy(ev.submitter, async () => {
      await be.db.add("leads", r.doc);
      $("#lead-form").outerHTML = `<div class="alert pos">Recebemos seu contato. A consultoria vai entrar em contato pelo canal informado.</div>`;
    });
  });
  $("#pre").scrollIntoView({ behavior: "smooth" });
});

// ---------------- contato
$("#c-consent").innerHTML = `${esc(CONSENT_TEXT)} <a href="legal.html#privacidade" target="_blank">Política de privacidade</a>.`;
$("#contato-form").addEventListener("submit", async ev => {
  ev.preventDefault();
  const r = buildLead({ nome: $("#c-nome").value, empresa: $("#c-emp").value, email: $("#c-email").value, whatsapp: $("#c-wpp").value,
    segmento: $("#c-seg").value, interesse: "contato", consentimento: $("#c-ok").checked, respostas: {}, origem: "contato", mensagem: $("#c-msg").value }, stamp());
  if (!r.ok) { $("#c-err").innerHTML = `<div class="alert neg">${r.errors.map(esc).join("<br>")}</div>`; return; }
  await busy(ev.submitter, async () => {
    await be.db.add("leads", r.doc);
    $("#contato-form").innerHTML = `<div class="alert pos">Mensagem enviada. A consultoria vai entrar em contato pelo canal informado.</div>`;
  });
});
