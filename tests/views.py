"""Public UI checks. Controlled account events only. No transaction signing."""
import os, json
from playwright.sync_api import sync_playwright, expect

url="https://chuanqili77.github.io/floorprint/#2"
fixture="""([delegate,chair])=>{
window.calls=[]
function adapter(brand){
 const listeners=new Map()
 let accounts=[delegate],network='0xf22f'
 return {brand,on:(k,f)=>listeners.set(k,f),removeListener:k=>listeners.delete(k),
 emit(k,v){if(k==='accountsChanged')accounts=v;if(k==='chainChanged')network=v;listeners.get(k)?.(v)},
 async request({method}){
 calls.push(method)
 if(method==='eth_requestAccounts'&&window.decline)throw Error('declined')
 if(['eth_accounts','eth_requestAccounts'].includes(method))return accounts
 if(method==='eth_chainId')return network
 if(method==='wallet_switchEthereumChain'){this.emit('chainChanged','0xf22f');return}
 throw Error('No signing in UI checks')
 }}
}
window.one=adapter('MetaMask')
window.two=adapter('OKX Wallet')
window.offer=p=>dispatchEvent(new CustomEvent('eip6963:announceProvider',{detail:{info:{uuid:p.brand,name:p.brand},provider:p}}))
offer(one)
}"""
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.getenv("CHROME"),proxy={"server":os.environ["HTTPS_PROXY"]} if os.getenv("HTTPS_PROXY") else None)
    for width,height in [(1440,960),(390,844)]:
        page=browser.new_page(viewport={"width":width,"height":height},ignore_https_errors=bool(os.getenv("WORKSPACE_PROXY")))
        page.set_default_timeout(60000)
        page.on("pageerror",lambda err:print(str(err)[:160]))
        page.on("requestfailed",lambda r:print(r.url,r.failure))
        page.goto(url,timeout=100000)
        print(width,page.title(),flush=True)
        page.wait_for_selector("#copyFloor",timeout=90000)
        def shot(name):
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
            page.screenshot(path=f"evidence/{name}-{width}.jpg",quality=87,full_page=True)
        assert "reopen" in page.inner_text("blockquote")
        assert page.locator(".cluster[open] .entry").count()==2
        assert page.locator(".cluster[open] a").count()==2
        shot("public")
        page.click(".returns summary")
        assert "baseball" in page.inner_text(".returns")
        assert page.locator(".returns a").count()==1
        page.click(".returns summary")
        page.click("#copyFloor")
        with page.expect_download() as d:page.click("#download")
        assert "reopen" in d.value.path().read_text()
        page.click("#close")
        page.click("#wallet")
        assert "No wallet" in page.inner_text("#content")
        page.click("#close")
        chair,delegate,b,c=page.locator("aside code").all_text_contents()
        page.evaluate(fixture,[delegate,chair])
        assert page.evaluate("calls.length")==0
        page.evaluate("window.decline=true")
        page.click("#wallet")
        assert "declined" in page.inner_text("#content")
        assert page.evaluate("calls.filter(x=>x==='eth_requestAccounts').length")==1
        page.click("#close")
        page.evaluate("window.decline=false")
        page.click("#wallet")
        def connected(a,role):
            expect(page.locator("#wallet")).to_contain_text(a[:6]+"…"+a[-4:])
            assert not page.is_visible("dialog")
            expect(page.locator("#role")).to_have_text(role)
        connected(delegate,"Delegate A")
        page.evaluate("a=>one.emit('accountsChanged',[a])",chair)
        connected(chair,"Chair")
        page.evaluate("one.emit('chainChanged','0x1')")
        assert page.is_disabled("#convene")
        page.click("#switch")
        connected(chair,"Chair")
        page.click("#convene")
        page.fill("#topic","Library service hours")
        for k,a in zip("ABC",[delegate,b,c]):page.fill("#"+k,a)
        page.click("form button")
        text=page.inner_text("#content")
        assert all(x in text for x in [chair,delegate,b,c,"61999"])
        shot("review")
        page.click("#close")
        page.evaluate("one.emit('accountsChanged',[])")
        expect(page.locator("#wallet")).to_have_text("Connect Wallet")
        page.evaluate("()=>{offer(one);offer(two);offer(two);window.okxwallet=two;window.ethereum=two}")
        page.click("#wallet")
        assert page.locator("#content button").all_text_contents()==["MetaMask","OKX Wallet"]
        shot("picker")
        page.locator("#content button").last.click()
        connected(delegate,"Delegate A")
        page.evaluate("one.emit('chainChanged','0x1')")
        assert not page.is_disabled("#convene")
        page.click("#wallet")
        assert "OKX Wallet" in page.inner_text("#content")
        page.wait_for_function('document.querySelector("#balance")?.textContent.includes("GEN")')
        shot("account")
        page.click("#out")
        assert page.evaluate("localStorage.getItem('floorprint-wallet')") is None
        page.add_init_script("("+fixture+")("+json.dumps([delegate,chair])+");addEventListener('eip6963:requestProvider',()=>offer(two))")
        page.reload(timeout=90000)
        page.wait_for_timeout(900)
        expect(page.locator("#wallet")).to_have_text("Connect Wallet")
        assert page.evaluate("calls.length")==0
        print(width,"passed",flush=True)
        page.close()
