"""Measure startup, scene switches and background work in a real Chromium runtime."""
import argparse
import json
import pathlib
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument("html", type=pathlib.Path)
parser.add_argument("output", type=pathlib.Path)
args = parser.parse_args()
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    page = browser.new_page(viewport={"width": 1280, "height": 850})
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(args.html.resolve().as_uri())
    startup = page.evaluate("({ready:performance.now(),frames})")
    page.locator("#enter").click()
    page.wait_for_timeout(1500)
    switches = page.evaluate("""async () => {
      const rows=[];
      for (const s of SCENES) {
        await new Promise(r=>setTimeout(r,0));
        const t=performance.now(); loadScene(s.id);
        const cold=performance.now()-t;
        loadScene(SCENES[(SCENES.indexOf(s)+1)%SCENES.length].id);
        const u=performance.now(); loadScene(s.id);
        rows.push({id:s.id,cold,warm:performance.now()-u});
        await Promise.all([...recordingBuffers.values()]);
      }
      return rows;
    }""")
    cdp = page.context.new_cdp_session(page)
    cdp.send("Performance.enable")
    def work(seconds):
        start = {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        frames = page.evaluate('frames')
        page.wait_for_timeout(seconds*1000)
        end = {m['name']:m['value'] for m in cdp.send('Performance.getMetrics')['metrics']}
        return {'taskSeconds':end['TaskDuration']-start['TaskDuration'], 'frames':page.evaluate('frames')-frames}
    visible = work(5)
    # Synthetic visibility event deliberately leaves rAF available: verifies our own scheduling.
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true}); document.dispatchEvent(new Event('visibilitychange'))")
    hidden = work(5)
    result = {'startup':startup,'switches':switches,'visible':visible,'hidden':hidden,'errors':errors}
    args.output.write_text(json.dumps(result,indent=2),encoding='utf-8')
    print(json.dumps(result),flush=True)
    assert not errors
    browser.close()
