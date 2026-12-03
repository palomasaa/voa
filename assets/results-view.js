// VOA · painel de resultados do diagnóstico (usado na Área do cliente e na Central).
// Mostra apenas o que o motor calculou: nada de percentuais arbitrários nem índice geral não validado.
import { esc } from "./ui.js";

const EFFORT = { 1: "baixo", 2: "médio", 3: "alto" };
const LEVELS = ["Inexistente", "Inicial", "Em desenvolvimento", "Estruturado", "Integrado e monitorado"];

export function renderResult(analysis, meta = {}) {
  const { result: r, recommendations: recs } = analysis;
  const c = r.completeness;
  const allInd = r.dimensions.flatMap(d => d.indicators.filter(i => i.score !== null).map(i => ({ ...i, dim: d.name })));
  const strong = allInd.filter(i => i.level >= 3).sort((a, b) => b.score - a.score);
  const weak = allInd.filter(i => i.level <= 1).sort((a, b) => a.score - b.score);

  const bar = d => {
    if (d.status !== "ok") {
      const why = d.status === "not_assessed" ? "Não avaliada (perguntas não se aplicam)" : `Dados insuficientes (${Math.round(d.coverage * 100)}% dos indicadores respondidos)`;
      return `<div class="bar"><strong>${esc(d.name)}</strong><span class="muted small">${why}</span><span></span></div>`;
    }
    return `<div class="bar"><strong>${esc(d.name)}</strong><div class="track" role="img" aria-label="${esc(d.name)}: ${d.score} de 4"><div class="fill" style="width:${(d.score / 4) * 100}%"></div></div>
      <span class="num"><b>${d.score.toFixed(1).replace(".", ",")}</b><span class="muted small"> / 4</span></span></div>
      <div class="small muted" style="margin:-4px 0 8px">Nível: ${LEVELS[d.level]}</div>`;
  };

  const indList = list => list.length ? `<ul>${list.slice(0, 5).map(i =>
    `<li><strong>${esc(i.name)}</strong> <span class="muted">(${esc(i.dim)})</span><br><span class="small">${esc(i.levelDescriptor)}</span></li>`).join("")}</ul>`
    : `<p class="muted small">Nenhum indicador nesta faixa com os dados disponíveis.</p>`;

  const byRule = new Map(recs.map(x => [x.ruleId, x.problem]));
  const deps = x => x.dependencies.map(id => byRule.get(id)).filter(Boolean);
  const recCard = (x, n) => `<div class="card">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><span class="pill acc">Prioridade ${n}</span><span class="pill">Esforço ${EFFORT[x.effort]}</span><span class="pill">${esc(x.specialty)}</span></div>
    <h3 style="margin-top:10px">${esc(x.problem)}</h3>
    <p class="small"><strong>Por que apontamos isso:</strong> ${esc(x.justification)}</p>
    <p class="small"><strong>Com base na sua resposta:</strong> ${x.evidence.map(e => `“${esc(e.questionText)}” → <em>${esc(e.answer)}</em>${e.source === "verified" ? " (verificado presencialmente)" : ""}`).join("; ")}</p>
    <p class="small"><strong>O que fazer:</strong> ${esc(x.solution)}</p>
    <p class="small muted">Benefício esperado: ${esc(x.expectedBenefit)} · Custo indicativo: ${esc(x.costRange)}${deps(x).length ? " · Resolver antes: " + deps(x).map(esc).join("; ") : ""}</p>
  </div>`;

  return `
  <div class="card">
    <h3>Sobre esta avaliação</h3>
    <div class="grid">
      <div><div class="kpi">${c.answered} / ${c.applicableQuestions}</div><div class="kpi-l">perguntas respondidas (${Math.round(c.answeredPct * 100)}%)</div></div>
      <div><div class="kpi">${r.dimensions.filter(d => d.status === "ok").length} / ${r.dimensions.length}</div><div class="kpi-l">áreas com resultado</div></div>
      <div><div class="kpi">${Math.round(c.verifiedPct * 100)}%</div><div class="kpi-l">das respostas verificadas presencialmente</div></div>
    </div>
    <p class="small muted" style="margin-top:12px">Escala de 0 a 4 por área: 0 inexistente · 1 inicial · 2 em desenvolvimento · 3 estruturado · 4 integrado e monitorado.
    Cada área é a média ponderada dos seus indicadores; perguntas sem resposta não contam como zero. ${esc(r.overall.reason)}</p>
  </div>

  <div class="card"><h3>Resultado por área</h3>${r.dimensions.map(bar).join("")}</div>

  <div class="grid" style="margin-top:14px">
    <div class="card"><h3>Pontos fortes</h3>${indList(strong)}</div>
    <div class="card"><h3>Fragilidades identificadas</h3>${indList(weak)}</div>
  </div>

  <h2 style="margin-top:28px">Recomendações priorizadas</h2>
  ${recs.length ? recs.map((x, i) => recCard(x, i + 1)).join("") : `<div class="card"><p class="muted">Nenhuma recomendação disparada pelas respostas fornecidas.</p></div>`}

  <div class="card" style="margin-top:14px">
    <h3>Limitações desta avaliação</h3>
    <ul class="small">${r.limitations.map(l => `<li>${esc(l)}</li>`).join("")}</ul>
    <h3>Próximos passos</h3>
    <ol class="small">
      <li>Comece pelas recomendações de prioridade 1 e 2, que têm maior impacto para o esforço.</li>
      <li>Se quiser ajuda para implementar, use o simulador de serviços para pedir uma proposta.</li>
      <li>Refaça a avaliação depois das mudanças para comparar.</li>
    </ol>
    <p class="small muted">Metodologia ${esc(r.methodologyVersion)} (${r.methodologyStatus === "pilot" ? "versão piloto" : "validada"}) · motor ${esc(r.engineVersion)}${meta.publishedAt ? " · publicado em " + new Date(meta.publishedAt).toLocaleDateString("pt-BR") : ""}.
    Este diagnóstico não promete aumento de vendas ou faturamento.</p>
  </div>`;
}
