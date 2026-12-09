import subprocess, sys, time, os
from playwright.sync_api import sync_playwright
ROOT="/workspace/projects/jarvis/web"; PORT=8851
srv=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1"],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844}, device_scale_factor=2)
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type=="error" else None)
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(.7)
    try: pg.click("#intro-go", timeout=2000)
    except Exception: pass
    time.sleep(.5)
    os.makedirs("/workspace/browser", exist_ok=True)
    pg.screenshot(path="/workspace/browser/one-hub-studio.png")
    for tab in ["dreamteam","talk","hub","library","settings"]:
        pg.click(f'[data-tab="{tab}"]'); time.sleep(.6)
        print(tab, pg.evaluate("()=>({sw:document.documentElement.scrollWidth,vw:innerWidth})"))
        pg.screenshot(path=f"/workspace/browser/one-hub-{tab}.png")
    pg.click('[data-tab="hub"]'); time.sleep(.5)
    # hub tabs
    pg.click('[data-hubtab="recipe"]'); time.sleep(.3)
    pg.screenshot(path="/workspace/browser/one-hub-recipe.png")
    pg.click('[data-hubtab="pc"]'); time.sleep(3)
    pg.screenshot(path="/workspace/browser/one-hub-pc.png")
    # module manager
    pg.click('[data-tab="settings"]'); time.sleep(.4)
    pg.click("#btn-modules"); time.sleep(.5)
    pg.screenshot(path="/workspace/browser/one-hub-modules.png")
    pg.click('[data-mod="hub"]'); time.sleep(.5)
    print("tabs visible after off:", pg.evaluate("()=>[...document.querySelectorAll('#tabbar .tabbtn')].filter(b=>!b.hidden).map(b=>b.dataset.tab)"))
    pg.keyboard.press("Escape")
    b.close()
srv.terminate()
print("errors:", errs[:8])
