from pathlib import Path
from playwright.sync_api import sync_playwright
import subprocess,os
os.chdir(Path(__file__).resolve().parents[1])
url='http://127.0.0.1:41774/adventure/'
p=subprocess.Popen(['node','adventure/runtime/pinebell-workshop-local-20261219/launch-adventure-dev.mjs'],stdout=subprocess.PIPE)
try:
    if not p.stdout.readline():raise SystemExit('HOLD: launcher')
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',headless=True)
        for width,height,touch in [(1366,768,False),(844,390,True)]:
            c=b.new_context(viewport=dict(width=width,height=height),has_touch=touch,is_mobile=touch)
            page=c.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
            for stage in ['level','ridge','workshop']:
                resp=page.goto(url+stage+'/')
                page.wait_for_timeout(1300)
                assert resp.status==200
                if stage=='level':
                    assert page.locator('select option').count()==8
                    page.locator('select').select_option(label='绯绯')
                    action='tap' if touch else 'click'
                    getattr(page.locator('#start'),action)(timeout=7000)
                    page.wait_for_timeout(600)
                    if touch:
                        page.locator('[data-action=hit]').tap(timeout=4000)
                    else:
                        page.keyboard.down('d')
                        page.wait_for_timeout(450)
                        page.keyboard.up('d')
                        page.keyboard.press('j')
                    getattr(page.locator('#pause'),action)(timeout=5000)
                    page.get_by_text('继续挑战',exact=True).wait_for(timeout=3000)
                    getattr(page.locator('#start'),action)()
                else:
                    assert '先通关' in page.locator('body').inner_text()
                assert not errors,errors
                print(width,stage,'PASS')
                page.screenshot(path='local-assets/%s-%s.png'%(width,stage))
            c.close()
        b.close()
finally:
    if p.poll() is None:p.terminate()
    p.wait()
