// VOA · tela de login (Google no Firebase; escolha de identidade de teste no modo local)
import { LOCAL, OWNER_EMAIL } from "./runtime.js";
import { esc, busy } from "./ui.js";

export function loginScreen(root, be, { title, subtitle, localIdentities }) {
  root.innerHTML = `<div class="login"><div class="card">
    <div class="brand" style="justify-content:center;margin-bottom:10px"><img class="mark" src="icons/voa.svg" alt="" aria-hidden="true"></div>
    <h2>${esc(title)}</h2><p class="muted small">${esc(subtitle)}</p>
    ${LOCAL ? `<p class="small" style="text-align:left"><strong>Modo local de teste:</strong> escolha com qual perfil fictício entrar.</p>
      ${localIdentities.map(([email, label]) => `<button class="btn sec" style="width:100%;margin-top:8px" data-email="${esc(email)}">${esc(label)}</button>`).join("")}`
      : `<button class="btn pri" id="g" style="width:100%">Entrar com Google</button>
         <p class="small muted" style="margin-top:12px">Use o e-mail cadastrado pela consultoria. Problemas para entrar? Fale com a consultoria pelo site.</p>`}
    <p class="small" style="margin-top:16px"><a href="index.html">Voltar ao site</a></p>
  </div></div>`;
  if (LOCAL) root.querySelectorAll("[data-email]").forEach(b => b.onclick = () => be.auth.signIn(b.dataset.email));
  else root.querySelector("#g").onclick = e => busy(e.target, () => be.auth.signIn());
}

export const LOCAL_OWNER = [OWNER_EMAIL, "Proprietária (sua conta)"];
