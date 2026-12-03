// Configuração pública do projeto Firebase da VOA.
// Enquanto apiKey estiver vazio, o app roda em MODO LOCAL DE TESTE (dados só neste navegador).
// Preencha com os dados de Firebase → Configurações do projeto → Seus apps → Web (ver docs/PUBLICACAO.md).
// Estes valores não são segredo: a proteção vem de firestore.rules.
export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
};
export const OWNER_EMAIL = "palomasaaa@gmail.com"; // mesmo e-mail definido em firestore.rules
export const FB = "https://www.gstatic.com/firebasejs/10.12.2/";
