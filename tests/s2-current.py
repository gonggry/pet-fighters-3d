from pathlib import Path
import subprocess,os,sys
from playwright.sync_api import sync_playwright
os.chdir(Path(__file__).resolve().parents[1])
Path('local-assets/Dot-S2/logs').mkdir(exist_ok=True,parents=True)
for mode in sys.argv[1:] or ['esc146','four','paper']:
 proc=subprocess.Popen(['node','--no-warnings','--experimental-vm-modules','scripts/s2/server.mjs',mode],stdout=subprocess.PIPE)
 try:
  line=next((line.decode().strip() for line in proc.stdout if line.startswith(b'READY ')), '')
  print(line,flush=True)
  assert line.startswith('READY ')
  url=line.split(' ')[1]
  with sync_playwright() as w:
   browser=w.chromium.launch(channel='chrome',headless=True)
   for width,height,touch in [(1366,768,False),(320,568,True)]:
    ctx=browser.new_context(viewport=dict(width=width,height=height),is_mobile=touch,has_touch=touch)
    page=ctx.new_page();errors=[];page.set_default_timeout(6000)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    assert page.goto(url).status==200
    page.wait_for_timeout(1600)
    print(mode,width,page.locator('body').inner_text()[:140],errors,flush=True)
    page.screenshot(path=f'local-assets/Dot-S2/logs/unified-{mode}-{width}.png')
    if mode in ('four','esc146'):
     assert page.locator('select option').count()==8
     page.locator('select').select_option(label='绯绯')
     act='tap' if touch else 'click'
     getattr(page.locator('#start'),act)()
     page.wait_for_timeout(700)
     if touch:page.locator('[data-action=hit]').tap()
     else:
      page.keyboard.down('d');page.wait_for_timeout(400);page.keyboard.up('d');page.keyboard.press('j')
     getattr(page.locator('#pause'),act)()
     page.get_by_text('继续挑战',exact=True).wait_for()
     getattr(page.locator('#start'),act)()
     page.wait_for_timeout(300)
     if mode=='esc146' and not touch:
      page.keyboard.down('Escape')
      page.get_by_text('继续挑战',exact=True).wait_for()
      page.locator('#start').click()
      page.keyboard.down('Escape')
      page.wait_for_timeout(160)
      assert not page.get_by_text('继续挑战',exact=True).is_visible()
      page.keyboard.up('Escape')
      page.keyboard.press('Escape')
      page.get_by_text('继续挑战',exact=True).wait_for()
      page.locator('#start').click()
      print('PASS Escape repeat / release / fresh',flush=True)
     page.screenshot(path=f'local-assets/Dot-S2/logs/unified-{mode}-play-{width}.png')
     for end in ['ridge/','workshop/','dual-seal-yard/?fourJourney=1','copper-rain-corridor/?fiveJourney=1','suspended-lamp-lift/?sixJourney=1','chapters/?chapterOverview=1']:
      response=page.goto('http://127.0.0.1:41774/adventure/'+end)
      page.wait_for_timeout(850)
      print(end,response.status,page.locator('body').inner_text().replace('\n',' ')[:85],errors,flush=True)
      assert response.status==200
    else:
     act='tap' if touch else 'click'
     getattr(page.get_by_text('开始挑战',exact=True),act)()
     page.wait_for_timeout(650)
     getattr(page.locator('[data-control=left]'),act)()
     getattr(page.locator('[data-control=attack]'),act)()
     getattr(page.get_by_text('暂停',exact=True),act)()
     getattr(page.get_by_text('继续',exact=True),act)()
     page.wait_for_timeout(400)
     page.screenshot(path=f'local-assets/Dot-S2/logs/unified-paper-play-{width}.png')
     assert page.evaluate('localStorage.length+sessionStorage.length')==0
    assert not errors,errors
    print('PASS',mode,width,flush=True)
    ctx.close()
   browser.close()
 finally:
  if proc.poll() is None:proc.terminate()
  proc.wait()
