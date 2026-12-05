"""Visual and accessibility checks for the Island media redesign.

Optional --reference reads artwork URLs from the user's saved page, never scripts.
Artwork is downloaded into a temporary test cache, not the shipped application.
All playback and account IPC remains mocked.
"""
import argparse
import ast
import functools
import hashlib
import json
import re
import tempfile
import threading
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / 'island-verify' / 'music-design'
OUT.mkdir(parents=True, exist_ok=True)

def literal(file, name):
    tree = ast.parse((ROOT / 'scripts' / file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == name for t in n.targets))

args = argparse.ArgumentParser()
args.add_argument('--reference', type=Path)
options = args.parse_args()
artwork = []
if options.reference:
    urls = list(dict.fromkeys(re.findall(r'https://i[1-4]\.sndcdn\.com/[A-Za-z0-9_./-]+\.(?:jpg|png|webp)', options.reference.read_text(encoding='utf-8'))))
    for url in urls[3:15]:
        url = url.replace('-t200x200.', '-t500x500.')
        cache = OUT / (hashlib.sha256(url.encode()).hexdigest()[:16] + '.jpg')
        try:
            if not cache.exists():
                request = urllib.request.Request(url, headers={'User-Agent':'Mozilla/5.0'})
                with urllib.request.urlopen(request, timeout=12) as response:
                    cache.write_bytes(response.read(3_000_000))
            artwork.append(cache)
        except Exception:
            continue

MOCK = literal('verify_music_ui.py', 'MOCK')
EXTRA = literal('verify_unified_ui.py', 'EXTRA')
ART = r"""
const invokeArtwork=window.__TAURI__.core.invoke;
window.__TAURI__.core.invoke=async(cmd,args={})=>{
 const result=await invokeArtwork(cmd,args);
 if(cmd==='music_catalog'&&result?.tracks){
  result.tracks.forEach((track,i)=>{if(window.__artCount)track.artwork_url='https://i1.sndcdn.com/island-fixture-'+((i+(args.query==='vietnam indie'?3:0))%window.__artCount)+'.jpg';});
 }
 return result;
};
"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server = ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
errors = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
        page = browser.new_page(viewport={'width':1440,'height':960})
        page.add_init_script(MOCK + EXTRA + f'window.__artCount={len(artwork)};' + ART)
        page.on('pageerror',lambda e:errors.append(str(e)))
        if artwork:
            page.route(re.compile(r'https://i1\.sndcdn\.com/island-fixture-(\d+)\.jpg'),
                       lambda route: route.fulfill(path=str(artwork[int(re.search(r'fixture-(\d+)',route.request.url)[1])]),content_type='image/jpeg'))
        page.goto(f'http://127.0.0.1:{server.server_port}/music.html')
        page.wait_for_function("document.querySelectorAll('#recommendationSections .track-row').length===18")
        page.wait_for_function('Array.from(document.images).every(i=>i.complete)')
        assert page.locator('#heroGallery .hero-cover').count()==3
        if artwork:
            assert page.locator('#heroGallery img').count()==3
            assert page.locator('#results img').first.evaluate('e=>e.naturalWidth>0')
        assert page.locator('#results .track-row').first.evaluate("e=>getComputedStyle(e).backgroundColor")=='rgba(0, 0, 0, 0)'
        # Text must pass in both modes, rather than relying on appearance by eye.
        contrast = r"""() => {
          const rgb=v=>v.match(/[\d.]+/g).slice(0,3).map(Number);
          const luminance=v=>rgb(v).map(n=>{n/=255;return n<=.04045?n/12.92:((n+.055)/1.055)**2.4}).reduce((a,n,i)=>a+n*[.2126,.7152,.0722][i],0);
          
          // Resolve custom-property hex colors through actual rendered elements.
          const probe=document.createElement('div');probe.style.background='var(--bg)';document.body.append(probe);
          const base=luminance(getComputedStyle(probe).backgroundColor);probe.remove();
          return ['.track-title','.track-artist'].map(selector=>{const fg=luminance(getComputedStyle(document.querySelector(selector)).color);return (Math.max(base,fg)+.05)/(Math.min(base,fg)+.05)});
        }"""
        for mode in ['dark','light']:
            page.evaluate("mode=>window.__events['island-settings']({payload:{settings:{colorMode:mode,accentColor:'auto'}}})",mode)
            page.wait_for_timeout(180)
            assert all(value>=4.5 for value in page.evaluate(contrast))
            page.screenshot(path=str(OUT/f'island-{mode}-1440.png'))
            page.locator('#content').evaluate('(e)=>e.scrollTop=500')
            page.screenshot(path=str(OUT/f'island-{mode}-recommendations.png'))
            page.locator('#content').evaluate('(e)=>e.scrollTop=0')
        page.evaluate("window.__events['island-settings']({payload:{settings:{colorMode:'dark',accentColor:'auto'}}})")
        for width,height in [(1120,740),(800,580),(760,520),(640,620)]:
            page.set_viewport_size({'width':width,'height':height})
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            assert page.locator('.player').evaluate('e=>e.scrollWidth<=e.clientWidth')
            if width==1120:
                assert page.locator('#results .track-title').first.bounding_box()['y'] < page.locator('.player').bounding_box()['y']
            page.screenshot(path=str(OUT/f'island-dark-{width}.png'))
        # Arrow controls scroll the primary shelf and remain keyboard reachable.
        page.set_viewport_size({'width':1120,'height':740})
        page.locator('[data-main-rail="1"]').click()
        page.wait_for_function("document.querySelector('#results').scrollLeft>0")
        page.locator('#results .row-play').first.focus()
        page.keyboard.press('Enter')
        assert page.evaluate('window.__state.playing') is True
        page.locator('[data-nav="favorites"]').click()
        assert page.locator('#hero').is_hidden() and page.locator('#moodBar').is_hidden()
        assert page.locator('[data-main-rail="1"]').is_hidden()
        assert not errors,errors
        browser.close()
    print(json.dumps({'design':'PASS','contrast_dark_light':'PASS','responsive_and_rail_keyboard':'PASS','artwork_fixtures':len(artwork),'page_errors':errors,'screenshots':str(OUT)},ensure_ascii=False))
finally:
    server.shutdown()
