# Guia de publicação da VOA (GitHub Pages + Firebase)

> Nada foi executado. Todos os serviços abaixo têm plano gratuito suficiente para começar;
> as etapas marcadas **[CUSTO]** só com sua autorização. Nunca envie senhas ou chaves por chat.

## 0. Antes de vender (bloqueante)

Valide com o contador, oferta por oferta, CNAE e enquadramento no MEI. Registre em
*Central › Configurações › Validação de CNAE*. O painel alerta enquanto houver pendência.

## 1. Repositório no GitHub (gratuito)

1. Em github.com, *New repository* → nome `voa`.
   - **Público** permite GitHub Pages no plano gratuito. O código não contém segredos (a proteção vem das regras do Firestore).
   - **Privado** exige GitHub Pro para usar o Pages **[CUSTO]**.
2. Envie todos os arquivos desta pasta (arrastar para *Add file › Upload files* funciona), exceto `node_modules`.
3. *Settings › Pages* → *Deploy from a branch* → `main` / `/ (root)`. O endereço será `https://<seu-usuário>.github.io/voa/`.

## 2. Projeto Firebase novo (gratuito, plano Spark)

Não reutilize o projeto do COTTA (`jay-loma`): a VOA precisa de dados e regras separados.
1. console.firebase.google.com → *Adicionar projeto* → nome `VOA`. Analytics: desativado (menos dados pessoais).
2. *Firestore Database* → *Criar banco* → modo produção → local **southamerica-east1 (São Paulo)**.
3. *Firestore › Regras* → cole o conteúdo de `firestore.rules` → *Publicar*. Confira o e-mail da proprietária na linha `isOwner()`.
4. *Authentication* → *Começar* → provedor **Google** → ativar.
5. *Authentication › Configurações › Domínios autorizados* → adicione `<seu-usuário>.github.io` (e o domínio próprio, se houver).
6. *Configurações do projeto › Seus apps* → ícone Web `</>` → registre o app → copie o objeto `firebaseConfig` para `firebase-config.js` e envie ao GitHub.
7. Abra `.../voa/admin.html`, entre com sua conta Google → *Configurações* → **Criar configuração inicial**.
8. Preencha DAS, pró-labore, custos fixos, provedor de pagamento e equipe.

## 3. Testes automáticos no GitHub

Já configurados em `.github/workflows/testes.yml`; rodam a cada envio (gratuito em repositório público).
Confira em *Actions* que o job “Testes” ficou verde — ele inclui os testes das regras de segurança no emulador.

## 4. Domínio próprio (opcional) [CUSTO]

1. Registro em registro.br.
2. No GitHub, *Settings › Pages › Custom domain*; no registro.br, crie os registros DNS indicados pelo GitHub.
3. Adicione o domínio em *Firebase › Authentication › Domínios autorizados*.

## 5. Pagamentos

Hoje a cobrança é feita fora do sistema (link ou Pix do provedor escolhido) e confirmada manualmente na Central.
Integração automática com webhook exige um servidor (Cloud Functions no plano pago Blaze **[CUSTO]**, ou outro
serviço). Decidir quando o volume justificar.

## 6. Checklist de abertura

- [ ] Contador validou as ofertas à venda
- [ ] `legal.html` completada e revisada
- [ ] Job “Testes” verde no GitHub
- [ ] Login testado com sua conta e com uma conta de cliente real
- [ ] Nenhum dado com `teste: true` no Firestore de produção
- [ ] Verificação em duas etapas ativa na sua conta Google

## Limites conhecidos desta base

- Firestore não aplica gatilhos no plano gratuito: o histórico de preços e de ações é gravado pelo app; regras impedem edição e exclusão desse histórico.
- PDF é gerado pela impressão do navegador (*Baixar PDF* → salvar como PDF), sem versão armazenada no servidor.
- E-mail e WhatsApp automáticos não estão integrados.
