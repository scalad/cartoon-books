"""Complete desktop/mobile/audio playthroughs. Requires Python Playwright and Microsoft Edge."""
import json,os,socket,subprocess,tempfile,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
root=Path(__file__).resolve().parents[1]
out=Path(tempfile.mkdtemp(prefix='science-playtest-'))
manifest=json.loads((root/'science-assets/audio/manifest.json').read_text(encoding='utf8'))
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
boot="const h=require('http'),l=h.Server.prototype.listen;h.Server.prototype.listen=function(p,...a){return l.call(this,Number(p),'127.0.0.1',...a)};require('./server.js');"
proc=subprocess.Popen(['node','-e',boot],cwd=root,env={**os.environ,'PORT':str(port)},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(50):
  try:urllib.request.urlopen(origin,timeout=1).close();break
  except OSError:time.sleep(.1)
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',args=['--autoplay-policy=no-user-gesture-required'])
  page=browser.new_page(viewport={'width':1440,'height':1000})
  errors=[]
  page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/science.html')
  page.screenshot(path=str(out/'shelf.png'),full_page=True)
  for book,seq in [('shadow',[0,1,2,2,0]),('ramp',[2,0,0,2]),('float',[0,2,1,1]),('magnet',[0,1,2]),('sound',[1,0,2]),('balance',[0,1,2])]:
   page.locator('a.book[href="#'+book+'"]').click()
   page.locator('#restart').click()
   page.screenshot(path=str(out/(book+'-story.png')),full_page=True)
   page.locator('#next').click()
   expect(page.locator('#next')).to_be_disabled()
   page.locator('#choices button').nth(1).click()
   page.locator('#next').click()
   expect(page.locator('#next')).to_be_disabled()
   for i,s in enumerate(seq):
    page.locator('#settings button').nth(s).click()
    page.locator('#try').click()
    page.wait_for_function("!document.querySelector('#try').textContent.includes('正在')")
    if i==1:page.screenshot(path=str(out/(book+'-game.png')),full_page=True)
   expect(page.locator('#next')).to_be_enabled()
   page.locator('#next').click()
   page.locator('#age').select_option('primary')
   page.locator('#readPrompts').click()
   page.locator('#next').click()
   expect(page.locator('#library')).to_be_visible()
  assert not errors,errors
  (out/'round1.json').write_text(json.dumps({'browserErrors':errors,'records':page.evaluate("JSON.parse(localStorage.getItem('pb_science_v1'))")},ensure_ascii=False,indent=2),encoding='utf8')
  browser.close()
 print('round1 complete',out)

 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',args=['--autoplay-policy=no-user-gesture-required'])
  page=browser.new_page(viewport={'width':390,'height':844},has_touch=True,is_mobile=True)
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/science.html')
  page.screenshot(path=str(out/'shelf-fixed.png'),full_page=True)
  def trial(s):
   page.locator('#settings button').nth(s).click()
   page.locator('#try').click()
   page.wait_for_function("!document.querySelector('#try').textContent.includes('正在')")
  for book,seq in [('shadow',[1,2,0]),('ramp',[0,1]),('float',[2,1,1]),('magnet',[0,1,2]),('sound',[1,0,2]),('balance',[0,1,2])]:
   page.locator('a.book[href="#'+book+'"]').click()
   page.locator('#next').click();page.locator('#choices button').nth(2).click();page.locator('#next').click()
   page.locator('#settings').scroll_into_view_if_needed()
   page.screenshot(path=str(out/(book+'-mobile-start.png')))
   for s in seq:trial(s)
   expect(page.locator('#next')).to_be_enabled()
   page.screenshot(path=str(out/(book+'-mobile-done.png')),full_page=True)
   page.locator('#next').click();preschool=page.locator('#prompts').inner_text()
   page.locator('#age').select_option('primary');assert page.locator('#prompts').inner_text()!=preschool or book!='shadow'
   page.get_by_text('留下一句我的发现',exact=True).click();page.locator('#note').fill('我先试了，再讲故事。')
   page.locator('#next').click()
   assert page.evaluate('document.documentElement.scrollWidth')<=390
  page.reload();assert page.evaluate("Object.values(JSON.parse(localStorage.getItem('pb_science_v1'))).every(r=>r.completed&&r.mission===2)")
  # Cancel animation mid-flight, then revisit without counting delivery.
  page.locator('a.book[href="#ramp"]').click();page.locator('#restart').click()
  page.locator('#next').click();page.locator('#choices button').nth(0).click();page.locator('#next').click()
  page.locator('#try').click();page.locator('#back').click();page.wait_for_timeout(1700)
  assert page.evaluate("JSON.parse(localStorage.getItem('pb_science_v1')).ramp.mission")==0
  # Corrupted saved data must not break the story.
  page.evaluate("localStorage.setItem('pb_science_v1','bad json')")
  page.reload();expect(page.locator('#storageNotice')).to_be_visible()
  assert not errors,errors
  (out/'round2.json').write_text(json.dumps({'viewport':[390,844],'browserErrors':errors,'fullStories':['shadow','ramp','float','magnet','sound','balance'],'cancelAnimation':'passed','corruptedStorage':'passed'},ensure_ascii=False,indent=2),encoding='utf8')
  browser.close()
 print('round2 complete')

 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='msedge',args=['--autoplay-policy=no-user-gesture-required'])
  page=browser.new_page(viewport={'width':1440,'height':960},reduced_motion='reduce')
  errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  page.goto(origin+'/science.html')
  page.screenshot(path=str(out/'final-shelf.png'),full_page=True)
  durations=page.evaluate("""async ids=>{
   const decoded=[];
   for(const id of ids){
    const audio=new Audio('science-assets/audio/'+id+'.mp3');
    await new Promise((ok,no)=>{audio.onloadedmetadata=ok;audio.onerror=()=>no(new Error(id));});
    if(!Number.isFinite(audio.duration)||audio.duration<1)throw new Error('invalid duration '+id);
    decoded.push({id,duration:audio.duration});audio.removeAttribute('src');audio.load();
   }
   return decoded;
  }""",list(manifest['entries']))
  for book,seq in [('shadow',[2,0]),('ramp',[0,2]),('float',[2,1,1]),('magnet',[1,2]),('sound',[0,2]),('balance',[1,2])]:
   page.locator('a.book[href="#'+book+'"]').click()
   page.wait_for_function("document.querySelector('#voice').currentTime>.15")
   page.locator('#narrate').click();assert page.evaluate("document.querySelector('#voice').paused")
   held=page.evaluate("document.querySelector('#voice').currentTime")
   page.wait_for_timeout(250);assert abs(page.evaluate("document.querySelector('#voice').currentTime")-held)<.1
   page.locator('#narrate').click()
   page.wait_for_function("document.querySelector('#voice').currentTime>"+str(held+.1))
   expect(page.locator('#audioStatus')).to_contain_text('小禾正在讲故事')
   page.screenshot(path=str(out/(book+'-final-story.png')),full_page=True)
   page.locator('#next').click();page.locator('#choices button').nth(0).click();page.locator('#choices button').nth(2).click()
   page.wait_for_function("document.querySelector('#voice').currentSrc.includes('choice-2')&&!document.querySelector('#voice').paused")
   page.locator('#next').click()
   for s in seq:
    page.locator('#settings button').nth(s).click();page.locator('#try').click()
    page.wait_for_function("!document.querySelector('#try').textContent.includes('正在')")
   page.screenshot(path=str(out/(book+'-final-game.png')),full_page=True)
   expect(page.locator('#next')).to_be_enabled()
   page.locator('#next').click();page.locator('#readPrompts').click()
   page.wait_for_function("document.querySelector('#voice').currentSrc.includes('preschool')&&!document.querySelector('#voice').paused")
   page.locator('#next').click();expect(page.locator('#library')).to_be_visible();assert page.evaluate("document.querySelector('#voice').paused&&!document.querySelector('#voice').getAttribute('src')")
  # Audio failure should be recoverable, never gate progress.
  page.route('**/science-assets/audio/*',lambda route:route.abort())
  page.locator('a.book[href="#shadow"]').click()
  expect(page.locator('#audioStatus')).to_contain_text('声音暂时没播放')
  page.locator('#next').click();expect(page.locator('#prediction')).to_be_visible()
  expect(page.locator('#audioStatus')).to_contain_text('声音暂时没播放')
  page.unroute('**/science-assets/audio/*')
  page.locator('#narrate').click();page.wait_for_function("document.querySelector('#voice').currentTime>.15")
  # Saved storage unavailable: reading and playing still work.
  page.add_init_script("Storage.prototype.setItem=function(){throw new DOMException('Quota','QuotaExceededError')}")
  page.reload();page.locator('#restart').click();expect(page.locator('#storageNotice')).to_be_visible()
  page.locator('#next').click();page.locator('#choices button').nth(1).click();page.locator('#next').click()
  for s in [2,0]:
   page.locator('#settings button').nth(s).click();page.locator('#try').click()
  expect(page.locator('#next')).to_be_enabled()
  assert not errors,errors
  (out/'round3.json').write_text(json.dumps({'browserErrors':errors,'audioFiles':len(durations),'audioDurations':durations,'pauseResume':'passed','interruptAndNavigate':'passed','missingAudioRecovery':'passed','storageUnavailable':'passed','reducedMotion':'passed','fullStories':['shadow','ramp','float','magnet','sound','balance']},ensure_ascii=False,indent=2),encoding='utf8')
  browser.close()
 print('round3 complete: all narration files decoded, pause/resume/failure recovery passed')

 print("All rounds passed. Evidence:",out)
finally:
 proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
