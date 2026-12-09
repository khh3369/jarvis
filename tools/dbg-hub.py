import subprocess, sys, time
from playwright.sync_api import sync_playwright
ROOT="/workspace/projects/jarvis/web"; PORT=8852
srv=subprocess.Popen([sys.executable,"-m","http.server",str(PORT),"--bind","127.0.0.1"],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
time.sleep(1)
with sync_playwright() as p:
    b=p.chromium.launch(); pg=b.new_page(viewport={"width":390,"height":844})
    pg.on("pageerror", lambda e: print("ERR", e, "\n", (getattr(e,'stack','') or '')[:600]))
    pg.goto(f"http://127.0.0.1:{PORT}/index.html", wait_until="networkidle"); time.sleep(1)
    b.close()
srv.terminate()
