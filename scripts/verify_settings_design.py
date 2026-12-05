"""Review all twelve Settings pages, themes, search and saving with mocked IPC."""
import ast
import functools
import json
import tempfile
import threading
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.gettempdir())/'island-verify'/'settings-design'
OUT.mkdir(parents=True,exist_ok=True)
tree=ast.parse((ROOT/'scripts/verify_desktop_setup.py').read_text(encoding='utf-8'))
MOCK=next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and any(isinstance(t,ast.Name) and t.id=='MOCK' for t in n.targets))

CONTRAST=r"""() => {
 const luminance=s=>s.match(/[\d.]+/g).slice(0,3).map(Number).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
 const probe=document.createElement('span');probe.style.color='var(--card)';document.body.append(probe);
 const base=luminance(getComputedStyle(probe).color);probe.remove();
 return [...document.querySelectorAll('#page .row-t,#page .row-d,#page .ai-model-card-name,#page .mini-toggle-name,#page .num-sel')].filter(e=>e.offsetParent&&e.textContent.trim()).slice(0,40).map(e=>{
  const style=getComputedStyle(e),lum=luminance(style.color);
  return {text:e.textContent.trim().slice(0,55),ratio:(Math.max(lum,base)+.05)/(Math.min(lum,base)+.05)};
 });
}"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

server=ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors=[]
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
        page=browser.new_page(viewport={'width':1100,'height':820})
        page.add_init_script(MOCK)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/settings.html')
        page.wait_for_function("document.querySelectorAll('.nav-item').length===12")
        pages=page.locator('.nav-item').evaluate_all('(items)=>items.map(e=>e.dataset.id)')
        contrast_issues=[]
        for mode in ['dark','light']:
            page.evaluate("mode=>{S.colorMode=mode;S.accentColor='auto';applySettingsWindowTheme()}",mode)
            for name in pages:
                page.locator(f'.nav-item[data-id="{name}"]').click()
                page.wait_for_timeout(300)
                assert page.locator('#page').inner_text().strip(),name
                assert page.locator('#page').evaluate('e=>e.scrollWidth<=e.clientWidth'),(mode,name)
                assert page.locator(f'.nav-item[data-id="{name}"]').get_attribute('aria-current')=='page'
                for row in page.evaluate(CONTRAST):
                    if row['ratio']<4.5:contrast_issues.append({'mode':mode,'page':name,**row})
                page.screenshot(path=str(OUT/f'{mode}-{name}.png'))
                page.locator('#pageScroll').evaluate('(e)=>e.scrollTop=e.scrollHeight')
                page.screenshot(path=str(OUT/f'{mode}-{name}-bottom.png'))
            assert page.locator('body').evaluate("e=>getComputedStyle(e).getPropertyValue('--accent').trim()")==('#f98a69' if mode=='dark' else '#b94729')
        # Back/forward navigation, global search and toggle persistence remain functional.
        page.locator('.nav-item[data-id="general"]').click()
        page.locator('.nav-item[data-id="appearance"]').click()
        page.locator('#btnNavBack').click()
        assert page.locator('.nav-item[data-id="general"]').get_attribute('aria-current')=='page'
        page.locator('#btnNavFwd').click()
        assert page.locator('.nav-item[data-id="appearance"]').get_attribute('aria-current')=='page'
        page.locator('#navSearchInput').fill('pomodoro')
        page.wait_for_function("document.querySelector('#pageTitle').textContent.includes('Tìm kiếm')")
        assert 'Pomodoro' in page.locator('#page').inner_text()
        page.locator('#navSearchClear').click()
        page.locator('.nav-item[data-id="general"]').click()
        toggle=page.locator('#page .sw:not([disabled])').first
        before=toggle.get_attribute('class')
        saves=page.evaluate("window.__calls.filter(c=>c.cmd==='save_data_file'&&c.args.filename==='settings.txt').length")
        toggle.click()
        page.wait_for_timeout(350)
        assert toggle.get_attribute('class')!=before
        page.wait_for_function("count=>window.__calls.filter(c=>c.cmd==='save_data_file'&&c.args.filename==='settings.txt').length>count",arg=saves)
        for width,height in [(860,620),(768,600),(1280,800)]:
            page.set_viewport_size({'width':width,'height':height})
            for name in pages:
                page.locator(f'.nav-item[data-id="{name}"]').click()
                page.wait_for_timeout(40)
                assert page.locator('#page').evaluate('e=>e.scrollWidth<=e.clientWidth'),(width,name)
            page.screenshot(path=str(OUT/f'light-about-{width}.png'))
        page.locator('.nav-item[data-id="utilities"]').click()
        page.locator('.settings-provider summary').click()
        assert page.locator('.settings-provider').get_attribute('open') is not None
        assert page.locator('.settings-provider p').is_visible()
        page.emulate_media(reduced_motion='reduce')
        page.locator('.nav-item[data-id="general"]').click()
        assert page.locator('#page').evaluate("e=>getComputedStyle(e).animationName")=='none'
        assert not errors,errors
        print(json.dumps({'settings_pages':len(pages),'layouts':'PASS','search_history_save_reduced_motion':'PASS','contrast_issues':contrast_issues,'page_errors':errors,'screenshots':str(OUT)},ensure_ascii=False))
        assert not contrast_issues,contrast_issues
        browser.close()
finally:server.shutdown()
