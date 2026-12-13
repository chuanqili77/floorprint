import os, json, threading, http.server, functools
from playwright.sync_api import sync_playwright
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=".browser")
server = http.server.ThreadingHTTPServer(("127.0.0.1",0),handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.getenv("CHROME"), proxy={"server":os.environ["HTTPS_PROXY"],"bypass":"127.0.0.1,localhost"} if os.getenv("HTTPS_PROXY") else None)
    page = browser.new_page(viewport={"width":1440,"height":960},ignore_https_errors=bool(os.getenv("WORKSPACE_PROXY")))
    page.on("pageerror",lambda e:print(str(e)[:160]))
    page.on("requestfailed",lambda r:print(r.url[:80],r.failure))
    page.set_default_timeout(120000)
    page.goto("http://127.0.0.1:%d/" % server.server_port)
    page.evaluate("""()=>{window.records=[];addEventListener('verified',e=>records.push(e.detail))}""")
    def commit(size,stage):
        page.click("#confirm")
        for _ in range(150):
            page.wait_for_timeout(4000)
            txt=page.inner_text("#feedback")
            print(txt,flush=True)
            if "Final record verified" in txt:break
            if page.locator("#feedback button").count():page.click("#feedback button")
            if "Execution failed" in txt or "Could not submit" in txt:raise RuntimeError(txt)
        log=page.evaluate("records")
        s=log[-1]["latestFinal"]
        with open("evidence/browser-%s.json"%s["number"],"w") as out:json.dump(log,out,indent=2)
        assert len(s["ballots"])==size
        assert log[-1]["status"]=="FINALIZED" and log[-1]["execution"]=="SUCCESS"
        page.screenshot(path="evidence/signing-"+stage+".jpg",full_page=True,quality=84)
        return s
    people=page.locator("#local button[data-account]")
    people.first.wait_for()
    people.first.click()
    page.click("#convene")
    page.fill("#topic","The riverside park renovation")
    for i,k in enumerate("ABC"):
        page.fill("#"+k,people.nth(i+1).get_attribute("data-account"))
    page.click("form button")
    commit(0,"convened")
    assert page.is_disabled("#ask")
    def ask(i,q,n,stage):
        people.nth(i).click()
        page.click("#ask")
        page.fill("#question",q)
        page.click("form button")
        return commit(n,stage)
    returned=ask(1,"How many players are on a baseball team?",0,"returned")
    assert returned["returned"]
    ask(1,"How much will the park renovation cost in total?",1,"first")
    ask(2,"When will the riverside park reopen to the public?",2,"split")
    closed=ask(3,"What is the date when visitors can enter the riverside park again after renovations?",3,"allocated")
    assert closed["floor"]==2 and [g["support"] for g in closed["groups"]]==[1,2]
    page.click("#copyFloor")
    with page.expect_download() as d:page.click("#download")
    assert closed["groups"][1]["question"] in d.value.path().read_text()
    page.click("#close")
    page.click("#local button:nth-child(5)")
    prev=people.first.get_attribute("data-account")
    page.click("#local button:nth-child(6)")
    assert page.inner_text("#wallet")=="Connect Wallet"
    assert people.first.get_attribute("data-account")!=prev
    print("Passed",d.value.suggested_filename)
