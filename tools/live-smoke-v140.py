import time
from playwright.sync_api import sync_playwright
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); ctx = b.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2, locale="ko-KR"); page = ctx.new_page()
    page.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    page.add_init_script("try{localStorage.setItem('jarvisOne.settings.v1', JSON.stringify({seenIntro:true,theme:'light'}));}catch(e){}")
    page.goto("https://khh3369.github.io/jarvis/web/index.html", wait_until="networkidle", timeout=60000)
    time.sleep(1.5)
    print("tabs:", page.evaluate("() => [...document.querySelectorAll('#tabbar .tabbtn')].map(b=>b.dataset.tab||b.dataset.nav)"))
    page.click('#tabbar [data-tab="brain"]'); time.sleep(1.5)
    print("brain:", page.locator("#screen-brain").is_visible(), "empty:", page.locator("#br-empty").is_visible())
    page.screenshot(path="/workspace/downloads/jarvis-one-v140-live.png")
    page.click('#tabbar [data-tab="studio"]'); time.sleep(0.6)
    print("banner:", page.locator('.part-banner[data-part="studio"]').count(), page.locator('.part-banner[data-part="studio"] .part-head').inner_text()[:60])
    print("overflow:", page.evaluate("() => ({sw:document.documentElement.scrollWidth, vw:innerWidth})"))
    print("pageerrors:", errs[:3])
    b.close()
