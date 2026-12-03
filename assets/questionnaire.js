// VOA · formulário de questionário com perguntas condicionais.
// Recalcula as perguntas visíveis a cada resposta (ex.: quem trabalha sozinho não vê perguntas de equipe).
import { esc } from "./ui.js";
import { questionsFor } from "./voa-core.js";

/**
 * Monta o questionário dentro de `el`.
 * state = { type, segment, answers: {codigo: valor}, naoAplica: [codigos] }
 * onChange(state) é chamado a cada alteração.
 */
export function mountQuestionnaire(el, state, onChange = () => {}) {
  const render = () => {
    state.answers["CTX-SEG"] = state.segment; // o ramo já foi escolhido antes do questionário
    const qs = questionsFor(state.type, state.segment, state.answers).filter(q => q.code !== "CTX-SEG");
    const visible = new Set(qs.map(q => q.code));
    // respostas de perguntas que ficaram ocultas são descartadas (não contam como ausentes nem pontuam)
    for (const k of Object.keys(state.answers)) if (!visible.has(k) && k !== "CTX-SEG" && !questionsFor(state.type, state.segment, state.answers).some(q => q.code === k)) delete state.answers[k];
    state.naoAplica = state.naoAplica.filter(k => visible.has(k));
    const answered = qs.filter(q => state.naoAplica.includes(q.code) || (state.answers[q.code] !== undefined && (!Array.isArray(state.answers[q.code]) || state.answers[q.code].length))).length;

    el.innerHTML = `
      <div class="progress" aria-hidden="true"><i style="width:${qs.length ? (answered / qs.length) * 100 : 0}%"></i></div>
      <p class="small muted" style="margin:8px 0 0">${answered} de ${qs.length} perguntas respondidas. Responda o que souber: o que ficar em branco é tratado como informação ausente, não como nota baixa.</p>
      ${qs.map((q, i) => {
        const multi = q.type === "multi";
        const cur = state.answers[q.code];
        const na = state.naoAplica.includes(q.code);
        return `<div class="q"><fieldset ${na ? "disabled" : ""}><legend>${i + 1}. ${esc(q.text)}</legend>
          ${(q.options || []).map(o => {
            const checked = multi ? Array.isArray(cur) && cur.includes(o.value) : cur === o.value;
            return `<label class="opt"><input type="${multi ? "checkbox" : "radio"}" name="${q.code}" value="${esc(o.value)}" ${checked ? "checked" : ""}> <span>${esc(o.label)}</span></label>`;
          }).join("")}
        </fieldset>
        ${q.allowNotApplicable ? `<label class="check small" style="margin-top:6px"><input type="checkbox" data-na="${q.code}" ${na ? "checked" : ""}> Não se aplica ao meu negócio</label>` : ""}
        </div>`;
      }).join("")}`;

    el.querySelectorAll("input[name]").forEach(inp => inp.addEventListener("change", () => {
      const code = inp.name;
      if (inp.type === "checkbox") {
        state.answers[code] = [...el.querySelectorAll(`input[name="${code}"]:checked`)].map(x => x.value);
      } else state.answers[code] = inp.value;
      onChange(state); render();
    }));
    el.querySelectorAll("input[data-na]").forEach(inp => inp.addEventListener("change", () => {
      const code = inp.dataset.na;
      state.naoAplica = inp.checked ? [...state.naoAplica, code] : state.naoAplica.filter(x => x !== code);
      if (inp.checked) delete state.answers[code];
      onChange(state); render();
    }));
    state.progress = { answered, total: qs.length };
  };
  render();
  return { rerender: render };
}
