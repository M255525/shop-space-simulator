# 端對端測試（Playwright＋軟體 WebGL）。公告與外部連線都用假資料。
import json, os, subprocess, sys, tempfile, time
from playwright.sync_api import sync_playwright
root = os.path.abspath(os.path.join(os.path.dirname(__file__), '..')); shots = sys.argv[1] if len(sys.argv) > 1 else tempfile.mkdtemp(); os.makedirs(shots, exist_ok=True)
srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8961', '-d', root], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL); time.sleep(1)
U = 'http://localhost:8961/index.html'; n = 0; errs = []
def ok(c, m):
    global n
    assert c, m
    n += 1
def net(r):
    u = r.request.url
    if 'localhost' in u: r.continue_()
    elif 'script.google.com' in u: r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, json={'marquee': ['測試公告 [連結](https://example.com)', '第二則']})
    else: r.abort()
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
try:
  with sync_playwright() as p:
    b = p.chromium.launch(args=ARGS); cx = b.new_context(viewport={'width': 1440, 'height': 860}, accept_downloads=True, permissions=['clipboard-read', 'clipboard-write'], service_workers='allow'); cx.route('**/*', net)
    g = cx.new_page(); g.on('pageerror', lambda e: errs.append(str(e))); g.goto(U); g.wait_for_timeout(1500)
    J = lambda s: g.evaluate(s); shot = lambda k: (g.wait_for_timeout(700), g.screenshot(path=f'{shots}/{k}.png'))
    ok('使用警語' in g.inner_text('#modalBox'), '首訪警語'); g.click('#modalBox [data-a=close]')
    ok(J("document.getElementById('marqueeBar').classList.contains('show')"), '跑馬燈'); ok(g.locator('#marqueeTrack a').count() == 2, '跑馬燈連結')
    # 範例：太擠 → 檢查標示
    g.select_option('#pre', 'noodle'); g.wait_for_timeout(400); g.click('[data-tab=check]'); ok(J('_tool.A.nBad') == 1, '太擠版應有一項要改'); g.click('.ck.bad'); shot('02-crowded')
    # 拖曳：把中間兩人桌拖走
    def scr(id): return J(f"(function(){{var i=_tool.S.items.filter(q=>q.id==='{id}')[0];return _tool.G.screen(i.x,i.z,0.35)}})()")
    g.click('[data-mode=top]'); g.wait_for_timeout(600); tid = J("_tool.S.items.filter(i=>i.t==='t2')[0].id"); x, y = scr(tid); bx = J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].z")
    g.mouse.move(x, y); g.mouse.down(); g.mouse.move(x+3, y+30, steps=4); g.mouse.move(x, y+70, steps=6); g.mouse.up(); g.wait_for_timeout(400)
    ok(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].z") > bx+.3, '拖曳'); ok(J('_tool.V.sel') == tid, '拖完選取')
    g.keyboard.press('Control+z'); g.wait_for_timeout(300); ok(abs(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].z")-bx) < 1e-6, '復原'); g.keyboard.press('Control+y'); g.wait_for_timeout(300); ok(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].z") > bx+.3, '重做')
    c0 = J('_tool.S.items.length'); x, y = scr(tid); g.mouse.click(x, y); ok(g.locator('.tool').count() == 1, '工具列'); g.keyboard.press('r'); ok(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].r") == 90, '旋轉'); z0 = J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].x"); g.keyboard.press('ArrowRight'); ok(abs(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].x")-z0-.05) < 1e-6, '方向鍵')
    g.keyboard.press('d'); ok(J('_tool.S.items.length') == c0+1, '複製'); g.keyboard.press('Delete'); ok(J('_tool.S.items.length') == c0, '刪除')
    # 空白店面：每種家具都能加入，不重疊
    g.click('[data-mode="3d"]'); g.click('[data-tab=shop]'); g.select_option('#pre', 'blank'); g.fill('[data-num=W]', '14'); g.keyboard.press('Tab'); g.fill('[data-num=D]', '12'); g.keyboard.press('Tab'); g.wait_for_timeout(300)
    for t in J('Object.keys(SSS.CAT)'): g.click(f'[data-add={t}]')
    ok(J('_tool.S.items.length') == J('Object.keys(SSS.CAT).length'), '全部加入'); ok(J('_tool.A.bad.length') == 0, '自動找空位不重疊'); g.keyboard.press('Escape'); shot('03-all')
    # 改尺寸
    k = J("_tool.S.items.filter(i=>i.t==='kitchen')[0].id"); J(f"_tool.G.select('{k}')"); x, y = scr(k); g.click('[data-mode=top]'); g.wait_for_timeout(600); x, y = scr(k); g.mouse.click(x, y); ok(J('_tool.V.sel') == k, '俯視點選廚房'); g.fill('[data-dim=w]', '450'); g.keyboard.press('Tab'); ok(J(f"_tool.S.items.filter(q=>q.id==='{k}')[0].w") == 4.5, '改寬度'); g.fill('[data-dim=w]', '9999'); g.keyboard.press('Tab'); ok(J(f"_tool.S.items.filter(q=>q.id==='{k}')[0].w") == 8, '寬度上限')
    # 來客動畫
    g.select_option('#pre', 'cafe'); g.click('[data-mode="3d"]'); g.click('[data-tab=sim]'); g.click('[data-a=play2]'); g.select_option('#spd', '8'); g.wait_for_timeout(5000); ok(J('_tool.V.t') > 5, '播放'); g.click('[data-a=play]'); g.click('[data-a=heat]'); shot('04-sim'); ok('接待' in g.inner_text('#hud'), 'HUD'); g.click('[data-a=stop]'); g.click('[data-a=heat]')
    r0 = J('_tool.Q.served'); g.fill('[data-num=rate]', '30'); g.keyboard.press('Tab'); ok(J('_tool.Q.served') > r0 and J('_tool.Q.lost') > 5, '來客調高')
    # 五個範例都能播放（零售逛店、美容）
    for q in ['shop', 'beauty', 'noodle2']:
        g.click('[data-tab=shop]'); g.select_option('#pre', q); g.click('[data-a=play]'); g.select_option('#spd', '8'); g.wait_for_timeout(2500); g.click('[data-a=play]'); shot('05-'+q); g.click('[data-a=stop]')
    # 走進店裡
    g.click('[data-mode=walk]'); z = J('_tool.G.walk().z'); g.keyboard.down('ArrowUp'); g.wait_for_timeout(1500); g.keyboard.up('ArrowUp'); ok(J('_tool.G.walk().z') < z-.5, '走進去'); shot('06-walk'); g.keyboard.press('Escape'); ok(J('_tool.G.cur') == '3d', '離開走路')
    # 比較
    g.click('[data-tab=cmp]'); g.click('[data-a=keep]'); g.click('[data-tab=shop]'); g.select_option('#pre', 'noodle'); g.click('[data-tab=cmp]'); g.click('[data-a=keep]'); ok(J('_tool.plans.length') == 2, '存方案'); shot('07-compare'); ok('＊' in g.inner_text('.cmp'), '太擠方案加註'); ok(g.evaluate("[...document.querySelectorAll('.cmp tr')].filter(r=>/營收/.test(r.textContent)).every(r=>!r.querySelectorAll('td')[0].classList.contains('best'))"), '太擠方案不列最佳'); g.click('[data-load="0"]'); ok('改善版' in J('_tool.S.n'), '載入方案')
    # 特殊字元
    g.click('[data-tab=shop]'); g.fill('#nm', '<img src=x onerror=alert(1)>'); g.keyboard.press('Tab'); g.click('[data-tab=cmp]'); ok(g.locator('#pane img').count() == 0, '名稱跳脫')
    # 報告、圖片、Markdown
    g.evaluate("window.print=function(){window._pr=1}"); g.click('[data-a=report]'); g.click('[data-a=pdf]'); g.wait_for_timeout(1500); ok(J('window._pr') == 1, '列印'); ok(g.locator('#report img.v').count() == 2, '報告圖片'); g.emulate_media(media='print'); g.pdf(path=f'{shots}/report.pdf', format='A4', print_background=True); g.emulate_media(media='screen')
    g.click('header [data-a=report]')
    with g.expect_download() as d: g.click('[data-a=png]')
    d.value.save_as(f'{shots}/png.jpg'); ok(os.path.getsize(f'{shots}/png.jpg') > 40000, '圖片'); g.click('header [data-a=report]'); g.click('[data-a=md]'); g.wait_for_timeout(300); ok('## 檢查' in J('navigator.clipboard.readText()'), 'Markdown')
    # 設定：備份還原、大字
    g.click('header [data-a=settings]'); g.click('[data-sec=data] summary')
    with g.expect_download() as d: g.click('[data-a=backup]')
    bk = f'{shots}/bk.json'; d.value.save_as(bk); cnt = J('_tool.S.items.length'); g.click('[data-a=wipe]'); g.click('[data-a=wipeYes]'); ok(J('_tool.S.items.length') == 0 and J('_tool.plans.length') == 0, '清除'); g.click('header [data-a=settings]'); g.set_input_files('#rf', bk); g.wait_for_timeout(600); ok(J('_tool.S.items.length') == cnt and J('_tool.plans.length') == 2, '還原')
    open(bk, 'w').write('{"app":"x"}'); g.click('header [data-a=settings]'); g.set_input_files('#rf', bk); g.wait_for_timeout(300); ok('不是本工具' in g.inner_text('.toast'), '錯誤備份'); g.click('[data-sec=view] summary'); g.click('[data-fs=xl]'); ok(J("document.documentElement.dataset.fsize") == 'xl', '大字'); shot('08-xl'); g.click('[data-fs=m]'); g.click('#modalBox [data-a=close]')
    sent = []; FB = {'ok': True, 'id': 'T1'}; cx.route('**/AKfycbw9fECFVK7q**', lambda r: (sent.append(json.loads(r.request.post_data)), r.fulfill(status=200, headers={'access-control-allow-origin': '*'}, json=FB)))
    fb = g.get_by_role('button', name='意見回饋').last; ok(fb.is_visible(), '回饋浮動鈕'); fb.click(); g.locator('textarea[name=msg]').fill('自動測試'); g.wait_for_timeout(3500); g.get_by_role('button', name='送出').click(); g.get_by_text('收到了').wait_for(timeout=5000); ok(sent and sent[0]['tool'] == 'shop-space-simulator' and '早午餐' not in json.dumps(sent, ensure_ascii=False), '回饋送出'); g.evaluate('MKFeedback.close()'); g.click('footer [data-a=feedback]'); ok(g.locator('textarea[name=msg]').is_visible(), '頁尾回饋'); g.evaluate('MKFeedback.close()'); shot('12-feedback')
    # 重新整理：資料保留、警語不再跳、SW、離線
    g.reload(); g.wait_for_timeout(1500); ok(not J("document.getElementById('modal').classList.contains('show')"), '警語只跳一次'); ok(J('_tool.S.items.length') == cnt, '資料保留'); ok(J("navigator.serviceWorker.ready.then(()=>caches.keys())")[0].startswith('shop-space-simulator-shell-v'), 'SW')
    g.goto(U.replace('index', 'manual')); ok(g.locator('#creator .mk-creator table').count() == 1, '手冊創作者'); ok(J('document.documentElement.scrollWidth<=innerWidth'), '手冊寬度'); cx.close()
    # 不可動到其他工具（shop-site-selector 用 sss.）的資料；v1 誤存的資料要搬走
    cx = b.new_context(); cx.route('**/*', net); g = cx.new_page(); g.on('pageerror', lambda e: errs.append('K '+str(e))); g.goto(U.replace('index', 'manual')); g.evaluate("localStorage.setItem('sss.state','{\"ctx\":{},\"sites\":[1]}');localStorage.setItem('sss.tab','area')"); g.goto(U); g.wait_for_timeout(800); ok(g.evaluate("localStorage.getItem('sss.state')") == '{"ctx":{},"sites":[1]}' and g.evaluate("Object.keys(localStorage).filter(k=>k.startsWith('sss.')).length") == 2, '不碰其他工具'); ok('使用警語' in g.inner_text('#modalBox'), '警語照常')
    g.evaluate("localStorage.setItem('sss.state',localStorage.getItem('shopspace.state').replace('早午餐咖啡店','舊版'));localStorage.removeItem('shopspace.state')"); g.reload(); g.wait_for_timeout(800); ok(g.evaluate('_tool.S.n') == '舊版' and g.evaluate("localStorage.getItem('sss.state')") is None, '舊版搬移'); cx.close()
    # 手機：觸控拖曳、不橫捲
    cx = b.new_context(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True, device_scale_factor=2); cx.route('**/*', net); g = cx.new_page(); g.on('pageerror', lambda e: errs.append('M '+str(e))); g.goto(U); g.wait_for_timeout(1500); g.tap('#modalBox [data-a=close]'); shot('09-mobile'); ok(J('document.documentElement.scrollWidth') <= 390, '手機橫捲')
    tid = J("_tool.S.items.filter(i=>i.t==='t2')[3].id"); x, y = scr(tid); g.touchscreen.tap(x, y); g.wait_for_timeout(300); ok(J('_tool.V.sel') == tid, '觸控選取'); shot('10-mobile-sel'); cdp = cx.new_cdp_session(g); ox = J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].x"); x, y = scr(tid)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y}]})
    for i in range(1, 7): cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x-i*6, 'y': y}]})
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); g.wait_for_timeout(300); ok(abs(J(f"_tool.S.items.filter(q=>q.id==='{tid}')[0].x")-ox) > .2, '觸控拖曳'); g.tap('[data-tab=check]'); g.screenshot(path=f'{shots}/11-mobile-full.png', full_page=True); ok(J('document.documentElement.scrollWidth') <= 390, '手機橫捲2'); cx.close()
    # 直接點兩下開檔案
    g = b.new_page(); g.on('pageerror', lambda e: errs.append('F '+str(e))); g.route('http*://**', lambda r: r.abort()); g.goto('file://'+root+'/index.html'); g.wait_for_timeout(1200); ok(g.evaluate('_tool.A.seats') == 24, 'file:// 開啟'); b.close()
    ok(not errs, errs)
  print(f'{n} 項通過；截圖在 {shots}')
finally: srv.kill()
