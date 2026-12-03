# VOA · Consultoria Inteligente

Plataforma da Consultoria Inteligente: site público com pré-diagnóstico gratuito, Área do cliente
e Central Administrativa. Construída sobre a mesma base do COTTA (GitHub Pages + Firebase, plano
gratuito), em repositório e projeto Firebase **separados** — o COTTA continua intacto.

| Parte | Arquivo |
| --- | --- |
| Site, metodologia, preços, pré-diagnóstico, contato | `index.html`, `assets/site.js` |
| Área do cliente: solicitar, responder, ver resultado/PDF, simulador | `cliente.html`, `assets/cliente.js` |
| Central: painel, leads, clientes, diagnósticos, tempo, rentabilidade, configurações | `admin.html`, `assets/admin.js` |
| Privacidade e termos (rascunho p/ revisão jurídica) | `legal.html` |
| Motores testados (diagnóstico, recomendações, preço, tributo, rentabilidade) | `core/` → empacotado em `assets/voa-core.js` |
| Login e banco (Firebase) ou modo local de teste | `assets/runtime.js`, `firebase-config.js` |
| Segurança do banco | `firestore.rules` |
| Testes | `tests/engine` (motores), `tests/rules` (regras, emulador), `tests/e2e` (navegador) |

## Experimentar agora, sem Firebase

Com `firebase-config.js` vazio, o app roda em **modo local de teste**: os dados ficam só no navegador
e uma faixa amarela avisa. Para abrir: `python3 -m http.server 8765` nesta pasta e acesse
`http://localhost:8765`. Perfis fictícios: proprietária, colaborador, cliente de teste.

## Comandos

```bash
npm install
npm run build        # gera assets/voa-core.js a partir de core/
npm run check        # tipos + 68 testes dos motores
npm run test:rules   # regras do Firestore no emulador oficial (requer Java 11+)
python3 tests/e2e/fluxo-completo.py   # fluxo completo no navegador (servidor local na porta 8765)
```

O GitHub Actions (`.github/workflows/testes.yml`) roda tipos, motores e regras a cada envio.

## Fluxo de um diagnóstico

1. Cliente solicita (status *aguardando pagamento*). 2. Consultoria cobra fora do sistema e confirma
o pagamento na Central (registra valor e forma) → *liberado*. 3. Cliente responde e envia.
4. Consultoria analisa (cálculo determinístico), registra observações internas, respostas verificadas
e tempo gasto; salva *em revisão* (invisível ao cliente). 5. Publica → cliente vê painel e baixa PDF.

## Publicação

Ver `docs/PUBLICACAO.md`. Nada foi publicado, contratado ou configurado com credenciais reais.
