"""Drive actual Tauri IPC in a disposable native app via local WebView2 CDP.
Run through verify_music_native.ps1 so the test app and its data are cleaned up.
Reports contain counts and public playback status, never account credentials.
"""
import argparse, json, time
from pathlib import Path
from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser()
parser.add_argument('--port',type=int,default=9223)
parser.add_argument('--output-dir',type=Path,required=True)
args=parser.parse_args();args.output_dir.mkdir(parents=True,exist_ok=True)
report={}
with sync_playwright() as pw:
    browser=None
    for attempt in range(30):
        try:
            browser=pw.chromium.connect_over_cdp(f'http://127.0.0.1:{args.port}',timeout=1000)
            break
        except Exception:
            time.sleep(.5)
    assert browser is not None,'Local WebView2 debug endpoint did not start'
    context=browser.contexts[0]
    main=next(p for p in context.pages if 'widgets.html' not in p.url and 'music.html' not in p.url)
    main.wait_for_function('() => !!window.__TAURI__?.core?.invoke')
    main.evaluate("window.__TAURI__.core.invoke('open_music_window')")
    deadline=time.monotonic()+20
    while not any('music.html' in p.url for p in context.pages) and time.monotonic()<deadline:
        main.wait_for_timeout(100)
    page=next(p for p in context.pages if 'music.html' in p.url)
    page.set_default_timeout(30000)
    page.locator('.discovery-grid .track-row').first.wait_for()
    report['native_discovery_tracks']=page.locator('.track-row').count()
    assert report['native_discovery_tracks']>0
    report['loaded_artwork']=page.evaluate('Array.from(document.querySelectorAll(".track-art img")).filter(i=>i.complete&&i.naturalWidth>0).length')
    page.screenshot(path=str(args.output_dir/'music-native-discover.png'))
    # Mute before the real click. All writes affect only the disposable library.
    page.evaluate("window.__TAURI__.core.invoke('music_action',{action:'volume',value:0})")
    page.locator('.track-art').first.click()
    deadline=time.monotonic()+35
    while time.monotonic()<deadline:
        transport=page.evaluate("window.__TAURI__.core.invoke('music_state',{full:false})")
        if transport.get('playing') and transport.get('position',0)>.2:
            break
        if transport.get('error'):
            raise AssertionError('Native playback returned an error; see the app status')
        time.sleep(.25)
    assert transport.get('playing') and transport.get('position',0)>.2, 'Click did not start native playback'
    report['native_card_click_play']='PASS'
    report['playback_position_secs']=round(transport['position'],2)
    report['playback_quality']=transport.get('quality','')
    page.locator('#playPause').click()
    page.wait_for_function("() => document.getElementById('playPause').getAttribute('aria-label')==='Phát'")
    snapshot=page.evaluate("window.__TAURI__.core.invoke('music_state',{full:true})")
    # Test an existing local heart too when a full 500-item library cannot grow.
    current_id=snapshot['current']['id']
    if len(snapshot.get('favorites',[]))<500 or any(t['id']==current_id for t in snapshot.get('favorites',[])):
        page.locator('#currentFavorite').click()
        updated=page.evaluate("window.__TAURI__.core.invoke('music_state',{full:true})")
        assert any(t['id']==current_id for t in updated['favorites'])!=any(t['id']==current_id for t in snapshot['favorites'])
        report['native_local_favorite']='PASS'
    report['connected_account']=bool(snapshot.get('user'))
    page.locator('[data-nav="favorites"]').click()
    if report['connected_account']:
        page.wait_for_function("() => document.getElementById('status').hidden||document.getElementById('status').classList.contains('error')")
        assert not page.locator('#status.error').count(), 'Connected SoundCloud likes failed to load'
        page.locator('[data-favorite-filter="soundcloud"]').click()
        report['native_soundcloud_likes']=page.locator('.track-row').count()
        if page.locator('#loadMore').is_visible():
            before=page.locator('.track-row').count()
            page.locator('#loadMore').click()
            page.wait_for_function("() => document.getElementById('status').hidden||document.getElementById('status').classList.contains('error')")
            assert not page.locator('#status.error').count(), 'Native likes pagination failed'
            assert page.locator('.track-row').count()>=before
            report['native_likes_pagination']='PASS'
        page.screenshot(path=str(args.output_dir/'music-native-soundcloud-likes.png'))
    page.locator('[data-nav="discover"]').click()
    page.locator('.discovery-grid .track-row').first.wait_for()
    page.screenshot(path=str(args.output_dir/'music-native-discover.png'))
    # Disconnect by exiting Playwright, leaving browser lifetime to the wrapper.
(args.output_dir/'native-ui-result.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report))
