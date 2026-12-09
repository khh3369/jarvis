import subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT="/workspace/projects/jarvis/web"; PORT=8857
srv=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1"],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL); time.sleep(1)
errs=[]
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(.6)
    try: pg.click("#intro-go", timeout=2000)
    except Exception: pass
    print("demo:", pg.evaluate("()=>J.demoActive()"))
    # talk demo
    pg.click('[data-tab="talk"]'); time.sleep(.3)
    pg.click("#talk-new"); time.sleep(.3)
    pg.fill("#nr-topic","전기차 vs 하이브리드, 지금 뭐 살까?"); pg.click("#nr-go")
    pg.wait_for_function("()=>document.querySelector('#talk-stream').innerText.includes('최종 통합안')", timeout=60000)
    print("talk demo ok:", pg.evaluate("()=>document.querySelector('#talk-stream').innerText.slice(-160)"))
    # dreamteam demo
    pg.click('[data-tab="dreamteam"]'); time.sleep(.3)
    pg.fill("#dt-topic","유튜브 요약해서 블로그 글") ; pg.click("#dt-run")
    pg.wait_for_selector("#dt-final-wrap:not([hidden])", timeout=60000)
    print("dt demo ok:", pg.evaluate("()=>document.querySelector('#dt-final').innerText.slice(0,80)"))
    print("errors", errs)
    b.close()
srv.terminate()
