/* Small, local-asset games. Completing one never writes mastery/assessment data. */
window.LearningGames = (() => {
    const shuffle = list => {
        const result = [...list];
        for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
        if (result.length > 1 && result.every((x,i) => x === list[i])) result.push(result.shift());
        return result;
    };
    function create() {
        const dialog = document.createElement('dialog');
        dialog.className = 'learning-game';
        dialog.setAttribute('aria-labelledby','lg-title');
        dialog.innerHTML = `<div class="lg-top"><span class="lg-progress"></span><button data-lg="close" aria-label="关闭小游戏">返回故事</button></div><h2 id="lg-title" tabindex="-1"></h2><p class="lg-help"></p><div class="lg-tools"></div><p class="lg-caption" hidden></p><div class="lg-grid"></div><p class="lg-status" role="status" aria-live="polite"></p><div class="lg-footer"></div><p class="lg-note">慢慢试，没有倒计时。小游戏不改变学习评估记录。</p>`;
        document.body.append(dialog);
        const find = selector => dialog.querySelector(selector), audio = new Audio();
        let state = null, timer = null, generation = 0, returnFocus;
        const status = message => find('.lg-status').textContent = message;
        const stop = () => { generation++; audio.pause(); audio.removeAttribute('src'); audio.load(); audio.onerror = null; clearTimeout(timer); };
        function close() { stop(); state = null; if (dialog.open) dialog.close(); }
        dialog.addEventListener('close', () => { if(dialog.open)return;stop(); state = null; returnFocus?.focus({preventScroll:true}); });
        find('[data-lg=close]').onclick = close;
        function button(text, fn, parent, primary = false) {
            const b = document.createElement('button'); b.type='button'; b.textContent=text; if(primary)b.className='lg-primary'; b.onclick=fn; parent.append(b); return b;
        }
        function open(title, help) {
            stop(); if(!dialog.open)returnFocus = document.activeElement;
            find('#lg-title').textContent=title; find('.lg-help').textContent=help;
            find('.lg-tools').replaceChildren(); find('.lg-footer').replaceChildren(); find('.lg-caption').hidden=true;
            if(!dialog.open)dialog.showModal(); find('#lg-title').focus();
        }
        function playLine(index) {
            stop(); const active=state, token=generation;
            audio.src=`poetry-audio/${active.poem.id}-${index}.m4a?v=neural-v2`;
            audio.playbackRate=.85;
            const failed=()=>{if(state===active && token===generation) status('这句朗读暂时没播放成功。可以再听，或点「看看诗句」继续。');};
            audio.onerror=failed; audio.play().catch(failed);
        }
        function picture(index, source, onClick) {
            const b=button('',onClick,find('.lg-grid'));b.className='lg-card';b.dataset.card=String(index);b.disabled=true;
            const img=document.createElement('img');img.alt='';
            img.onload=()=>{b.dataset.loaded='true';b.disabled=b.classList.contains('lg-matched')||!!state?.solved;};
            img.onerror=()=>{if(!dialog.open || !b.isConnected)return;b.dataset.failed='true';b.disabled=true;status('有一张图片没加载出来，请返回故事后重新打开小游戏。');};
            b.append(img);img.src=source;b.setAttribute('aria-label',`选择图卡 ${find('.lg-grid').children.length}`);return b;
        }
        function poem(poem,mode='listen',library=[poem]) {
            open(`${poem.title} · ${mode==='listen'?'听诗找画':'排图成诗'}`,mode==='listen'?'听一句诗，找出诗里描绘的画面。选错也可以再试。':'按原诗先后点选图卡。再点已选的图可以撤回；不确定时听一听。');
            state={poem,mode,library,round:0,solved:false,order:[],rounds:shuffle(poem.lines.map((_,i)=>i))};
            button('重新挑战',()=>poemGameRestart(),find('.lg-footer'));
            if(mode==='listen') listenRound(); else orderRound();
        }
        function poemGameRestart(){const {poem:p,mode,library}=state;poem(p,mode,library);}
        function listenRound() {
            const active=state;active.solved=false; const target=active.rounds[active.round];
            find('.lg-grid').replaceChildren();find('.lg-tools').replaceChildren();find('.lg-caption').hidden=true;
            find('.lg-progress').textContent=`听诗找画 · ${active.round+1} / ${active.rounds.length}`;
            status('点「听一听」，再选一张画。');
            button('听一听',()=>playLine(target),find('.lg-tools'),true);
            button('看看诗句',()=>{find('.lg-caption').textContent=active.poem.lines[target].text;find('.lg-caption').hidden=false;},find('.lg-tools'));
            // Same-poem paintings can be almost identical; use visibly different poems as distractors.
            const others=shuffle(active.library.filter(p=>p.id!==active.poem.id && p.lines[0].keyword!==active.poem.lines[target].keyword)).slice(0,2);
            const options=shuffle([{index:target,source:`poetry-images/lines/${active.poem.id}-${target}-v3.jpg`},...others.map((p,i)=>({index:-i-1,source:`poetry-images/lines/${p.id}-0-v3.jpg`}))]);
            for(const {index,source} of options) picture(index,source,event=>{
                if(active!==state || active.solved)return;
                if(index!==target){event.currentTarget.setAttribute('aria-pressed','true');status('再观察一下画中的景物，听听诗句里的线索。可以再选一次。');return;}
                active.solved=true;stop();find('.lg-grid').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed','false'));event.currentTarget.classList.add('lg-matched');
                find('.lg-grid').querySelectorAll('button').forEach(b=>b.disabled=true);
                status(`找到了！${active.poem.lines[index].text}——${active.poem.lines[index].meaning}`);
                button(active.round+1===active.rounds.length?'完成这首诗':'再找一句',()=>{
                    if(++active.round===active.rounds.length){status('你把诗里的画面找齐了！可以再挑战，或回到原诗跟读。');find('.lg-tools').replaceChildren();}
                    else listenRound();
                },find('.lg-tools'),true);
            });
        }
        function orderRound() {
            const active=state, indices=active.poem.lines.map((_,i)=>i);
            find('.lg-progress').textContent=`排图成诗 · ${indices.length} 幅画`;
            find('.lg-grid').replaceChildren(); status('先点开头的画，再点后面的画。');
            button('听听下一句',()=>playLine(Math.min(active.order.length,indices.length-1)),find('.lg-tools'),true);
            button('看看诗句',()=>{find('.lg-caption').textContent=active.poem.lines[Math.min(active.order.length,indices.length-1)].text;find('.lg-caption').hidden=false;},find('.lg-tools'));
            const update=()=>{find('.lg-grid').querySelectorAll('button').forEach(b=>{const index=Number(b.dataset.card),pos=active.order.indexOf(index);b.setAttribute('aria-pressed',String(pos>=0));b.querySelector('span').textContent=`${pos<0?'点选':pos+1} · ${active.poem.lines[index].keyword}`;});};
            for(const index of shuffle(indices)) {
                const b=picture(index,`poetry-images/lines/${active.poem.id}-${index}-v3.jpg`,()=>{
                    if(active.solved)return; const at=active.order.indexOf(index);if(at<0)active.order.push(index);else active.order.splice(at,1);
                    find('.lg-caption').hidden=true;update();status(`已排 ${active.order.length} / ${indices.length} 幅画`);
                });b.append(document.createElement('span'));
            }
            update();
            button('排好了',()=>{
                if(active.solved)return;
                if(active.order.length!==indices.length){status('还有图卡没排进去，点选剩下的画吧。');return;}
                const wrong=active.order.findIndex((v,i)=>v!==i);
                if(wrong>=0){status(`前 ${wrong} 幅已经排对了。再听听第 ${wrong+1} 句，把后面的顺序调一调。`);playLine(wrong);return;}
                active.solved=true;stop();const grid=find('.lg-grid');indices.forEach(i=>grid.append(grid.querySelector(`[data-card="${i}"]`)));
                grid.querySelectorAll('button').forEach(b=>b.disabled=true);status('排对啦！沿着这些画，试着把整首诗念出来。');find('.lg-tools').replaceChildren();
            },find('.lg-tools'),true);
        }
        function memory(lesson) {
            open(`${lesson.char} · 记忆寻宝`,'翻开两张图，找到一样的画面。记住它们的位置，把同样的图配成一对。');
            const deck=shuffle(state?.lesson===lesson ? state.deck : [0,1,2,0,1,2]);state={lesson,deck,flipped:[],matched:new Set(),turns:0,locked:false};const active=state;
            find('.lg-progress').textContent='已找到 0 / 3 对';find('.lg-grid').replaceChildren();status('翻一张图，看看汉字藏在哪个生活场景里。');
            const paint=()=>{find('.lg-grid').querySelectorAll('button').forEach((b,i)=>{const show=active.flipped.includes(i)||active.matched.has(i);b.querySelector('img').hidden=!show;b.querySelector('strong').hidden=show;b.classList.toggle('lg-matched',active.matched.has(i));b.disabled=active.matched.has(i)||b.dataset.loaded!=='true'||b.dataset.failed==='true';b.setAttribute('aria-label',show?`${lesson.contexts[deck[i]].label}，已翻开`:`图卡 ${i+1}，未翻开`);});};
            deck.forEach((variant,i)=>{
                const source=lesson.contexts[variant].image || `hanzi-images/realistic-v1/${lesson.id}-${variant}.jpg`;
                const b=picture(i,source,()=>{
                    if(active!==state||active.locked||active.flipped.includes(i)||active.matched.has(i))return;
                    active.flipped.push(i);paint();
                    if(active.flipped.length<2){status(`${lesson.contexts[variant].label}。它的伙伴在哪里？`);return;}
                    active.turns++;const[a,b]=active.flipped;
                    if(deck[a]===deck[b]){active.matched.add(a);active.matched.add(b);active.flipped=[];paint();find('.lg-progress').textContent=`已找到 ${active.matched.size/2} / 3 对`;status(active.matched.size===6?`都找到了！用了 ${active.turns} 次配对。指着喜欢的画，说一句带“${lesson.char}”的话吧。`:'找到一对！还记得其他图在哪儿吗？');}
                    else{active.locked=true;status('这两张不一样，记住位置再试试。');timer=setTimeout(()=>{if(state!==active)return;active.flipped=[];active.locked=false;paint();status('再翻两张，找找它们的伙伴。');},1100);}
                });b.classList.add('lg-memory');const cover=document.createElement('strong');cover.textContent=lesson.char;b.append(cover);
            });paint();button('换个位置再玩',()=>memory(lesson),find('.lg-footer'),true);
        }
        document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
        return {poem,memory,close};
    }
    return {create};
})();
