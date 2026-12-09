import time
from playwright.sync_api import sync_playwright
OUT="/workspace/downloads"
Q="자비스원과 같은 의미를 가진 이름으로 변경하고 싶어 이름을 만들어"
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); ctx=b.new_context(viewport={"width":390,"height":844}, device_scale_factor=2, locale="ko-KR"); page=ctx.new_page()
    page.on("pageerror", lambda e: errs.append("PAGEERROR "+str(e)))
    page.on("console", lambda m: errs.append("CONSOLE "+m.text) if m.type=="error" else None)
    page.route("https://api.github.com/**", lambda r,q: r.fulfill(status=200, content_type="application/json", body='{"items":[]}'))
    page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', JSON.stringify({seenIntro:true,theme:'light'}));}catch(e){}")
    page.goto("https://khh3369.github.io/jarvis/web/index.html", wait_until="networkidle", timeout=60000)
    time.sleep(1.2)
    print("title:", page.title())
    print("badge:", page.locator("#brand-state").inner_text())
    page.fill("#st-input", Q); page.click("#st-send")
    page.wait_for_selector("#st-chat .nokey-card", timeout=10000)
    print("nokey ok:", page.locator("#st-chat .nokey-card").count())
    page.screenshot(path=OUT+"/jarvis-one-v141-live-nokey-390.png")
    page.click("#st-chat .nokey-card [data-nk='trial']")
    page.wait_for_function("() => document.querySelector('#st-chat').innerText.includes('이름 후보')", timeout=25000)
    time.sleep(0.8)
    page.screenshot(path=OUT+"/jarvis-one-v141-live-390.png")
    print("answer has naming:", "이름 후보" in page.locator("#st-chat").inner_text())
    page.click('#tabbar [data-tab="talk"]'); time.sleep(0.6)
    print("room logos:", page.locator("#talk-rooms .ai-av svg").count() if page.locator("#talk-rooms .room").count() else "no-room(list empty)")
    print("overflow:", page.evaluate("() => ({sw:document.documentElement.scrollWidth, vw:innerWidth})"))
    print("errors:", errs[:4])
    b.close()
