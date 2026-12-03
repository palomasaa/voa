// VOA · utilitários de interface (sem dependências).
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const brl = c => (c / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
export const fmtDate = iso => iso ? new Date(iso).toLocaleDateString("pt-BR") : "—";
export const parseBRL = s => { const n = Number(String(s).replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".")); return Number.isFinite(n) ? Math.round(n * 100) : NaN; };

export function toast(msg, kind = "pos") {
  const t = document.createElement("div");
  t.className = `alert ${kind}`;
  t.setAttribute("role", "status");
  t.style.cssText = "position:fixed;right:16px;bottom:16px;z-index:50;max-width:360px;box-shadow:var(--shadow)";
  t.textContent = msg;
  document.body.append(t);
  setTimeout(() => t.remove(), 4200);
}

/** Executa uma ação de botão com estado de carregamento e mensagem de erro compreensível. */
export async function busy(btn, fn) {
  const label = btn.textContent;
  btn.disabled = true; btn.textContent = "Aguarde…";
  try { return await fn(); }
  catch (e) { console.error(e); toast(e.message || "Não foi possível concluir a ação.", "neg"); }
  finally { btn.disabled = false; btn.textContent = label; }
}

export const STATUS = {
  solicitado: ["Aguardando pagamento", "warn"], liberado: ["Liberado para responder", "acc"], em_andamento: ["Em andamento", "acc"],
  enviado: ["Enviado para análise", "warn"], em_revisao: ["Em revisão", "warn"], publicado: ["Resultado disponível", "pos"], cancelado: ["Cancelado", "neg"],
};
export const statusPill = s => { const [t, k] = STATUS[s] || [s, ""]; return `<span class="pill ${k}">${esc(t)}</span>`; };
export const TIPOS = { free: "Pré-diagnóstico", essential: "Essencial", complete: "Completo", onsite: "Presencial" };
