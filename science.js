'use strict';
(() => {
 const $=id=>document.getElementById(id),key='pb_science_v1',voice=$('voice');
 let records={},current=null,step=0,value=0,running=false,animation=0,progress=0;
 let audioToken=0,queue=[],paused=false;
 let libraryScrollY=0;const pageScroll={};
 document.addEventListener('click',event=>{if(event.isTrusted&&window.parent!==window&&window.parent.enterDefaultFullscreen)window.parent.enterDefaultFullscreen();},{capture:true,once:true});
 let playMode='story',challengeTarget=-1,challengeSolved=false,challengeCount=0,dragging=false;
 let soundContext=null;const notes=new Set();
 try {
  const parsed=JSON.parse(localStorage.getItem(key)||'{}');
  for(const b of ScienceBooks){
   const e=parsed?.[b.id];if(!e||typeof e!=='object')continue;
   records[b.id]={guess:Number.isInteger(e.guess)&&e.guess>=0&&e.guess<3?e.guess:null,trials:Array.isArray(e.trials)?[...new Set(e.trials.filter(n=>Number.isInteger(n)&&n>=0&&n<3))]:[],note:typeof e.note==='string'?e.note.slice(0,400):'',completed:e.completed===true,mission:Number.isInteger(e.mission)&&e.mission>=0&&e.mission<=2?e.mission:0};
  }
 }catch{$('storageNotice').hidden=false;}
 function save(){try{localStorage.setItem(key,JSON.stringify(records));}catch{$('storageNotice').hidden=false;}}
 function report(id){try{if(window.parent!==window&&window.parent.embeddedOpened)window.parent.embeddedOpened('science',id);}catch{}}
 try{const theme=localStorage.getItem('pb_theme');if(theme==='dark'||theme==='sepia')document.body.dataset.theme=theme;}catch{}
 function record(){return records[current.id]||(records[current.id]={guess:null,trials:[],note:'',completed:false,mission:0});}
 function audioUI(active){
  $('reader').classList.toggle('speaking',active);
  $('narrate').textContent=active?'Ⅱ 暂停朗读':paused?'▶ 继续听':'▶ 再听一遍';
  $('narrate').setAttribute('aria-label',active?'暂停朗读':paused?'继续朗读':'朗读这一页');
 }
 function stopAudio(){
  audioToken++;queue=[];paused=false;voice.onended=null;voice.onerror=null;voice.pause();voice.removeAttribute('src');voice.load();audioUI(false);$('audioStatus').textContent='';
 }
 function speak(ids){
  stopAudio();if(!current)return;
  const token=audioToken;queue=ids.map(id=>'science-assets/audio/'+(id.startsWith('shared-')?id:current.id+'-'+id)+'.mp3');
  function failed(){if(token!==audioToken)return;queue=[];voice.onended=null;voice.onerror=null;voice.pause();paused=false;audioUI(false);$('audioStatus').textContent='声音暂时没播放，点“再听一遍”重试。也可以看图继续玩。';}
  function next(){
   if(token!==audioToken)return;
   if(!queue.length){audioUI(false);$('audioStatus').textContent='听完了，轮到你啦。';return;}
   voice.src=queue.shift();voice.onerror=failed;voice.onended=next;
   voice.play().then(()=>{if(token!==audioToken||paused)return;audioUI(true);$('audioStatus').textContent='小禾正在讲故事…';}).catch(error=>{if(error.name==='AbortError'&&paused)return;failed();});
  }
  next();
 }
 function stopAnimation(){cancelAnimationFrame(animation);animation=0;running=false;dragging=false;for(const note of notes){try{note.stop();}catch{}}notes.clear();}
 function stop(){stopAnimation();stopAudio();}
 function draw(){
  if(!current)return;
  const sceneMission=playMode==='story'?record().mission:current.id==='shadow'&&challengeTarget===0?1:0;
  drawScienceScene($('scene'),current,value,progress,sceneMission,playMode==='story'&&record().mission===2);
 }
 function playNote(setting){
  try{
   soundContext = soundContext || new (window.AudioContext||window.webkitAudioContext)();
   const token=audioToken;
   soundContext.resume().then(()=>{
    if(token!==audioToken||!current||current.id!=='sound'||!running)return;
    const note=soundContext.createOscillator(),gain=soundContext.createGain(),now=soundContext.currentTime;
    note.type='triangle';note.frequency.value=[220,330,440][setting];
    gain.gain.setValueAtTime(0,now);gain.gain.linearRampToValueAtTime(.09,now+.015);gain.gain.exponentialRampToValueAtTime(.001,now+.85);
    note.connect(gain);gain.connect(soundContext.destination);notes.add(note);
    note.onended=()=>{notes.delete(note);note.disconnect();gain.disconnect();};note.start(now);note.stop(now+.9);
   }).catch(()=>{$('result').textContent='乐器声音暂时没播放，可以观察弦的变化，或再拨一次。';});
  }catch{$('result').textContent='浏览器暂不支持乐器声音，可以观察弦的变化。';}
 }
 function description(s){
  if(current.id==='shadow')return ['靠近屏幕：影子小。','站在中间：影子大一些。','靠近灯：影子最大。'][s];
  if(current.id==='ramp')return current.settings[s]+'：模型用时约 '+travelTime(s).toFixed(1)+' 秒。';
  if(current.id==='float')return ['空船：浮得高。','两件行李：浮得低一些，顺利送到。','四件行李：超载进水，捞回后重新分批装。'][s];
  return current.settings[s]+'：'+current.results[s];
 }
 function travelTime(s){return Math.sqrt(4/(9.81*Math.sin([12,25,40][s]*Math.PI/180)));}
 function list(id,items){const node=$(id);node.textContent='';node.append(...items.map(t=>{const li=document.createElement('li');li.textContent=t;return li;}));}
 function update(){
  const r=record(),done=r.mission===2,locked=done&&playMode==='story';
  $('next').disabled=running||(step===1&&r.guess===null)||(step===2&&!done);
  $('try').disabled=running||locked;
  $('try').textContent=locked?'任务完成 ✓':running?'仔细看，正在变化…':current.action+' →';
  $('mission').textContent=playMode==='free'?'你来决定，想怎么试就怎么试':playMode==='challenge'?(challengeSolved?'发现了！再抽一张，换个办法试试。':current.challenges[challengeTarget]):done?current.success:current.goals[r.mission];
  $('missionLabel').textContent=playMode==='free'?'自由实验':playMode==='challenge'?'发现卡 · 已完成 '+challengeCount+' 张':done?'发现收好啦':'故事任务 · '+(r.mission+1)+' / 2';
  document.querySelector('.mission').classList.toggle('done',playMode==='story'?done:challengeSolved);
  $('delivery').textContent=playMode!=='story'?(playMode==='free'?'自由实验':'发现卡'):current.id==='float'?'已送到 '+r.mission*2+' / 4 件':'已完成 '+r.mission+' / 2';
  [...$('settings').children].forEach((b,i)=>{b.disabled=(running&&!(current.id==='sound'&&playMode==='free'))||locked||(playMode==='story'&&current.id==='float'&&r.mission===1&&i===2);b.setAttribute('aria-pressed',String(i===value));});
  $('hint').disabled=running;
  $('playMore').hidden=step!==2||!done;
  $('freePlay').disabled=running;$('challenge').disabled=running;
  $('freePlay').setAttribute('aria-pressed',String(playMode==='free'));
  $('challenge').setAttribute('aria-pressed',String(playMode==='challenge'));
  $('scene').dataset.mode=playMode;$('scene').dataset.setting=String(value);
  list('observations',r.trials.map(description));
  $('scene').setAttribute('aria-label',current.title+'。'+(done?current.success:current.goals[r.mission])+'。当前选择：'+current.settings[value]+(progress===1?'。'+description(value):''));
 }
 function prompts(){list('prompts',current[$('age').value]);}
 function render(autoplay=true){
  stop();$('library').hidden=true;$('reader').hidden=false;
  $('reader').querySelectorAll('details').forEach(d=>d.open=false);
  document.body.classList.toggle('playing',step===2);
  document.title=current.title+' · 小小物理学家';
  $('storyTitle').textContent=current.title;$('position').textContent=['① 故事','② 猜想','③ 动手','④ 发现'].map((s,i)=>i===step?'● '+s.slice(2):'○').join('  ');
  $('chapter').textContent=['翻开故事','先猜一猜','故事由你来推动','把发现讲出来'][step];
  $('narrative').textContent=current.pages[step];
  $('illustration').src='science-assets/'+current.id+'.jpg';
  $('illustration').alt=current.alt||{shadow:'小禾在温暖的阁楼里演纸兔子影子戏，大兔子的影子伸向月亮。',ramp:'小禾在花园里用木板搭滑道，给狐狸的小屋送礼物。',float:'小禾坐在浅水盆旁，给橙色小船装行李，小兔和狐狸在岸边等候。'}[current.id];
  $('illustration').hidden=step===2;$('playground').hidden=step!==2;
  $('sceneCaption').textContent=step===2?current.topic+' · '+(current.id==='sound'?'音高示意，动画放慢显示':current.id==='ramp'?'同一滑道，忽略摩擦':'动手找答案'):current.topic+' · 小禾的发现故事';
  $('interaction').textContent=current.interaction;
  $('prediction').hidden=step!==1;$('lab').hidden=step!==2;$('reflection').hidden=step!==3;
  $('previous').disabled=step===0;$('next').textContent=['一起猜一猜 →','去试试看 →','讲讲我的发现 →','收好发现，回书架'][step];
  $('feedback').textContent=step===1&&record().guess!==null?'你的猜想已经记好，去试试看吧。':step===2?'先完成故事任务，再讲讲你的发现。':'';
  const choicesNode=$('choices');choicesNode.textContent='';choicesNode.append(...current.choices.map((choice,i)=>{
   const b=document.createElement('button'),icon=document.createElement('span'),text=document.createElement('span');icon.className='choice-icon';icon.textContent=current.choiceIcons[i];icon.setAttribute('aria-hidden','true');text.textContent=choice;b.append(icon,text);
   b.setAttribute('aria-pressed',String(record().guess===i));b.onclick=()=>{record().guess=i;save();[...$('choices').children].forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));$('feedback').textContent='你的猜想已经记好，去试试看吧。';update();speak(['choice-'+i]);};return b;
  }));
  const settingsNode=$('settings');settingsNode.textContent='';settingsNode.append(...current.settings.map((s,i)=>{
   const b=document.createElement('button'),icon=document.createElement('span'),name=document.createElement('span');icon.className='setting-icon';icon.textContent=current.symbols[i];icon.setAttribute('aria-hidden','true');name.textContent=s;b.append(icon,name);
   b.onclick=()=>selectSetting(i);return b;
  }));
  $('controlHint').textContent=current.controlHint;
  $('result').textContent='';$('note').value=record().note;prompts();list('reviewObservations',record().trials.map(description));
  $('offline').textContent=current.offline;$('explanation').textContent=current.explanation;$('source').href=current.source;
  if(step===3&&record().guess!==null)$('feedback').textContent='你原来猜“'+current.choices[record().guess]+'”。现在，你有什么新发现？';
  progress=0;update();draw();
  if(autoplay)speak(['page-'+step]);
 }
 function library(){
  stop();current=null;document.body.classList.remove('playing');$('reader').hidden=true;$('library').hidden=false;document.title='小小物理学家 · 阅读世界';
  $('collection').textContent='发现书架 · '+ScienceBooks.length+' 个故事 · 已收好 '+ScienceBooks.filter(b=>records[b.id]?.completed).length+' 个发现';
  const booksNode=$('books');booksNode.textContent='';booksNode.append(...ScienceBooks.map(b=>{
   const card=document.createElement('a');card.className='book';card.href='#'+b.id;
   const img=document.createElement('img');img.src='science-assets/'+b.id+'.jpg';img.alt='';img.width=1536;img.height=1024;img.loading='lazy';
   const copy=document.createElement('div');copy.className='book-copy';
   const topic=document.createElement('p');topic.className='kicker';topic.textContent=b.topic+' / 听 · 玩 · 讲';
   const title=document.createElement('h2');title.textContent=b.title;
   const desc=document.createElement('p');desc.textContent=b.invitation;
   const action=document.createElement('strong');action.textContent=records[b.id]?.completed?'✦ 已收好发现 · 再读一遍 →':'▶ 听故事，开始冒险 →';
   copy.append(topic,title,desc,action);card.append(img,copy);return card;
  }));
  requestAnimationFrame(()=>window.scrollTo(0,libraryScrollY));
 }
 function route(){const b=ScienceBooks.find(b=>'#'+b.id===location.hash);report(b?b.id:null);if(!b){library();return;}if(!current)libraryScrollY=window.scrollY;if(window.parent!==window&&window.parent.enterDefaultFullscreen)window.parent.enterDefaultFullscreen();current=b;step=0;value=0;playMode='story';challengeTarget=-1;challengeCount=0;challengeSolved=false;render();$('storyTitle').focus({preventScroll:true});window.scrollTo(0,0);}
 $('try').onclick=()=>{
  if(running||(record().mission===2&&playMode==='story'))return;
  stopAudio();stopAnimation();running=true;progress=0;update();
  $('result').textContent=current.id==='ramp'?'看快递滑块，自己滑下去啦…':'仔细看，发生了什么？';
  const id=current.id,s=value,start=performance.now(),old=record().mission;
  const duration=id==='ramp'?travelTime(s)*1000:id==='float'?1700:id==='sound'?1200:850;
  if(id==='sound')playNote(s);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  function tick(now){
   if(!current||current.id!==id||step!==2)return;
   const t=reduced&&id!=='sound'?1:Math.min(1,(now-start)/duration);progress=reduced?1:id==='ramp'?t*t:id==='float'&&s===2?Math.min(1,t/.75):t;draw();
   if(t<1){animation=requestAnimationFrame(tick);return;}
   stopAnimation();
   const r=record();if(!r.trials.includes(s))r.trials.push(s);
   if(playMode!=='story'){
    if(playMode==='challenge'&&s===challengeTarget&&!challengeSolved){challengeSolved=true;challengeCount++;}
    save();update();
    $('result').textContent=current.results[s]+(playMode==='challenge'?(challengeSolved?' 发现卡完成啦！可以再抽一张。':' 再比较一个设置，看看有什么不同。'):'');
    if(id==='float'){value=0;progress=0;update();}draw();
    if(!(id==='sound'&&playMode==='free'))speak(['result-'+s,...(playMode==='challenge'&&challengeSolved?['shared-challenge-win']:[])]);return;
   }
   const achieved=current.solutions[old].includes(s);
   if(achieved)r.mission++;
   save();update();
   const done=r.mission===2,advanced=r.mission!==old;
   $('result').textContent=done?current.success:current.results[s]+(advanced?' '+current.goals[r.mission]:'');
   if(id==='float'&&(advanced||s===2)){value=0;progress=0;update();}draw();
   if(done){$('feedback').textContent='任务完成！也可以从头玩，试试别的办法。';speak(['success']);}
   else if(advanced)speak(['result-'+s,'goal-'+r.mission]);
   else speak(['result-'+s,'goal-'+r.mission]);
  }
  animation=requestAnimationFrame(tick);
 };
 $('narrate').onclick=()=>{
  if(!voice.paused){voice.pause();paused=true;audioUI(false);$('audioStatus').textContent='暂停了。点“继续听”接着讲。';}
  else if(paused){paused=false;const token=audioToken;voice.play().then(()=>{if(token===audioToken){audioUI(true);$('audioStatus').textContent='小禾正在讲故事…';}}).catch(()=>{if(token===audioToken){voice.pause();audioUI(false);$('audioStatus').textContent='声音暂时没播放，点“再听一遍”重试。';}});}
  else speak(['page-'+step]);
 };
 $('hint').onclick=()=>speak([playMode==='challenge'?'challenge-'+challengeTarget:playMode==='free'?'touch':record().mission===2?'success':'goal-'+record().mission]);
 $('touchHelp').onclick=()=>speak(['touch']);
 function selectSetting(i,announce=true){
  if(!current||step!==2||$('settings').children[i]?.disabled)return;
  if(running){if(current.id==='sound'&&playMode==='free')stopAnimation();else return;}
  value=i;progress=0;draw();update();$('result').textContent=current.settings[i]+'，点“'+current.action+'”看看。';
  if(current.id==='sound'&&playMode==='free'){$('try').click();return;}
  if(announce)speak(['setting-'+i]);
 }
 $('freePlay').onclick=()=>{
  if(running)return;playMode='free';challengeSolved=false;progress=0;value=0;update();draw();
  $('result').textContent='实验台交给你啦！试过的设置会记进观察手账。';$('feedback').textContent='随时可以讲讲发现，或者抽一张新任务。';speak(['touch']);
 };
 $('challenge').onclick=()=>{
  if(running)return;const pool=[0,1,2].filter(n=>n!==challengeTarget);challengeTarget=pool[Math.floor(Math.random()*pool.length)];
  playMode='challenge';challengeSolved=false;progress=0;value=0;update();draw();
  $('result').textContent='先听任务，再选择你想试的办法。';$('feedback').textContent='任务不限时，试错也会有新发现。';speak(['challenge-'+challengeTarget]);
 };
 function point(event){const box=$('scene').getBoundingClientRect();return {x:(event.clientX-box.left)*900/box.width,y:(event.clientY-box.top)*600/box.height};}
 function chooseAt(p,announce){
  if(current.id==='shadow')selectSetting(p.x>465?0:p.x>355?1:2,announce);
  else if(current.id==='ramp')selectSetting(p.y>280?0:p.y>170?1:2,announce);
  else if(current.id==='balance')selectSetting(p.x<600?0:p.x<700?1:2,announce);
 }
 $('scene').onpointerdown=event=>{
  if(current?.id==='sound'&&playMode==='free'&&running){stopAnimation();update();}
  if(running||step!==2||(record().mission===2&&playMode==='story'))return;
  const p=point(event),id=current.id;
  if((id==='shadow'&&p.x>170&&p.x<595&&p.y>240&&p.y<530)||(id==='ramp'&&p.x<350&&p.y>60&&p.y<460)||(id==='balance'&&p.x>490&&p.y>170&&p.y<440)){
   dragging=true;stopAudio();$('scene').setPointerCapture(event.pointerId);chooseAt(p,false);event.preventDefault();
  }else if(id==='magnet'&&p.y>340&&p.y<500)selectSetting(Math.max(0,Math.min(2,Math.round((p.x-240)/210))));
  else if(id==='float'&&p.x<340&&p.y>475)selectSetting(value===0?1:2);
  else if(id==='float'&&p.x>150&&p.x<740&&p.y>220&&p.y<470)selectSetting(0);
  else if(id==='sound'&&p.x>170&&p.x<740&&p.y>240&&p.y<390)$('try').click();
 };
 $('scene').onpointermove=event=>{if(dragging&&current){chooseAt(point(event),false);event.preventDefault();}};
 $('scene').onpointerup=event=>{if(dragging){dragging=false;try{$('scene').releasePointerCapture(event.pointerId);}catch{}speak(['setting-'+value]);}};
 $('scene').onpointercancel=()=>{dragging=false;};
 $('readPrompts').onclick=()=>speak([$('age').value]);
 $('next').onclick=()=>{
  if($('next').disabled)return;
  if(step===3){record().completed=true;save();location.hash='';return;}
  pageScroll[current.id+'-'+step]=window.scrollY;
  step++;render();$('storyTitle').focus({preventScroll:true});window.scrollTo(0,0);
 };
 $('previous').onclick=()=>{if(step>0){pageScroll[current.id+'-'+step]=window.scrollY;step--;render();$('storyTitle').focus({preventScroll:true});requestAnimationFrame(()=>window.scrollTo(0,pageScroll[current.id+'-'+step]||0));}};
 $('back').onclick=()=>{location.hash='';};
 $('restart').onclick=()=>{const old=record();records[current.id]={guess:null,trials:[],note:old.note,completed:old.completed,mission:0};step=0;value=0;playMode='story';challengeTarget=-1;challengeCount=0;challengeSolved=false;save();render();window.scrollTo(0,0);};
 $('age').onchange=()=>{if(current){prompts();if(step===3)speak([$('age').value]);}};
 $('note').oninput=()=>{record().note=$('note').value;save();};
 window.addEventListener('hashchange',route);window.addEventListener('pagehide',stop);
 if(window.top!==window.self){
  document.documentElement.classList.add('embedded');
  window.ScienceApp={home(){location.hash='';},leave:stop,
   catalog:()=>ScienceBooks.map(b=>({id:b.id,title:b.title,meta:b.topic})),
   open(id){location.hash=id;}};
  document.addEventListener('keydown',e=>{if(!e.repeat&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&(e.key==='f'||e.key==='F')&&!e.target.matches('input,textarea,select')&&window.parent.togglePoetryFullscreen){e.preventDefault();window.parent.togglePoetryFullscreen();}});
 }
 window.addEventListener('pageshow',event=>{if(event.persisted&&current)render(false);});
 window.addEventListener('scienceartready',draw);
 document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAudio();stopAnimation();if(current){update();draw();}}});
 route();
})();
