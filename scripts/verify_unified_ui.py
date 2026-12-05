"""Verify recommendation queues, stale replies, appearance and all settings pages in Edge.

IPC is mocked: this does not log into accounts or change the Windows desktop.
"""
import ast
import functools
import json
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / 'island-verify' / 'unified-ui'
OUT.mkdir(parents=True, exist_ok=True)

def literal(file, name):
    tree = ast.parse((ROOT / 'scripts' / file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == name for t in n.targets))

MUSIC = literal('verify_music_ui.py', 'MOCK')
SETTINGS = literal('verify_desktop_setup.py', 'MOCK')
EXTRA = r"""
const baseInvoke=window.__TAURI__.core.invoke;
const moods=['lofi chill','vietnam indie','chill electronic','piano ambient'];
window.__TAURI__.core.invoke=async(cmd,args={})=>{
 if(cmd==='music_catalog'&&args.section==='discover'){
  window.__calls.push({cmd,args});
  if(window.__delayDiscovery)await new Promise(r=>setTimeout(r,350));
  if(window.__failDiscovery===args.query)throw new Error('Offline');
  const index=moods.indexOf(args.query);
  const titles=['Lặng yên một chiều','Những ngày trong xanh','Dạo bước dưới ánh đèn','Chạm vào bình yên','Gió mang lời hát','Ngày nắng trở lại'];
  const items=titles.map((title,i)=>({id:100+index*20+i,title,artist:['Island sessions','Giai điệu mỗi ngày','Nhạc không lời'][i%3],duration_ms:180000}));
  for(const t of items)if(!window.__tracks.some(v=>v.id===t.id))window.__tracks.push(t);
  return {tracks:items,has_more:false};
 }
 return baseInvoke(cmd,args);
};
"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'src')))
threading.Thread(target=server.serve_forever, daemon=True).start()
errors = []
report = {}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless=True)
        page = browser.new_page(viewport={'width':1440,'height':1000})
        page.add_init_script(MUSIC + EXTRA)
        page.on('pageerror', lambda e: errors.append(str(e)))
        base = f'http://127.0.0.1:{server.server_port}'
        page.goto(base + '/music.html')
        page.wait_for_function("document.querySelectorAll('#recommendationSections .track-row').length===18")
        assert page.locator('.recommendation-section').count() == 3
        assert page.locator('#results .track-row').count() == 6
        assert not any(name in page.locator('body').inner_text() for name in ['SoundCloud','Motly','GO+'])
        first = page.locator('#recommendationSections .track-row').first
        selected = int(first.get_attribute('data-track'))
        first.locator('.row-play').click()
        assert page.evaluate('window.__state.current.id') == selected
        queue = page.evaluate('window.__state.queue.map(t=>t.id)')
        assert selected in queue and all(120 <= value < 140 for value in queue), queue
        first.locator('[data-favorite]').click()
        assert first.locator('[data-favorite]').get_attribute('aria-pressed') == 'true'
        page.locator('#content').evaluate('(e)=>e.scrollTop=0')
        page.screenshot(path=str(OUT / 'island-music-dark.png'))
        page.locator('#content').evaluate('(e)=>e.scrollTop=550')
        page.screenshot(path=str(OUT / 'island-music-recommendations.png'))
        # Appearance follows shared preferences, without requesting settings IPC from music.
        page.evaluate("window.__events['island-settings']({payload:{settings:{colorMode:'light',accentColor:'purple'}}})")
        page.wait_for_timeout(180)
        assert page.locator('html').get_attribute('data-theme-mode') == 'light'
        assert page.locator('html').evaluate('e=>getComputedStyle(e).colorScheme') == 'light'
        assert page.locator('html').get_attribute('data-accent') == 'purple'
        assert page.locator('.track-row').first.evaluate("e=>getComputedStyle(e).borderRadius") == '18px'
        page.locator('#content').evaluate('(e)=>e.scrollTop=0')
        page.screenshot(path=str(OUT / 'island-music-light.png'))
        page.locator('#account').click()
        assert page.locator('#loginState').inner_text().startswith('Chưa kết nối')
        page.locator('#login').click()
        assert page.locator('#login').is_disabled()
        assert page.locator('#login').get_attribute('aria-busy') == 'true'
        page.locator('#disconnect').click()
        page.screenshot(path=str(OUT / 'island-connection.png'))
        page.keyboard.press('Escape')
        # Delayed recommendations must not leak into search or rebuild its results.
        page.evaluate('discoveryCache.clear();window.__delayDiscovery=true')
        page.locator('[data-nav="discover"]').click()
        page.locator('#searchInput').fill('fast')
        page.locator('#searchInput').press('Enter')
        page.wait_for_timeout(800)
        assert page.locator('#recommendationSections').is_hidden()
        assert page.locator('#recommendationSections .track-row').count() == 0
        assert page.locator('#results .track-title').first.inner_text() == 'Fast result'
        page.evaluate('window.__delayDiscovery=false;window.__failDiscovery="vietnam indie";discoveryCache.clear()')
        page.locator('[data-nav="discover"]').click()
        page.get_by_role('button', name='Thử lại', exact=True).wait_for()
        assert page.locator('#recommendationSections .track-row').count() >= 6
        page.evaluate('window.__failDiscovery=null')
        page.get_by_role('button', name='Thử lại', exact=True).click()
        page.wait_for_function("document.querySelectorAll('#recommendationSections .track-row').length>=18")
        for width, height in [(800,580),(640,620),(1120,740)]:
            page.set_viewport_size({'width':width,'height':height})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert page.locator('.player').evaluate('e=>e.scrollWidth<=e.clientWidth')
        report['recommendations_queue_cache_retry_stale_theme_responsive'] = 'PASS'
        page.close()
        page = browser.new_page(viewport={'width':860,'height':620})
        page.add_init_script(SETTINGS)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(base + '/settings.html')
        page.wait_for_function("document.querySelectorAll('.nav-item').length>=12")
        count = page.locator('.nav-item').count()
        for index in range(count):
            page.locator('.nav-item').nth(index).click()
            page.wait_for_timeout(60)
            assert page.locator('#page').evaluate('e=>e.scrollWidth<=e.clientWidth'), index
            assert page.locator('#page').inner_text().strip(), index
        page.evaluate("currentPage='productivity';renderPage()")
        page.locator('.connection-row').scroll_into_view_if_needed()
        assert page.locator('.connection-actions').is_visible()
        assert page.locator('.connection-help').is_visible()
        page.screenshot(path=str(OUT / 'island-settings-connection.png'))
        page.evaluate("S.colorMode='light';applySettingsWindowTheme()")
        page.wait_for_timeout(250)
        assert page.evaluate("JSON.parse(localStorage.getItem('island-ui-appearance')).colorMode") == 'light'
        assert page.locator('.nav-item').first.evaluate(r'e=>getComputedStyle(e).color.match(/\d+/g).slice(0,3).map(Number).every(v=>v<125)')
        assert page.locator('.cfg-input').first.evaluate(r'e=>getComputedStyle(e).backgroundColor.match(/\d+/g).slice(0,3).map(Number).every(v=>v>230)')
        page.screenshot(path=str(OUT / 'island-settings-light.png'))
        report['all_settings_pages_and_connection_layout'] = f'PASS ({count} pages)'
        page.close()
        for target, selector in [
            ('overlay.html?view=quick_panel','#viewQuickPanel'),
            ('overlay.html?view=quick_search','#viewQuickSearch'),
            ('overlay.html?view=app_grid','#viewAppGrid'),
            ('overlay.html?view=overview','#viewOverview'),
            ('dock.html','.dock-bar'),
            ('rail.html','.rail-pill'),
        ]:
            page = browser.new_page(viewport={'width':1280,'height':800})
            page.add_init_script(SETTINGS)
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.goto(base + '/' + target)
            page.wait_for_timeout(200)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), target
            assert page.locator('link[href="unified-ui.css"]').count() == 1
            if target.startswith('overlay'):
                assert page.locator(selector).is_visible(), target
            if 'quick_panel' in target:
                assert page.locator(selector).evaluate('e=>getComputedStyle(e).borderRadius') == '24px'
                page.screenshot(path=str(OUT / 'island-quick-panel.png'))
            page.close()
        report['overlay_views_deck_rail'] = 'PASS (6 views)'
        assert not errors, errors
        browser.close()
    print(json.dumps({**report,'page_errors':errors,'screenshots':str(OUT)}, ensure_ascii=False))
finally:
    server.shutdown()
