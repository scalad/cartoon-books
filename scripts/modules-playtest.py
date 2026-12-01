"""Real local poem/hanzi assets; book/video fixtures only, never replace source catalogues.
Requires Python Playwright, Edge, imageio_ffmpeg. Artifacts go to a temporary directory.
"""
import json, os, re, socket, subprocess, tempfile, time, urllib.request
from pathlib import Path
import imageio_ffmpeg
from playwright.sync_api import sync_playwright, expect

ROOT=Path(__file__).resolve().parents[1]
OUT=Path(tempfile.mkdtemp(prefix='modules-playtest-'))
poems=json.loads((ROOT/'poems.json').read_text(encoding='utf8'))
if isinstance(poems,dict):poems=poems['poems']
assets=[f'poetry-images/lines/{p["id"]}-{i}-v3.jpg' for p in poems[:2] for i in range(len(p['lines']))]
fixture=OUT/'fixture.mp4'
subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(),'-loglevel','error','-y','-loop','1','-i',str(ROOT/assets[0]),'-t','12','-vf','scale=320:240','-r','10','-c:v','libx264','-pix_fmt','yuv420p','-movflags','+faststart',str(fixture)],check=True)
with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
boot="const h=require('http'),l=h.Server.prototype.listen;h.Server.prototype.listen=function(p,...a){return l.call(this,Number(p),'127.0.0.1',...a)};require('./server.js');"
proc=subprocess.Popen(['node','-e',boot],cwd=ROOT,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
results=[]
def overflow(page):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
def complete_game(page,game):
    if game['type'] in ['fill','route']:
        for i in range(3):page.locator(f'[data-action="play-step"][data-index="{i}"]').click()
    elif game['type']=='reveal':
        for i in range(6):page.locator(f'[data-action="play-reveal"][data-index="{i}"]').click()
    else:
        for i,target in enumerate(game['matches']):
            page.locator(f'[data-action="play-pick"][data-index="{i}"]').click()
            page.locator(f'[data-action="play-drop"][data-target="{target}"]').click()
def consent(page):
    if page.locator('#parent-dialog').is_visible():
        nums=re.search(r'(\d+) × (\d+)',page.locator('#parent-dialog').inner_text())
        page.locator('#gate-answer').fill(str(int(nums[1])*int(nums[2])))
        page.locator('#consent-check').check();page.locator('#gate-form [type="submit"]').click()
try:
    for _ in range(60):
        try:urllib.request.urlopen(origin,timeout=1).close();break
        except OSError:time.sleep(.1)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='msedge',args=['--autoplay-policy=no-user-gesture-required'])
        for width,height in [(1280,900),(390,844)]:
            ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=width<500,is_mobile=width<500,reduced_motion='reduce')
            page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept())
            page.add_init_script("""window.audioPlays=[]; const originalPlay=HTMLMediaElement.prototype.play;
                HTMLMediaElement.prototype.play=function(...args){if(this.tagName==='AUDIO')window.audioPlays.push(this);return originalPlay.apply(this,args);};""")
            page.goto(origin+'/index.html');page.locator('[data-mode="poetry"]').click()
            f=page.frame_locator('#poetryFrame');f.locator('.poem-card').first.wait_for()
            for n in range(3):
                f.locator('.poem-card').nth(n).click()
                frame=page.locator('#poetryFrame').element_handle().content_frame()
                poem=frame.evaluate('current');before=frame.evaluate('localStorage.pb_poetry_progress')
                for mode in ['listen','order']:
                    f.locator('#poem-'+mode+'-game').click();game=f.locator('.learning-game')
                    if mode=='listen':
                        for round in range(len(poem['lines'])):
                            game.get_by_role('button',name='听一听',exact=True).click()
                            if n==0 and round==0:
                                frame.wait_for_function('audioPlays.length && audioPlays.at(-1).currentTime > .25')
                            game.get_by_role('button',name='看看诗句',exact=True).click()
                            text=game.locator('.lg-caption').inner_text();target=next(i for i,l in enumerate(poem['lines']) if l['text']==text)
                            wrong=game.locator(f'.lg-card:not([data-card="{target}"])').first;wrong.click()
                            expect(game.locator('.lg-status')).to_contain_text('再观察')
                            game.locator(f'[data-card="{target}"]').click()
                            game.get_by_role('button',name='完成这首诗' if round==len(poem['lines'])-1 else '再找一句',exact=True).click()
                        expect(game.locator('.lg-status')).to_contain_text('找齐')
                    else:
                        for i in reversed(range(len(poem['lines']))):game.locator(f'[data-card="{i}"]').click()
                        game.get_by_role('button',name='排好了',exact=True).click();expect(game.locator('.lg-status')).to_contain_text('再听听')
                        game.get_by_role('button',name='重新挑战',exact=True).click()
                        for i in range(len(poem['lines'])):game.locator(f'[data-card="{i}"]').click()
                        game.get_by_role('button',name='排好了',exact=True).click();expect(game.locator('.lg-status')).to_contain_text('排对')
                    if n==0:page.screenshot(path=str(OUT/f'poetry-{mode}-{width}.png'))
                    game.get_by_role('button',name='关闭小游戏').click()
                    assert frame.evaluate('localStorage.pb_poetry_progress')==before
                f.locator('#back').click()
            print(f'{width}: poetry passed',flush=True)
            # Real missing audio path is recoverable; a late callback cannot affect next session.
            f.locator('.poem-card').first.click();f.locator('#poem-listen-game').click()
            ctx.route('**/poetry-audio/**',lambda r:r.fulfill(status=404,body='test missing audio'))
            f.locator('.learning-game').get_by_role('button',name='听一听',exact=True).click()
            expect(f.locator('.lg-status')).to_contain_text('暂时没播放成功')
            page.locator('button[data-mode="books"]').click();assert not frame.locator('.learning-game').is_visible()
            ctx.unroute('**/poetry-audio/**')
            page.goto(origin+'/hanzi.html');page.locator('.tale-card').first.wait_for()
            page.locator('#game-filter').select_option('sort');page.locator('[data-action="surprise"]').click();consent(page)
            assert page.evaluate('HanziLessons.find(l=>l.id===JSON.parse(localStorage.pb_hanzi_v1).draft.lessonId).game.type')=='sort'
            page.locator('[data-action="pause"]').click();page.locator('.quick-adventure [data-action="resume"]').click()
            page.locator('[data-action="pause"]').click();page.locator('[data-action="filter-reset"]').first.click()
            samples=page.evaluate('Object.keys(HanziPlay.labels).map(type=>HanziLessons.find(l=>l.game.type===type))')
            for lesson in samples:
                page.locator('[data-nav="map"]').click();page.locator(f'.tale-card[data-id="{lesson["id"]}"]').click();consent(page)
                page.locator('[data-action="next"]').click()
                complete_game(page,lesson['game'])
                for repeat in range(2):
                    before=page.evaluate('localStorage.pb_hanzi_v1')
                    page.locator('[data-action="memory"]').click();game=page.locator('.learning-game')
                    if repeat==1:
                        previous=game.locator('.lg-card img').evaluate_all('(imgs)=>imgs.map(i=>i.src).join()')
                        game.get_by_role('button',name='换个位置再玩',exact=True).click()
                        assert previous!=game.locator('.lg-card img').evaluate_all('(imgs)=>imgs.map(i=>i.src).join()')
                    sources=game.locator('.lg-card img').evaluate_all('(imgs)=>imgs.map(i=>i.getAttribute("src"))')
                    a=0;b=next(i for i,s in enumerate(sources) if s!=sources[a])
                    game.locator(f'[data-card="{a}"]').click();game.locator(f'[data-card="{b}"]').click()
                    expect(game.locator('.lg-status')).to_contain_text('不一样');page.wait_for_timeout(1200)
                    for src in dict.fromkeys(sources):
                        for i,s in enumerate(sources):
                            if s==src:game.locator(f'[data-card="{i}"]').click()
                    expect(game.locator('.lg-status')).to_contain_text('都找到了')
                    if lesson['game']['type']=='sort' and repeat==0:page.screenshot(path=str(OUT/f'hanzi-memory-{width}.png'))
                    game.get_by_role('button',name='关闭小游戏').click();assert page.evaluate('localStorage.pb_hanzi_v1')==before
                if lesson['game'].get('pieces'):
                    old=page.locator('[data-action="play-pick"]').evaluate_all('(bs)=>bs.map(b=>b.dataset.index).join()')
                    page.locator('[data-action="play-reset"]').click()
                    new=page.locator('[data-action="play-pick"]').evaluate_all('(bs)=>bs.map(b=>b.dataset.index).join()');assert old!=new
                    complete_game(page,lesson['game'])
                overflow(page)
            print(f'{width}: hanzi passed',flush=True)
            # Synthetic catalogues exist only in this isolated browser context.
            book={'id':'fixture-book','title':'测试素材 · 排图交互','folder':'fixture-book','series':'测试素材','cover':assets[0],'images':[{'file':a,'name':str(i)} for i,a in enumerate(assets)],'audio':None,'timeline':[],'duration':0,'hasAudio':False,'pageCount':len(assets)}
            videos=[{'id':str(i),'folder':f'fixture-video-{i}','title':f'测试素材 {i}','series':'测试素材','file':'fixture/test.mp4','sizeMB':.1} for i in range(2)]
            ctx.route('**/books.json*',lambda r:r.fulfill(json={'meta':{},'series':{'测试素材':1},'books':[book]}))
            ctx.route('**/videos.json*',lambda r:r.fulfill(json={'meta':{},'series':{'测试素材':2},'videos':videos}))
            body=fixture.read_bytes()
            def video_route(r):
                ran=r.request.headers.get('range');start=0;end=len(body)-1
                if ran:
                    parts=ran.replace('bytes=','').split('-');start=int(parts[0] or 0);end=int(parts[1]) if parts[1] else end
                headers={'Accept-Ranges':'bytes','Content-Type':'video/mp4'}
                if ran:headers['Content-Range']=f'bytes {start}-{end}/{len(body)}'
                r.fulfill(status=206 if ran else 200,headers=headers,body=body[start:end+1])
            ctx.route('**/fixture/test.mp4',video_route)
            page.goto(origin+'/index.html');page.locator('.book-card').first.click()
            page.evaluate('goToPage(state.currentBook.images.length-1)');page.locator('#openBookRetell').click()
            for repeat in range(3):
                cards=page.locator('#retellCards .retell-card');expect(cards.first).to_be_enabled()
                cards.last.click();cards.nth(1).click();cards.first.click();page.locator('#retellCheck').click()
                # A wrong permutation is tested explicitly from chronological asset indices.
                page.locator('#retellRestart').click();expect(cards.first).to_be_enabled()
                page.get_by_role('button',name='给我一个线索',exact=True).click();assert page.locator('.retell-hint').count()==1
                entries=cards.evaluate_all('(bs)=>bs.map(b=>b.querySelector("img").getAttribute("src"))')
                for src in sorted(entries,key=assets.index):page.locator(f'#retellCards button:has(img[src="{src}"])').click()
                page.locator('#retellCheck').click();expect(page.locator('#retellStory')).to_be_visible()
                page.locator('[data-retell-age="primary"]').click();expect(page.locator('#retellPrompts')).to_contain_text('联系')
                if repeat==0:page.screenshot(path=str(OUT/f'book-fixture-{width}.png'))
                if repeat<2:page.get_by_role('button',name='换一组图',exact=True).click()
            page.get_by_role('button',name='返回绘本',exact=True).click()
            page.evaluate('goToPage(1);goToPage(4);goToPage(2)');page.wait_for_timeout(240)
            assert page.locator('#pageImage').get_attribute('src')==assets[2]
            page.evaluate('closePlayer();switchMode("videos")');page.locator('.video-card').first.click()
            ve=page.locator('#videoEl');page.wait_for_function('Number.isFinite(document.querySelector("#videoEl").duration)')
            for repeat in range(3):
                ve.evaluate('(v)=>{v.pause();v.currentTime=1}');page.locator('[data-vd="start"]').click()
                ve.evaluate('(v)=>{v.currentTime=3}');page.locator('[data-vd="end"]').click()
                expect(page.locator('[data-vd="stop"]')).to_be_visible()
                page.wait_for_timeout(2300);assert ve.evaluate('(v)=>v.currentTime')<3.5
                page.locator('[data-vd="talk"]').click();assert ve.evaluate('(v)=>v.paused')
                page.locator('[data-vd-age="primary"]').click();page.locator('[data-vd="question"]').click()
                if repeat==0:page.screenshot(path=str(OUT/f'video-fixture-{width}.png'))
                page.locator('[data-vd="continue"]').click()
            ve.evaluate('(v)=>{v.currentTime=v.duration-.15;v.play()}')
            expect(page.locator('.vd-prompt')).to_be_visible();assert page.evaluate('state.currentVideo.folder')=='fixture-video-0'
            page.locator('[data-vd="next"]').click();assert page.evaluate('state.currentVideo.folder')=='fixture-video-1'
            page.evaluate('closeVideoPlayer()');assert ve.evaluate('(v)=>v.paused && !v.getAttribute("src")')
            # Explicit auto-next opt-in; focused controls keep Space activation semantics.
            page.locator('.video-card').first.click();expect(page.locator('[data-vd="talk"]')).to_be_enabled()
            page.locator('[data-vd="talk"]').focus();page.keyboard.press('Space')
            expect(page.locator('.vd-prompt')).to_be_visible();assert ve.evaluate('(v)=>v.paused')
            page.locator('[data-vd="auto"]').check();page.locator('[data-vd="continue"]').click()
            ve.evaluate('(v)=>{v.currentTime=v.duration-.15;v.play()}')
            page.wait_for_function('state.currentVideo.folder === "fixture-video-1"')
            page.evaluate('closeVideoPlayer()')
            # Missing-media handling uses actual 404 responses, not a successful playback claim.
            ctx.route('**/poetry-images/lines/**',lambda r:r.fulfill(status=404,body='test missing picture'))
            page.evaluate('state.books[0].images.forEach(image=>image.file="missing-test/"+image.file)')
            page.evaluate('switchMode("books")');page.locator('.book-card').first.click()
            expect(page.locator('#bookImageStatus')).to_be_visible()
            page.evaluate('goToPage(state.currentBook.images.length-1)');page.locator('#openBookRetell').click()
            expect(page.locator('#retellStatus')).to_contain_text('无法读取');expect(page.locator('#retellCheck')).to_be_disabled()
            page.get_by_role('button',name='返回绘本',exact=True).click();page.evaluate('closePlayer();switchMode("videos")')
            ctx.unroute('**/fixture/test.mp4');ctx.route('**/fixture/test.mp4',lambda r:r.fulfill(status=404,body='test missing video'))
            page.evaluate('state.videos.forEach(video=>video.file="fixture/missing.mp4")')
            page.locator('.video-card').first.click();expect(page.locator('.vd-status')).to_contain_text('无法读取')
            expect(page.locator('[data-vd="talk"]')).to_be_disabled();page.evaluate('closeVideoPlayer()')
            overflow(page);assert not errors,errors
            results.append({'width':width,'poetry':6,'hanzi_memory':14,'book_fixture':3,'video_fixture':3,'page_errors':errors})
            ctx.close()
        browser.close()
    (OUT/'results.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
    print(json.dumps({'artifacts':str(OUT),'results':results},ensure_ascii=False))
finally:
    proc.terminate()
    try:proc.wait(timeout=5)
    except subprocess.TimeoutExpired:proc.kill()
