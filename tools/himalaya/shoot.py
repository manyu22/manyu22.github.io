"""Dev tool: drive headless Chrome over CDP, run JS steps, take screenshots.
usage: shoot.py URL OUT_PREFIX 'js1' 'js2' ...   (each step: run js, wait, screenshot OUT_PREFIX-N.png)"""
import asyncio, base64, json, subprocess, sys, tempfile, time, urllib.request
import websockets
CH = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
async def main(url, prefix, steps, w=1400, h=860, dark=False):
    prof = tempfile.mkdtemp()
    p = subprocess.Popen([CH, "--headless=new", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--remote-debugging-port=9333",
                          f"--user-data-dir={prof}", f"--window-size={w},{h}", "--hide-scrollbars", "about:blank"],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        for _ in range(50):
            try: tabs = json.load(urllib.request.urlopen("http://127.0.0.1:9333/json")); break
            except Exception: time.sleep(0.2)
        ws_url = [t for t in tabs if t["type"] == "page"][0]["webSocketDebuggerUrl"]
        async with websockets.connect(ws_url, max_size=50_000_000) as ws:
            n = 0
            async def call(method, **params):
                nonlocal n; n += 1; i = n
                await ws.send(json.dumps({"id": i, "method": method, "params": params}))
                while True:
                    m = json.loads(await ws.recv())
                    if m.get("id") == i: return m.get("result", m.get("error"))
                    if m.get("method") == "Runtime.consoleAPICalled" and m["params"]["type"] in ("error", "warning"):
                        print("console", m["params"]["type"], [a.get("value") or a.get("description") for a in m["params"]["args"]])
                    if m.get("method") == "Runtime.exceptionThrown":
                        print("EXCEPTION", m["params"]["exceptionDetails"].get("exception", {}).get("description"))
            await call("Runtime.enable"); await call("Page.enable")
            await call("Emulation.setDeviceMetricsOverride", width=w, height=h, deviceScaleFactor=1, mobile=w < 600)
            if dark: await call("Emulation.setEmulatedMedia", features=[{"name": "prefers-color-scheme", "value": "dark"}])
            await call("Page.navigate", url=url)
            await asyncio.sleep(9)
            for k, js in enumerate(steps):
                wait = 4.5
                if js.startswith("wait:"): wait, js = float(js.split(":")[1]), js.split(":", 2)[2]
                if js: r = await call("Runtime.evaluate", expression=js, awaitPromise=True, returnByValue=True); 
                if js and r and r.get("result", {}).get("value") is not None: print(f"step {k}:", r["result"]["value"])
                await asyncio.sleep(wait)
                shot = await call("Page.captureScreenshot", format="png")
                open(f"{prefix}-{k}.png", "wb").write(base64.b64decode(shot["data"]))
    finally:
        p.terminate()
if __name__ == "__main__":
    a = sys.argv[1:]; dark = "--dark" in a; a = [x for x in a if x != "--dark"]
    w, h = (390, 844) if "--phone" in a else ((1600, 900) if "--wide" in a else (1400, 860)); a = [x for x in a if x not in ("--phone", "--wide")]
    asyncio.run(main(a[0], a[1], a[2:], w, h, dark))
