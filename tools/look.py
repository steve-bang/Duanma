import json, os, re, subprocess, sys, tempfile, traceback
from playwright.sync_api import sync_playwright, TimeoutError as WaitTimeout
COMMAND, SHELL_DIR, RUNTIME_DIR, WORK_DIR = "/usr/local/bin/frame-emulator", "/opt/frame-emulator/sets/3812c1480fea6149950fd51e33375e55538fe6a42b2ff8743518ba0755ef1dfe/shell", "/opt/frame-emulator/sets/3812c1480fea6149950fd51e33375e55538fe6a42b2ff8743518ba0755ef1dfe/runtime", "/opt/frame-emulator/run"
TYPE_FILES, PROJECT = "/opt/frame-emulator/run/type-vt4kkrs1", sys.argv[1]
HASHES = sys.argv[2:]
os.environ.setdefault("NO_PROXY", "127.0.0.1,localhost"); os.environ.pop("NODE_OPTIONS", None)
out = tempfile.mkdtemp(prefix="look-", dir=WORK_DIR)
serve = subprocess.Popen([COMMAND, "serve", TYPE_FILES, "--shell-dir", SHELL_DIR, "--runtime-dir", RUNTIME_DIR, "--contract","0.2.47","--caps-from-meta","--project",PROJECT], stdout=subprocess.PIPE, text=True)
try:
    ready = json.loads(serve.stdout.readline())
    with sync_playwright() as pw:
        browser = pw.chromium.connect_over_cdp(ready["cdp"])
        errs=[]
        for i,h in enumerate(HASHES):
            page = browser.contexts[0].new_page()
            page.set_viewport_size({"width":1900,"height":1350})
            page.on("pageerror", lambda e: errs.append(str(e)[:300]))
            page.goto(ready["shellUrl"]+h)
            try: page.wait_for_function("() => (window.__frameEmulator?.diag()?.marks ?? []).some(m => m.ev === 'ready')", timeout=15000)
            except WaitTimeout: pass
            page.wait_for_timeout(2500)
            page.screenshot(path=f"{out}/s{i}.png")
            print(f"{out}/s{i}.png")
        print(errs[:5])
finally:
    serve.terminate(); serve.wait(timeout=10)
