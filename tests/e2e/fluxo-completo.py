import re, sys
from playwright.sync_api import sync_playwright, expect
B="http://localhost:8765/"
errors=[]
def watch(pg):
    pg.on("pageerror", lambda e: errors.append(f"pageerror {pg.url}: {e}"))
    pg.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type=="error" else None)
    pg.on("dialog", lambda d: d.accept())
def step(n): print("OK", n, flush=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome')
    ctx=b.new_context(viewport={'width':1280,'height':900})
    pg=ctx.new_page(); watch(pg)
    # 1. site
    pg.goto(B+"index.html"); expect(pg.locator(".local-banner")).to_be_visible()
    expect(pg.locator("#produtos")).to_contain_text("49,90"); expect(pg.locator("#produtos")).to_contain_text("a partir de")
    step("site mostra preços do banco e faixa de teste")
    pg.screenshot(path="tests/e2e/capturas/01-site.png", full_page=False)
    # 2. pré-diagnóstico
    pg.select_option("#pre-seg","alimentacao")
    for code,val in [("CTX-FUNC","1_5"),("EST-01","nao"),("FIN-01","mesma"),("FIN-02","nao"),("COM-01","fotos"),("ATD-01","pessoal"),("TEC-02","desatualizado")]:
        pg.locator(f"input[name='{code}'][value='{val}']").check()
    assert pg.locator("legend", has_text="ramo principal").count()==0, "pergunta de ramo repetida"
    pg.click("#pre-next"); expect(pg.locator("#pre-card")).to_contain_text("leitura preliminar")
    txt=pg.locator("#pre-card").inner_text(); assert "/ 4" not in txt and "nota" not in txt.lower()
    pg.screenshot(path="tests/e2e/capturas/02-pre.png", full_page=False)
    pg.click("#lead-form button[type=submit]"); expect(pg.locator("#l-err")).to_contain_text("autorizar")
    pg.fill("#l-nome","Visitante Teste"); pg.fill("#l-email","cliente@teste.local"); pg.check("#l-ok")
    pg.click("#lead-form button[type=submit]"); expect(pg.locator("#pre-card")).to_contain_text("Recebemos seu contato")
    step("pré-diagnóstico gera síntese preliminar e lead só com consentimento")
    # 3. central como cliente: barrado
    pg.goto(B+"admin.html"); pg.click("text=Cliente de teste (deve ser barrado)"); expect(pg.locator("body")).to_contain_text("Acesso restrito"); pg.click("#out")
    step("cliente barrado na Central")
    # 4. proprietária: config inicial
    pg.click("text=Proprietária (sua conta)"); pg.click("[data-v=config]")
    expect(pg.locator("#main")).to_contain_text("Preços dos diagnósticos")
    expect(pg.locator("#main")).to_contain_text("7020-4/00")
    pg.locator("[data-price=essential]").fill("54,90"); pg.click("#fp button[type=submit]"); expect(pg.locator(".alert.pos").last).to_contain_text("histórico")
    pg.locator("[data-price=essential]").fill("49,90"); pg.click("#fp button[type=submit]")
    pg.fill("#das","86,05"); pg.click("#ft button[type=submit]")
    pg.wait_for_timeout(300)
    pg.fill("#al-label","x"); pg.fill("#al-rate","6"); pg.fill("#al-fonte","teste"); pg.fill("#al-from","2027-01-01"); pg.click("#addAliq")
    expect(pg.locator(".alert.neg").last).to_contain_text("No MEI")
    pg.fill("#pl","3000,00"); pg.click("#fc button[type=submit]"); pg.wait_for_timeout(300)
    pg.select_option("#prov","asaas"); pg.click("#fg button[type=submit]"); pg.wait_for_timeout(300)
    pg.screenshot(path="tests/e2e/capturas/03-config.png", full_page=True)
    step("preços editáveis com histórico; MEI recusa alíquota; DAS, pró-labore e provedor configurados")
    # 5. lead convertido
    pg.click("[data-v=leads]"); expect(pg.locator("#main")).to_contain_text("Visitante Teste")
    step("lead aparece na Central")
    # 6. cliente solicita essencial
    pg2=ctx.new_page(); watch(pg2)
    pg2.goto(B+"cliente.html?solicitar=essential")
    pg.click("#sair")  # mesma sessão local: sair da proprietária
    pg2.reload(); pg2.click("text=Cliente de teste (Empresa Teste A)")
    expect(pg2.locator("#main")).to_contain_text("Solicitar diagnóstico")
    pg2.locator("input[name=tipo][value=essential]").check(); pg2.click("#f button[type=submit]")
    expect(pg2.locator("#main")).to_contain_text("Aguardando pagamento")
    step("cliente solicita diagnóstico (aguardando pagamento)")
    pg2.click("#sair")
    # 7. proprietária confirma pagamento
    pg.goto(B+"admin.html"); pg.click("text=Proprietária (sua conta)"); pg.click("[data-v=clientes]"); pg.click("text=Empresa Teste A (fictícia)")
    pg.click("[data-lib]"); pg.click("#rf button[type=submit]"); expect(pg.locator("#main")).to_contain_text("Liberado")
    step("pagamento confirmado manualmente e questionário liberado")
    pg.click("#sair")
    # 8. cliente responde e envia
    pg2.goto(B+"cliente.html"); pg2.click("text=Cliente de teste (Empresa Teste A)"); pg2.click("[data-q]")
    ans={"CTX-FUNC":"0","EST-01":"cabeca","EST-02":"cliente","ADM-01":"memoria","ADM-02":"minutos_papel","FIN-01":"misturo","FIN-02":"registro","FIN-03":"concorrencia","OPE-01":"verbal","COM-EST-01":"planilha","COM-TROCA":"verbal","COM-01":"fotos","COM-02":"total","ATD-01":"pessoal","ATD-02":"resolvo","TEC-01":"papel","TEC-02":"parcial","DAD-02":"celular","SEG-01":"parte","SEG-02":"nao","INO-01":"mudou"}
    for c,v in ans.items():
        loc=pg2.locator(f"input[name='{c}'][value='{v}']")
        if loc.count(): loc.check()
    pg2.locator("input[name='DAD-01'][value='faturamento']").check()
    assert pg2.locator("input[name='PES-01']").count()==0, "pergunta de equipe apareceu para quem trabalha sozinho"
    pg2.click("#salvar"); pg2.wait_for_timeout(300)
    pg2.screenshot(path="tests/e2e/capturas/04-questionario.png", full_page=False)
    pg2.click("#enviar"); expect(pg2.locator("#main")).to_contain_text("Enviado para análise")
    step("cliente responde (condicionais ok) e envia")
    pg2.click("#sair")
    # 9. tempo + análise + publicação
    pg.goto(B+"admin.html"); pg.click("text=Proprietária (sua conta)"); pg.click("[data-v=diagnosticos]"); pg.click("[data-an]")
    expect(pg.locator("#preview")).to_contain_text("Recomendações priorizadas")
    pg.fill("#nota","Observação interna de teste"); pg.click("#addNota"); pg.wait_for_timeout(300)
    pg.click("#tempoLink"); pg.fill("#min","45"); pg.click("#f button[type=submit]"); pg.wait_for_timeout(300)
    expect(pg.locator("#main")).to_contain_text("45 min")
    pg.click("[data-v=diagnosticos]"); pg.click("[data-an]"); pg.click("#salvar"); pg.wait_for_timeout(300)
    pg.click("#sair")
    pg2.goto(B+"cliente.html"); pg2.click("text=Cliente de teste (Empresa Teste A)")
    expect(pg2.locator("#main")).to_contain_text("Em revisão"); assert pg2.locator("[data-r]").count()==0
    step("resultado em revisão fica invisível ao cliente")
    pg2.click("#sair")
    pg.goto(B+"admin.html"); pg.click("text=Proprietária (sua conta)"); pg.click("[data-v=diagnosticos]"); pg.click("[data-an]"); pg.click("#publicar")
    expect(pg.locator("#main")).to_contain_text("Publicado")
    pg.click("[data-v=rentabilidade]"); expect(pg.locator("#main")).to_contain_text("45 min")
    pg.screenshot(path="tests/e2e/capturas/05-rentabilidade.png", full_page=True)
    rent=pg.locator("#main").inner_text()
    step("publicado; rentabilidade usa tempo real")
    pg.click("[data-v=painel]"); pg.screenshot(path="tests/e2e/capturas/06-painel.png", full_page=True); painel=pg.locator("#main").inner_text()
    pg.click("#sair")
    # 10. cliente vê resultado
    pg2.goto(B+"cliente.html"); pg2.click("text=Cliente de teste (Empresa Teste A)"); pg2.click("[data-r]")
    expect(pg2.locator("#main")).to_contain_text("Resultado por área"); expect(pg2.locator("#main")).to_contain_text("Com base na sua resposta")
    body=pg2.locator("#main").inner_text()
    assert "Observação interna" not in body and "45 min" not in body
    pg2.screenshot(path="tests/e2e/capturas/07-resultado.png", full_page=True)
    step("cliente vê resultado publicado, sem notas internas nem tempo")
    # 11. simulador
    pg2.click("[data-v=simulador]"); pg2.locator("input[value=AUTO]").check()
    expect(pg2.locator("#res")).to_contain_text("Incluído porque")
    pg2.click("#pedir"); pg2.wait_for_timeout(300)
    step("simulador inclui dependências e envia pedido de proposta")
    pg2.click("#sair"); pg2.click("text=Pessoa sem empresa cadastrada"); expect(pg2.locator("body")).to_contain_text("Cadastro não encontrado")
    step("pessoa sem empresa não vê dados")
    # mobile
    m=b.new_context(viewport={'width':390,'height':844}).new_page(); watch(m)
    m.goto(B+"index.html"); m.screenshot(path="tests/e2e/capturas/08-mobile.png")
    w=m.evaluate("document.documentElement.scrollWidth"); assert w<=392, f"rolagem horizontal no celular: {w}"
    step("site sem rolagem horizontal no celular")
    b.close()
print("\nRENTAB:\n", rent[:1500]); print("\nPAINEL:\n", painel[:800])
print("\nERROS:", errors if errors else "nenhum")
