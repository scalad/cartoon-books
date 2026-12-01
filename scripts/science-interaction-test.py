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
  results=[]
  for width,height in [(1440,1000),(390,844),(820,1000)]:
   mobile=width<850
   context=browser.new_context(viewport={'width':width,'height':height},has_touch=mobile,is_mobile=mobile,reduced_motion='reduce')
   page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script("""window.playedNotes=[];window.activeNotes=0;
    const original=AudioContext.prototype.createOscillator;
    AudioContext.prototype.createOscillator=function(){
     const node=original.call(this),start=node.start.bind(node),analyser=this.createAnalyser();
     node.connect(analyser);const sink=this.createGain();sink.gain.value=0;analyser.connect(sink);sink.connect(this.destination);window.noteAnalyser=analyser;
     node.start=function(...args){window.playedNotes.push(node.frequency.value);window.activeNotes++;start(...args);};
     node.addEventListener('ended',()=>window.activeNotes--);return node;
    };""")
   page.goto(origin+'/science.html')
   page.evaluate("""()=>{const records={};for(const b of ScienceBooks)records[b.id]={guess:0,trials:[],note:'',completed:true,mission:2};localStorage.setItem('pb_science_v1',JSON.stringify(records));}""")
   page.reload()
   cdp=context.new_cdp_session(page)
   def xy(x,y):
    page.locator('#scene').scroll_into_view_if_needed()
    b=page.locator('#scene').bounding_box()
    return b['x']+x*b['width']/900,b['y']+y*b['height']/600
   def tap(x,y):
    px,py=xy(x,y)
    if mobile:page.touchscreen.tap(px,py)
    else:page.mouse.click(px,py)
   def drag(x,y,ex,ey):
    px,py=xy(x,y);qx,qy=xy(ex,ey)
    if mobile:
     cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':px,'y':py}]})
     cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':qx,'y':qy}]})
     cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:
     page.mouse.move(px,py);page.mouse.down();page.mouse.move(qx,qy,steps=5);page.mouse.up()
   def settled():page.wait_for_function("!document.querySelector('#try').textContent.includes('正在')")
   def trial(s):
    page.locator('#settings button').nth(s).click();page.locator('#try').click();settled()
   for book in ['shadow','ramp','float','magnet','sound','balance']:
    page.locator('a.book[href="#'+book+'"]').click()
    page.locator('#next').click();page.locator('#next').click()
    expect(page.locator('#playMore')).to_be_visible()
    page.locator('#freePlay').click()
    if book=='shadow':drag(525,390,305,390);expect(page.locator('#settings button').nth(2)).to_have_attribute('aria-pressed','true')
    elif book=='ramp':drag(156,332,267,106);expect(page.locator('#settings button').nth(2)).to_have_attribute('aria-pressed','true')
    elif book=='balance':drag(550,310,650,310);expect(page.locator('#settings button').nth(1)).to_have_attribute('aria-pressed','true')
    elif book=='magnet':tap(660,402);expect(page.locator('#settings button').nth(2)).to_have_attribute('aria-pressed','true')
    elif book=='float':
     tap(160,528);expect(page.locator('#settings button').nth(1)).to_have_attribute('aria-pressed','true')
     tap(160,528);expect(page.locator('#settings button').nth(2)).to_have_attribute('aria-pressed','true')
     tap(280,310);expect(page.locator('#settings button').nth(0)).to_have_attribute('aria-pressed','true')
    else:
     for s in [0,1,2,0]:
      page.locator('#settings button').nth(s).click();page.wait_for_timeout(60)
      page.wait_for_function("(()=>{if(!window.noteAnalyser)return false;const a=new Float32Array(2048);window.noteAnalyser.getFloatTimeDomainData(a);return a.some(v=>Math.abs(v)>.01)})()",timeout=5000)
     settled()
     assert page.evaluate("window.playedNotes.slice(-4)")==[220,330,440,220]
     assert page.evaluate("document.querySelector('#voice').paused")
    if book!='sound':page.locator('#try').click();settled()
    page.screenshot(path=str(out/(book+'-free-'+str(width)+'.png')))
    expect(page.locator('#next')).to_be_enabled()
    previous=None
    for n in range(3):
     page.locator('#challenge').click()
     title=page.locator('#mission').inner_text()
     target=page.evaluate("(title)=>ScienceBooks.find(b=>'#'+b.id===location.hash).challenges.indexOf(title)",title)
     assert target in [0,1,2] and target!=previous
     trial((target+1)%3)
     expect(page.locator('#missionLabel')).to_contain_text('已完成 '+str(n)+' 张')
     trial(target)
     expect(page.locator('#missionLabel')).to_contain_text('已完成 '+str(n+1)+' 张')
     trial(target)
     expect(page.locator('#missionLabel')).to_contain_text('已完成 '+str(n+1)+' 张')
     previous=target
    assert page.evaluate('document.documentElement.scrollWidth')<=width
    page.locator('#next').click();page.locator('#next').click()
    expect(page.locator('#library')).to_be_visible()
    page.wait_for_timeout(30)
    assert page.evaluate('window.activeNotes')==0
    results.append({'book':book,'width':width,'gestures':'passed','freePlay':'passed','challengeCards':3,'wrongAttempts':'passed','duplicateCompletion':'passed'})
   assert not errors,errors
   context.close()
  browser.close()
 (out/'interaction.json').write_text(json.dumps({'results':results,'instrumentFrequencies':[220,330,440],'audioWaveform':'nonzero','browserErrors':[]},ensure_ascii=False,indent=2),encoding='utf8')
 print('Interaction checks passed:',out)

finally:
 proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
