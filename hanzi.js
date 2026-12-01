'use strict';
(() => {
    const C = window.HanziCore, lessons = window.HanziLessons, art = window.HanziArt, play = window.HanziPlay;
    const categories = ['自然探索','花园种植','动物朋友','身体感官','温暖的家','美味厨房','出行交通','海边发现','创作工坊','社区游玩'];
    let sceneFilter = 'all', gameFilter = 'all', search = '';
    const $ = id => document.getElementById(id);
    const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
    const speaker = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4ZM17 8q5 4 0 8m3-11q8 7 0 14" stroke-linejoin="round" stroke-linecap="round"/></svg>';
    let data = C.createState(), page = 'map', parentAccess = false, noticeTimer, speechToken = 0, speaking = false;
    let gateAction = null, gateAnswer = 0, activeAudio = null, storageSnapshot = null;
    const byId = id => lessons.find(lesson => lesson.id === id);
    const discovery = LearningGames.create();
    let lastSurprise = '';
    try { storageSnapshot = localStorage.getItem(C.STORAGE_KEY); data = C.parseState(storageSnapshot, lessons); }
    catch { storageWarning(); }
    try { document.body.dataset.theme = localStorage.getItem('pb_theme') || 'light'; } catch {}
    function storageWarning() {
        $('storage-warning').hidden = false;
        $('storage-warning').textContent = '当前浏览器无法保存记录。可以继续体验，但关闭页面后进度可能丢失；请检查浏览器存储设置。';
    }
    function syncStorage() {
        try {
            const latest = localStorage.getItem(C.STORAGE_KEY);
            if (latest === storageSnapshot) return true;
            stopAudio();
            storageSnapshot = latest;
            data = C.parseState(latest,lessons);
            parentAccess = false;
            gateAction = null;
            if ($('parent-dialog').open) $('parent-dialog').close();
            navigate('map',false);
            notify('另一页面已更新或删除记录，这里已同步。');
            return false;
        } catch { storageWarning(); return true; }
    }
    function save() {
        if (!syncStorage()) return false;
        try {
            const next = JSON.stringify(data);
            localStorage.setItem(C.STORAGE_KEY,next);
            storageSnapshot = next;
        } catch { storageWarning(); }
        return true;
    }
    function notify(text) {
        $('notice').textContent = text;
        $('notice').hidden = false;
        clearTimeout(noticeTimer);
        noticeTimer = setTimeout(() => { $('notice').hidden = true; }, 4200);
    }
    function audioStatus(text) {
        if ($('story-audio-status')) $('story-audio-status').textContent = text;
    }
    function stopAudio() {
        discovery.close();
        speechToken++;
        if (activeAudio) {
            activeAudio.onended = null;
            activeAudio.onerror = null;
            activeAudio.pause();
            activeAudio.removeAttribute('src');
            activeAudio.load();
            activeAudio = null;
        }
        speaking = false;
        audioStatus('');
    }
    function speak(text, onHeard) {
        stopAudio();
        const src = window.HanziAudioSources?.[text];
        if (!src) { notify('这段朗读文件未就绪，请刷新后重试。'); return; }
        if (!data.sound) {
            data.sound = true;
            if (data.consent && !save()) return;
            soundButton();
        }
        const token = speechToken, audio = new Audio(src);
        activeAudio = audio;
        speaking = true;
        audioStatus('正在朗读…');
        audio.onended = () => {
            if (token !== speechToken) return;
            speaking = false;
            activeAudio = null;
            audioStatus('朗读结束，可以再听一遍');
            onHeard?.();
        };
        const failed = () => {
            if (token !== speechToken || activeAudio !== audio) return;
            stopAudio();
            audioStatus('播放失败，请点击朗读重试');
            notify('朗读未能播放，请检查连接后重试，或请大人陪读。');
        };
        audio.onerror = failed;
        try { const result = audio.play(); if (result?.catch) result.catch(failed); }
        catch { failed(); }
    }
    function soundButton() {
        $('sound-toggle').innerHTML = data.sound ? speaker : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4ZM17 9l5 6m0-6-5 6"/></svg>';
        $('sound-toggle').setAttribute('aria-pressed', String(data.sound));
        $('sound-toggle').setAttribute('aria-label', data.sound ? '关闭朗读' : '打开朗读');
    }
    const pageScroll = {};
    document.addEventListener('click',event=>{
        if(event.isTrusted&&window.parent!==window&&window.parent.enterDefaultFullscreen)window.parent.enterDefaultFullscreen();
    },{capture:true,once:true});
    let storyReturnPage = 'map', storyOpener = null;
    function navigate(next, focus = true) {
        const previous = page, dialog = $('story-dialog');
        if (previous !== 'story') pageScroll[previous] = window.scrollY;
        stopAudio();
        if (previous === 'story' && data.draft) { data.draft.audioReady = false; save(); }
        if (next === 'story' && data.draft) {
            if (previous !== 'story') {
                storyReturnPage = previous;
                storyOpener = document.activeElement;
            }
            if (window.parent !== window && window.parent.enterDefaultFullscreen) window.parent.enterDefaultFullscreen();
            page = 'story';
            render();
            dialog.appendChild($('notice'));
            if (!dialog.open) document.body.style.paddingRight = `${window.innerWidth - document.documentElement.clientWidth}px`;
            document.body.classList.add('story-open');
            if (!dialog.open) dialog.showModal();
            $('story-content').scrollTop = 0;
            if (focus) $('story-content').focus({preventScroll:true});
        } else {
            if (dialog.open) dialog.close();
            document.body.classList.remove('story-open');
            document.body.style.paddingRight = '';
            document.body.appendChild($('notice'));
            $('story-content').textContent = '';
            $('story-footer').textContent = '';
            dragIndex = null;
            touchDrag = null;
            if (next !== 'parents') parentAccess = false;
            page = next;
            const retained = previous === 'story' && next === storyReturnPage && data.draft;
            if (retained) {
                soundButton();
                if (next === 'map') {
                    renderTales();
                    const quick = $('library-view').querySelector('.quick-adventure');
                    if (!quick.querySelector('[data-action="resume"]')) {
                        const resume = document.createElement('button');
                        resume.className = 'primary';
                        resume.dataset.action = 'resume';
                        resume.textContent = '继续上次的故事';
                        quick.insertBefore(resume,quick.querySelector('[data-action="surprise"]'));
                    }
                }
            } else render();
            if (focus) {
                const opener = retained && storyOpener?.isConnected ? storyOpener :
                    retained && storyOpener?.dataset.id ? [...$('library-view').querySelectorAll('[data-id]')].find(button => button.dataset.id === storyOpener.dataset.id) : null;
                (opener || $('app')).focus({preventScroll:true});
            }
            requestAnimationFrame(()=>window.scrollTo(0,pageScroll[page] || 0));
        }
        const selected = page === 'story' ? storyReturnPage : page;
        document.querySelectorAll('[data-nav]').forEach(button => button.classList.toggle('selected', button.dataset.nav === selected));
        try { if (window.parent !== window && window.parent.embeddedOpened) window.parent.embeddedOpened('hanzi', page === 'story' && data.draft ? data.draft.lessonId : null); } catch {}
    }
    function render() {
        soundButton();
        if (page === 'story' && data.draft) renderStory();
        else if (page === 'collection') renderCollection();
        else if (page === 'parents' && parentAccess) renderParents();
        else { page = 'map'; renderMap(); }
    }
    function renderMap() {
        const due = data.draft ? [] : C.dueReviews(data, lessons);
        const total = Object.keys(data.completed).length;
        $('library-view').innerHTML = `<section class="welcome"><div><div class="eyebrow">A little playground for words</div><h1>动手玩，让汉字有用起来</h1><p>接一桶水、搭一座桥、把小舟送到岸边。喜欢哪件事，就从哪件事开始。</p></div><button class="scrapbook-link" data-action="collection"><span class="note-icon" aria-hidden="true">册</span><span>场景纪念册<br>${total} 段故事的回忆 →</span></button></section>
            <section class="story-atlas" aria-labelledby="atlas-title"><div class="atlas-heading"><div><h2 id="atlas-title">今天想怎么玩？</h2><p>${categories.length} 类生活场景 · ${Object.keys(play.labels).length} 种玩法 · ${lessons.length} 段故事，不用按顺序</p></div><span class="atlas-progress">写实AI配图 · 无倒计时</span></div>
            <div class="playground-filters"><div class="filter-label" id="scene-label">按生活场景</div><div class="scene-filters" role="group" aria-labelledby="scene-label">${[['all','全部场景'],...categories.map(name => [name,name])].map(([value,label]) => `<button class="scene-filter" data-action="filter-scene" data-value="${value}" aria-pressed="${sceneFilter === value}">${label}<span>${value === 'all' ? lessons.length : lessons.filter(lesson => lesson.sceneCategory === value).length}</span></button>`).join('')}</div><div class="filter-toolbar"><label for="game-filter">想玩什么<select id="game-filter"><option value="all">全部玩法</option>${Object.entries(play.labels).map(([value,label]) => `<option value="${value}" ${gameFilter === value ? 'selected' : ''}>${label}</option>`).join('')}</select></label><label class="story-search" for="story-search">找汉字或故事<input id="story-search" type="search" placeholder="如：水、木桥、猫" value="${esc(search)}" autocomplete="off"></label><button class="filter-reset" data-action="filter-reset">看全部故事</button></div><p id="filter-summary" class="filter-summary" role="status" aria-live="polite"></p></div>
            <div id="story-grid" class="tale-grid"></div><div id="filter-empty" class="filter-empty" hidden><h3>这里暂时没有这类故事</h3><p>换一种玩法，或看看全部场景吧。</p><button class="soft-button" data-action="filter-reset">显示全部故事</button></div></section>
            ${due.length ? `<section class="review-strip"><span class="review-count">${due.length}</span><div><strong>老朋友寄来了一张新图卡</strong><p>今天只安排一小组复习，落下的不用一次补完。</p></div><button class="soft-button" data-action="review" data-id="${due[0].id}">打开图卡 →</button></section>` : ''}`;
        const quick = document.createElement('section');
        quick.className = 'quick-adventure';
        quick.innerHTML = `<div><strong>先玩一个小冒险</strong><p>按下面的筛选帮你挑，换着玩法去发现。</p></div>${data.draft ? '<button class="primary" data-action="resume">继续上次的故事</button>' : ''}<button class="soft-button" data-action="surprise">帮我挑一个</button>`;
        $('app').querySelector('.welcome').after(quick);
        renderTales();
    }
    function renderTales() {
        const visible = lessons.filter(lesson => (sceneFilter === 'all' || lesson.sceneCategory === sceneFilter) &&
            (gameFilter === 'all' || lesson.game.type === gameFilter) &&
            (!search.trim() || `${lesson.char} ${lesson.title} ${lesson.game.title} ${lesson.sceneCategory}`.includes(search.trim())));
        $('story-grid').innerHTML = visible.map(lesson => {
            const completed = !!data.completed[lesson.id], paused = data.draft?.lessonId === lesson.id;
            const status = paused ? '继续上次的故事' : completed ? '再玩一次' : '开始玩';
            return `<button class="tale-card ${paused ? 'current' : ''} ${completed ? 'done' : ''}" data-action="${paused ? 'resume' : 'start'}" data-id="${lesson.id}" aria-label="${esc(lesson.title)}，${status}"><span class="tale-photo">${art.icon(lesson.id)}<span class="tale-char" aria-hidden="true">${lesson.char}</span><span class="tale-play-tag">${play.labels[lesson.game.type]}</span></span><span class="tale-info"><span class="tale-title">${esc(lesson.title)}</span><span class="tale-region">${esc(lesson.sceneCategory)}</span><span class="tale-status">${paused ? '继续上次 →' : completed ? '已留纪念 · 再玩 →' : '动手玩 →'}</span></span></button>`;
        }).join('');
        $('filter-summary').textContent = `正在看 ${visible.length} / ${lessons.length} 段故事${sceneFilter === 'all' ? ' · 全部场景' : ' · ' + sceneFilter}${gameFilter === 'all' ? '' : ' · ' + play.labels[gameFilter]}`;
        $('filter-empty').hidden = visible.length > 0;
        document.querySelectorAll('.scene-filter').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.value === sceneFilter)));
    }
    function openGate(action, consent = false) {
        if (!syncStorage()) return;
        stopAudio();
        gateAction = action;
        const a = 6 + Math.floor(Math.random() * 4), b = 3 + Math.floor(Math.random() * 5);
        gateAnswer = a * b;
        $('parent-dialog').innerHTML = `<div class="eyebrow">For grown-ups</div><h2 id="dialog-title">${consent ? '先请大人来陪伴' : '欢迎来到家长区'}</h2><p>${consent ? '本体验只在当前浏览器保存故事进度和答题记录，不收集姓名或录音，不上传学习数据。朗读播放本站预制音频，不依赖系统语音包。' : '这里展示的是具体尝试，不是识字量排名。请成人完成下面的操作确认。'}</p><p>当前 ${lessons.length} 课为体验版内容，尚待教育者审阅。请成人陪同使用。</p><form id="gate-form"><label for="gate-answer">请计算 ${a} × ${b} = ?</label><input id="gate-answer" type="number" inputmode="numeric" autocomplete="off" required aria-describedby="gate-note" placeholder="填写答案"><small id="gate-note" class="muted">这是成人操作确认，不是身份认证。</small>${consent ? '<label class="checkbox-label"><input id="consent-check" type="checkbox" required><span>我是监护人，了解并同意在此浏览器保存学习记录；可随时在家长区删除。</span></label>' : ''}<div id="gate-error" class="dialog-error" role="status"></div><div class="dialog-buttons"><button type="button" class="secondary" data-dialog="cancel">暂时不进</button><button type="submit" class="primary">${consent ? '同意并开始' : '进入家长区'}</button></div></form>`;
        $('gate-form').addEventListener('submit', event => {
            event.preventDefault();
            if (!syncStorage()) return;
            if (Number($('gate-answer').value) !== gateAnswer) { $('gate-error').textContent = '答案还不对，请大人再看一看。'; return; }
            if (consent) { data.consent = {at:new Date().toISOString(),version:1}; if (!save()) return; }
            const callback = gateAction;
            gateAction = null;
            $('parent-dialog').close();
            callback?.();
        });
        $('parent-dialog').showModal();
    }
    function ensureConsent(action) {
        if (data.consent) action();
        else openGate(action, true);
    }
    function start(lessonId, mode = 'lesson') {
        const lesson = byId(lessonId);
        if (!lesson) return;
        if (mode === 'review' && !C.dueReviews(data,lessons).some(item => item.id === lessonId)) return;
        ensureConsent(() => {
            if (data.draft?.lessonId === lessonId && data.draft.mode === mode) {
                navigate('story');
                return;
            }
            if (!syncStorage()) return;
            const meaningAttempts = data.attempts.filter(a => a.lessonId === lessonId && a.dimension === 'meaning');
            const lastMeaning = meaningAttempts[meaningAttempts.length - 1];
            const contextIndex = mode === 'review' ? (lastMeaning?.context === lesson.contexts[1].id ? 2 : 1) : 0;
            data.draft = {lessonId,mode,step:0,contextIndex,choices:C.shuffledChoices(lessonId, mode === 'review' ? lessons.filter(item => item.id === lessonId || lesson.meaningDistractors.includes(item.id)) : lessons),hintLevel:0,wrongCount:0,firstRecorded:false,answered:false,feedback:'',audioReady:false,assisted:false,...(mode === 'lesson' ? {play:play.createState()} : {})};
            save();
            navigate('story');
        });
    }
    function evidence(attempt) {
        const draft = data.draft;
        const listening = attempt.dimension === 'audio_shape' && (draft.mode === 'review' || draft.step === 5);
        const context = listening ? `letters:${draft.choices.slice().sort().join(',')}` : byId(draft.lessonId).contexts[draft.contextIndex].id;
        C.recordAttempt(data, {id:crypto.randomUUID(),lessonId:draft.lessonId,date:C.dateKey(),source:'interaction',context,...attempt});
        return save();
    }
    function contextLabel(lesson, context) {
        if (context.startsWith('letters:')) return '听音辨认字组：' + context.slice(8).split(',').map(id => byId(id)?.char || id).join(' / ');
        if (context === 'parent-card') return '家中纯字卡';
        if (context === 'parent-print') return '无配图文字';
        return lesson.contexts.find(item => item.id === context)?.label || context;
    }
    function renderStory() {
        if (!data.draft) { page = 'map'; renderMap(); return; }
        const d = data.draft, lesson = byId(d.lessonId), review = d.mode === 'review';
        const count = review ? 3 : 7;
        const headings = review ? ['换张图，还认得吗','听一听，找一找','老朋友，下次再见'] : [lesson.title,'动手试一试','给新朋友一张汉字牌','用字牌完成委托','留住这次小发现','收起图片，听音找字','一枚场景纪念贴纸'];
        let body = '', controls = '', narration = '';
        const assessment = review ? d.step < 2 : d.step === 5;
        const meaning = review && d.step === 0;
        if (assessment) {
            if (meaning) {
                body = `<p class="story-copy small">看看这个字，哪幅图里有它？</p><div class="character-tile centered">${lesson.char}</div>`;
                narration = '看看这个字，哪幅图里有它？';
            } else {
                body = `<p class="story-copy small">先听题目，再点一张字牌。</p><button class="listen-prompt" data-action="question" aria-label="播放听音题目">${speaker}</button><p class="muted" style="font-size:12px">${d.audioReady ? '听好了，选一张字牌吧' : '点一下小喇叭听题目'}</p>`;
            }
            if (d.hintLevel > 0) body += `<p class="story-copy small">我们一起看：<strong>${lesson.char}</strong>，${lesson.contexts[d.contextIndex].label}。</p>`;
            body += `<div class="choices">${d.choices.map(id => `<button class="choice ${meaning ? 'picture' : ''} ${d.answered && id === lesson.id ? 'correct' : ''}" data-action="answer" data-id="${id}" ${d.answered ? 'disabled' : ''} aria-label="${meaning ? esc(byId(id).contexts[d.contextIndex].label) : byId(id).char}">${meaning ? art.icon(id,d.contextIndex) : byId(id).char}</button>`).join('')}</div>`;
            if (!d.answered) controls = '<button class="help-link" data-action="help">我想要帮助</button><button class="help-link" data-action="skip">先跳过，没关系</button>';
            else controls = `<button class="primary" data-action="next">${review && d.step === 0 ? '再听一道题' : '收好这次尝试'} <span aria-hidden="true">→</span></button>`;
        } else if (!review && d.step === 0) {
            body = `<div class="story-scene">${art.scene(lesson.id)}</div><p class="story-copy">${esc(lesson.mission)}</p>`;
            narration = `${lesson.partner}说：${lesson.mission}`;
            controls = '<button class="primary" data-action="next">好呀，我们一起去 →</button>';
        } else if (!review && d.step === 1) {
            if (!d.play) {
                d.play = play.createState();
                if (d.answered) {
                    d.play.stage = ['fill','route'].includes(lesson.game.type) ? 3 : 0;
                    d.play.done = Array.from({length:lesson.game.type === 'reveal' ? 6 : lesson.game.pieces?.length || 0},(_,i) => i);
                }
            }
            body = play.render(lesson,d.play) + '<p class="evidence-note">动手体验不算独立识字；没有计时，也不需要抢快。</p>';
            narration = d.answered ? lesson.game.success : lesson.game.instruction;
            controls = d.answered ? '<button class="primary" data-action="next">带上它的汉字牌 →</button><button class="secondary" data-action="memory">记忆寻宝 · 翻图配对</button>' : '';
        } else if (!review && d.step === 2) {
            body = `<div class="teaching-pair"><div class="teaching-object">${art.icon(lesson.id)}</div><span class="teaching-arrow" aria-hidden="true">→</span><div><div class="character-tile">${lesson.char}</div><div class="pinyin">${lesson.pinyin}</div></div></div><p class="story-copy">这个字读“${lesson.char}”。</p><p class="story-copy small">${esc(lesson.meaning)}</p><p class="evidence-note">图片帮助理解，方框里才是规范汉字。不要求描写。</p>`;
            narration = `这个字读${lesson.char}。${lesson.meaning}`;
            controls = '<button class="primary" data-action="next">带着字牌，去帮忙 →</button>';
        } else if (!review && d.step === 3) {
            body = `<div class="story-scene">${art.scene(lesson.id)}</div><p class="story-copy small">${esc(lesson.application)}</p><div class="choices">${d.choices.map(id => `<button class="choice ${id === lesson.id ? 'correct' : ''}" data-action="answer" data-id="${id}" ${d.answered ? 'disabled' : ''}>${byId(id).char}</button>`).join('')}</div>`;
            narration = lesson.application;
            controls = d.answered ? '<button class="primary" data-action="next">去看看小伙伴 →</button>' : '<button class="help-link" data-action="help">一起完成</button>';
        } else if (!review && d.step === 4) {
            body = `<div class="recap"><figure>${art.icon(lesson.id)}<figcaption>发现生活里的它</figcaption></figure><figure><div style="font:78px var(--serif);line-height:105px">${lesson.char}</div><figcaption>认一张汉字牌</figcaption></figure><figure>${art.icon(lesson.id,1)}<figcaption>用汉字帮一个忙</figcaption></figure></div><p class="story-copy small">${esc(lesson.ending)}</p><p class="story-copy">${esc(lesson.cloze)}</p><p class="evidence-note">可以一起接话，也可以只听故事；这里不算独立认读。</p>`;
            narration = `${lesson.ending} ${lesson.cloze}`;
            controls = '<button class="primary" data-action="next">把图画收起，试一试 →</button>';
        } else {
            body = `<div class="reward sticker-photo">${art.icon(lesson.id)}<span class="sticker-character">${lesson.char}</span></div><h2>${review ? '见到老朋友，真开心' : esc(lesson.item)}</h2><p class="story-copy small">${review ? '这次见面已经记下。需要提示也没关系，下次换个地方再看看。' : '故事收好了，谢谢你的帮助！今天就到这里，也很棒。'}</p><p class="evidence-note">${review ? '跨日、换场景的独立尝试会单独记录。' : '完成故事不等于学会；隔天会带来一张新图卡。'}</p>`;
            controls = '<button class="primary" data-action="finish">回到游乐场</button><button class="secondary" data-action="finish-collection">打开场景纪念册</button>';
        }
        $('story-title').textContent = headings[d.step];
        $('story-progress').innerHTML = `<span>${review ? '复习图卡' : esc(lesson.sceneCategory)} · ${d.step+1} / ${count}</span><div class="story-steps" aria-label="第 ${d.step+1} 步，共 ${count} 步">${Array.from({length:count},(_,i)=>`<span class="${i <= d.step ? 'done' : ''}"></span>`).join('')}</div>`;
        $('story-content').dataset.step = String(d.step);
        $('story-content').dataset.assessment = String(assessment);
        $('story-content').innerHTML = `<section class="story-card">${body}</section>`;
        const audioAction = narration ? 'narrate' : assessment && !meaning ? 'question' : '';
        $('story-footer').innerHTML = `<div class="feedback" role="status" aria-live="polite" ${d.feedback ? '' : 'hidden'}>${esc(d.feedback)}</div><div class="story-footer-row">${audioAction ? `<div class="story-audio-controls"><button class="soft-button" data-action="${audioAction}">${speaker}<span>${audioAction === 'question' ? '听题目' : '听朗读'}</span></button><button class="help-link" data-action="stop-audio">停止</button></div>` : ''}<div class="story-controls">${controls}</div></div><div id="story-audio-status" class="story-audio-status" role="status" aria-live="polite"></div>`;
        $('story-content').dataset.narration = narration;
        if (speaking) audioStatus('正在朗读…');
    }
    function handlePlay(action, index, target) {
        const d = data.draft;
        if (!d || d.mode !== 'lesson' || d.step !== 1 || !syncStorage()) return;
        const lesson = byId(d.lessonId);
        const result = play.reduce(lesson.game,d.play || play.createState(),action,index,target);
        if (action === 'reset') play.reshuffle(lesson.game);
        if (!result.changed && !result.feedback) return;
        d.play = result.state;
        d.answered = play.isComplete(lesson.game,d.play);
        d.feedback = result.feedback;
        if (!save()) return;
        renderStory();
        const next = action === 'pick' ? document.querySelector('[data-play-target]') :
            d.answered ? document.querySelector('[data-action="next"]') : document.querySelector('.playground-game button:not(:disabled)');
        next?.focus({preventScroll:true});
    }
    function playQuestion() {
        const d = data.draft;
        if (!d || d.answered) return;
        const target = d;
        speak(`请找${byId(d.lessonId).char}。`, () => {
            if (data.draft !== target || page !== 'story') return;
            d.audioReady = true;
            save();
            renderStory();
        });
    }
    function answer(id) {
        const d = data.draft;
        if (!d || d.answered || !d.choices.includes(id)) return;
        const teaching = d.mode === 'lesson' && d.step === 3;
        const meaning = d.mode === 'review' && d.step === 0;
        if (!teaching && !meaning && !d.audioReady && d.hintLevel === 0) {
            notify(speaking ? '先听完这句话，再选字牌吧。' : '先点小喇叭听题目；听不到时可以点“我想要帮助”。');
            return;
        }
        stopAudio();
        const correct = id === d.lessonId;
        if (!evidence({dimension:meaning ? 'meaning' : 'audio_shape',correct,hintLevel:teaching ? 3 : d.hintLevel,firstAnswer:!d.firstRecorded})) return;
        d.firstRecorded = true;
        if (correct) {
            d.answered = true;
            d.feedback = teaching ? '字牌送到了，谢谢你的帮助！' : d.hintLevel ? '我们一起找到了，慢慢来就好。' : '你做了自己的选择，这次尝试记下啦。';
        } else {
            d.wrongCount++;
            d.assisted = true;
            d.hintLevel = d.wrongCount >= 2 ? 3 : 2;
            d.feedback = d.wrongCount >= 2 ? `我们一起完成：这是“${byId(d.lessonId).char}”。今天先到这里也很棒。` : `没关系，一起看看“${byId(d.lessonId).char}”这张字牌，再试一次。`;
            if (d.wrongCount >= 2) d.answered = true;
        }
        save();
        renderStory();
    }
    function help(skip = false) {
        const d = data.draft;
        if (!d || d.answered) return;
        stopAudio();
        const meaning = d.mode === 'review' && d.step === 0;
        if (!d.firstRecorded) {
            if (!evidence({dimension:meaning ? 'meaning' : 'audio_shape',correct:false,hintLevel:skip ? 3 : 2,firstAnswer:true})) return;
            d.firstRecorded = true;
        }
        d.hintLevel = skip ? 3 : 2;
        d.assisted = true;
        d.feedback = skip ? '今天先一起看看，不用一直答题。' : `请大人一起读：${byId(d.lessonId).char}。看好字形，再点一张吧。`;
        if (skip || (d.mode === 'lesson' && d.step === 3)) { d.answered = true; d.hintLevel = 3; }
        save();
        renderStory();
    }
    function nextStep() {
        const d = data.draft;
        if (!d) return;
        stopAudio();
        const review = d.mode === 'review';
        const requiredAnswer = review ? d.step < 2 : [1,3,5].includes(d.step);
        if (requiredAnswer && !d.answered) return;
        const earlyFinish = d.wrongCount >= 2;
        if (review && (d.step === 1 || earlyFinish)) C.completeReview(data,d.lessonId,!d.assisted,C.dateKey());
        if (!review && (d.step === 5 || earlyFinish)) C.completeLesson(data,d.lessonId,C.dateKey());
        d.step = earlyFinish ? (review ? 2 : 6) : d.step + 1;
        d.choices = C.shuffledChoices(d.lessonId, lessons);
        d.hintLevel = review && d.step === 1 && d.assisted ? 2 : 0;
        d.wrongCount = 0;
        d.firstRecorded = false;
        d.answered = false;
        d.feedback = '';
        d.audioReady = false;
        save();
        renderStory();
        $('story-content').focus({preventScroll:true});
        $('story-content').scrollTop = 0;
    }
    function renderCollection() {
        const completed = lessons.filter(lesson => data.completed[lesson.id]);
        $('library-view').innerHTML = `<section class="welcome"><div><div class="eyebrow">Memories, not a scoreboard</div><h1>我的场景纪念册</h1><p>留住一起做过的事。以前收好的故事也都在这里，不用重玩。</p></div><button class="secondary" data-action="map">回去挑一件事 →</button></section><p class="scrapbook-note">${completed.length} 枚故事纪念贴纸 · 不是识字量，也不等于已经掌握。</p>${completed.length ? categories.filter(category => completed.some(lesson => lesson.sceneCategory === category)).map(category => `<section class="scrapbook-category"><h2>${category}<span>${completed.filter(lesson => lesson.sceneCategory === category).length} 枚纪念</span></h2><div class="collection-grid">${completed.filter(lesson => lesson.sceneCategory === category).map(lesson => `<article class="collection-item"><div class="collect-art sticker-photo">${art.icon(lesson.id)}<span class="sticker-character">${lesson.char}</span></div><h3>${esc(lesson.item)}</h3><p>${esc(lesson.title)} · ${data.completed[lesson.id].firstDate}</p><button class="soft-button" data-action="start" data-id="${lesson.id}">再玩这个故事</button></article>`).join('')}</div></section>`).join('') : '<div class="empty-state"><h2>第一枚纪念贴纸，等你来发现</h2><p>挑一件喜欢的小任务，完成后把回忆留在这里。</p><button class="primary" data-action="map">去互动游乐场 →</button></div>'}`;
    }
    function renderParents() {
        const seen = lessons.filter(l => data.completed[l.id] || data.attempts.some(a => a.lessonId === l.id));
        const dims = [['audio_shape','听音辨认'],['meaning','意义理解'],['oral','自主认读']];
        const day = C.dateKey();
        $('library-view').innerHTML = `<section class="welcome"><div><div class="eyebrow">Every little step matters</div><h1>看见每一步，而不只看答案</h1><p>学习证据来自实际互动与成人观察，不以通关替代学会。</p></div><button class="secondary" data-action="map">退出家长区</button></section><div class="parent-intro"><strong>目前阶段：听故事，建立音、形、义的联系</strong>提示中 → 独立尝试 → 跨日可用。至少在两个不同日期、两种情境中独立成功，才会标记相应维度“跨日可用”；近期需要帮助会回退。听音选字不等于自主认读，同一天反复做不算跨日证据。<br>听音辨认的情境以不同干扰字组合区分，意义理解以不同图卡区分。字形辨别随听音选字一起观察，暂不单独推断；换图卡成功不代表已能自主阅读。</div><div class="parent-summary"><div><strong>${Object.keys(data.completed).length}</strong>完成的故事（非识字量）</div><div><strong>${C.dueReviews(data,lessons,day).length}</strong>本次待复习（最多 2 字）</div><div><strong>${data.attempts.filter(a => a.firstAnswer && a.date === day).length}</strong>今天的首答 / 观察</div></div>${seen.length ? seen.map(lesson => {
            const progress = data.completed[lesson.id];
            const attempts = data.attempts.filter(a => a.lessonId === lesson.id);
            return `<article class="evidence-card"><div class="evidence-heading"><div class="evidence-char">${lesson.char}</div><div><h3>${esc(lesson.title)}</h3><p>故事${progress ? '已完成' : '体验中'} · 不等于掌握</p></div><span class="review-date">${progress ? `下次复习 ${progress.nextReview}` : '完成故事后安排复习'}</span></div><div class="evidence-dimensions">${dims.map(([key,label]) => {
                const item = C.evidenceFor(data,lesson.id,key), last = item.last;
                return `<div class="dimension"><strong>${label}</strong><span class="status-label ${item.status}">${item.label}</span><p>${last ? `${last.date} · ${last.source === 'parent' ? '家长观察' : '互动记录'}<br>${last.hintLevel ? '有提示 / 有帮助' : '无提示'} · ${last.correct ? '首答正确' : '尚未独立完成'}` : '暂无证据，不作推断'}${item.independentCount ? `<br>${item.dates.length} 个日期 / ${item.contexts.length} 种情境独立成功` : ''}</p></div>`;
            }).join('')}</div><p class="home-tip">家庭共读建议：${esc(lesson.homeTip)}</p><form class="parent-observation" data-lesson="${lesson.id}"><span>无声音、无图片时读“${lesson.char}”</span><select name="context" aria-label="${lesson.char}的观察情境"><option value="parent-card">家中的纯字卡</option><option value="parent-print">其他无配图文字材料</option></select><button class="soft-button" type="submit" name="result" value="yes">独立读出</button><button class="secondary" type="submit" name="result" value="no">需要帮助</button></form><details class="evidence-log"><summary>查看 ${attempts.length} 条具体记录</summary><ul>${attempts.slice(-12).reverse().map(a=>`<li>${a.date} · ${dims.find(([key])=>key===a.dimension)?.[1] || ''} · ${esc(contextLabel(lesson,a.context))} · ${a.firstAnswer ? '首答' : '后续尝试'} · ${a.hintLevel ? `提示等级 ${a.hintLevel}` : '无提示'} · ${a.correct ? '完成' : '未独立完成'} · ${a.source === 'parent' ? '成人观察' : '页面互动'}</li>`).join('')}</ul>${attempts.length > 12 ? '<p>页面显示最近 12 条，导出包含全部记录。</p>' : ''}</details></article>`;
        }).join('') : '<div class="empty-state"><h2>还没有学习证据</h2><p>体验故事后，这里会分维度展示过程，不会自动宣称“已掌握”。</p></div>'}<div class="data-actions"><button class="secondary" data-action="export">导出本机学习记录</button><button class="danger-button" data-action="delete">删除汉字学习数据</button></div><p class="parent-disclaimer">部分故事在不同生活情境中复现同一汉字，记录仍按实际体验的故事分别保存；新增故事各有独立首页场景图，另外两张观察图复用同字已有场景。<br>仅存本机浏览器，不跨设备同步。默认不录音、不采集身份信息、不发送学习记录；仅播放本站预制朗读音频。删除会同时撤回本机保存同意，不影响绘本和古诗数据。<br>内容版本 ${[...new Set(lessons.map(lesson => lesson.contentVersion))].join(' / ')} · ${lessons.length} 段均为待教育者审阅的体验稿；复习节奏为次日、第 3 日、第 7 日的初始设计，不是学习效果承诺。</p>`;
    }
    function observe(form, result) {
        if (!syncStorage() || !parentAccess || !data.consent) return;
        const lessonId = form.dataset.lesson, context = new FormData(form).get('context'), date = C.dateKey();
        if (!byId(lessonId) || !['parent-card','parent-print'].includes(context)) return;
        if (data.attempts.some(a => a.lessonId === lessonId && a.dimension === 'oral' && a.context === context && a.date === date)) {
            notify('今天这个情境已有记录。保留第一次观察，改天再自然地看看。'); return;
        }
        C.recordAttempt(data,{id:crypto.randomUUID(),lessonId,dimension:'oral',firstAnswer:true,correct:result === 'yes',hintLevel:result === 'yes' ? 0 : 2,context,date,source:'parent'});
        save();
        renderParents();
        notify('已记为家长观察，与页面互动分开显示。');
    }
    function deleteDialog() {
        if (!parentAccess) return;
        $('parent-dialog').innerHTML = '<h2 id="dialog-title">删除本机汉字学习记录？</h2><p>将删除故事进度、续学位置、答题与家长观察，并撤回保存同意。这不能撤销，但不会影响绘本、视频或古诗记录。</p><div class="dialog-buttons"><button class="secondary" data-dialog="cancel">保留记录</button><button class="danger-button" data-dialog="confirm-delete">确认删除</button></div>';
        $('parent-dialog').showModal();
    }
    function exportData() {
        if (!parentAccess) return;
        const blob = new Blob([JSON.stringify({...data,exportedAt:new Date().toISOString()},null,2)],{type:'application/json'});
        const url = URL.createObjectURL(blob), link = document.createElement('a');
        link.href = url;
        link.download = `hanzi-learning-${C.dateKey()}.json`;
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
    $('app').addEventListener('click',event=>{
        const button = event.target.closest('[data-action]');
        if (!button || button.disabled || !syncStorage()) return;
        const {action,id} = button.dataset;
        if (['map','collection'].includes(action)) navigate(action);
        else if (action === 'start') start(id);
        else if (action === 'surprise') {
            const candidates = [...document.querySelectorAll('.tale-card')].map(card=>byId(card.dataset.id));
            const different = candidates.filter(lesson=>lesson.id !== lastSurprise && lesson.id !== data.draft?.lessonId);
            const choices = different.length ? different : candidates;
            if (!choices.length) { notify('换个筛选条件，再帮你挑一个。'); return; }
            const lesson = choices[Math.floor(Math.random()*choices.length)];
            lastSurprise = lesson.id;
            start(lesson.id);
        }
        else if (action === 'memory' && data.draft?.step === 1 && data.draft.answered) {
            stopAudio(); discovery.memory(byId(data.draft.lessonId));
        }
        else if (action === 'review') start(id,'review');
        else if (action === 'resume') ensureConsent(()=>navigate('story'));
        else if (action === 'pause') navigate(storyReturnPage);
        else if (action === 'stop-audio') stopAudio();
        else if (action === 'next') nextStep();
        else if (action.startsWith('play-')) handlePlay(action.slice(5),button.dataset.index === undefined ? undefined : Number(button.dataset.index),button.dataset.target === undefined ? undefined : Number(button.dataset.target));
        else if (action === 'filter-scene' && ['all',...categories].includes(button.dataset.value)) { sceneFilter = button.dataset.value; renderTales(); }
        else if (action === 'filter-reset') { sceneFilter = 'all'; gameFilter = 'all'; search = ''; renderMap(); document.querySelector('.scene-filter')?.focus({preventScroll:true}); }
        else if (action === 'answer') answer(id);
        else if (action === 'question') playQuestion();
        else if (action === 'help') help();
        else if (action === 'skip') help(true);
        else if (action === 'narrate') speak($('story-content').dataset.narration);
        else if (action === 'finish' || action === 'finish-collection') {
            data.draft = null;
            if (!save()) return;
            navigate(action === 'finish' ? 'map' : 'collection');
        }
        else if (action === 'export') exportData();
        else if (action === 'delete') deleteDialog();
    });
    $('app').addEventListener('input',event => {
        if (event.target.id !== 'story-search') return;
        search = event.target.value;
        renderTales();
    });
    $('app').addEventListener('change',event => {
        if (event.target.id !== 'game-filter') return;
        gameFilter = event.target.value;
        renderTales();
    });
    let dragIndex = null, touchDrag = null;
    $('app').addEventListener('dragstart',event => {
        const piece = event.target.closest('[data-play-piece]');
        if (!piece || piece.disabled) return;
        dragIndex = Number(piece.dataset.playPiece);
        event.dataTransfer.setData('text/plain',String(dragIndex));
        event.dataTransfer.effectAllowed = 'move';
    });
    $('app').addEventListener('dragover',event => {
        if (dragIndex !== null && event.target.closest('[data-play-target]')) event.preventDefault();
    });
    $('app').addEventListener('drop',event => {
        const target = event.target.closest('[data-play-target]');
        if (dragIndex === null || !target) return;
        event.preventDefault();
        const index = dragIndex;
        dragIndex = null;
        handlePlay('pick',index);
        handlePlay('drop',index,Number(target.dataset.playTarget));
    });
    $('app').addEventListener('dragend',() => { dragIndex = null; });
    $('app').addEventListener('pointerdown',event => {
        if (event.pointerType === 'mouse') return;
        const piece = event.target.closest('[data-play-piece]');
        if (!piece || piece.disabled) return;
        touchDrag = {index:Number(piece.dataset.playPiece),x:event.clientX,y:event.clientY,pointerId:event.pointerId};
        piece.setPointerCapture(event.pointerId);
        piece.classList.add('play-touch-held');
    });
    $('app').addEventListener('pointerup',event => {
        if (!touchDrag || touchDrag.pointerId !== event.pointerId) return;
        const gesture = touchDrag;
        touchDrag = null;
        document.querySelector('.play-touch-held')?.classList.remove('play-touch-held');
        if (Math.hypot(event.clientX - gesture.x,event.clientY - gesture.y) < 10) return;
        const target = document.elementFromPoint(event.clientX,event.clientY)?.closest('[data-play-target]');
        if (!target) return;
        event.preventDefault();
        handlePlay('pick',gesture.index);
        handlePlay('drop',gesture.index,Number(target.dataset.playTarget));
    });
    $('app').addEventListener('pointercancel',() => {
        touchDrag = null;
        document.querySelector('.play-touch-held')?.classList.remove('play-touch-held');
    });
    $('app').addEventListener('submit',event=>{
        if (!event.target.matches('.parent-observation')) return;
        event.preventDefault();
        observe(event.target,event.submitter?.value);
    });
    $('parent-dialog').addEventListener('click',event=>{
        const action = event.target.closest('[data-dialog]')?.dataset.dialog;
        if (action === 'cancel') { gateAction = null; $('parent-dialog').close(); }
        if (action === 'confirm-delete' && parentAccess) {
            if (!syncStorage()) return;
            try { localStorage.removeItem(C.STORAGE_KEY); storageSnapshot = null; }
            catch { notify('删除失败，请检查浏览器存储权限后再试。'); return; }
            data = C.parseState(null,lessons);
            parentAccess = false;
            $('parent-dialog').close();
            navigate('map');
            notify('本机汉字学习数据已删除。');
        }
    });
    $('parent-dialog').addEventListener('cancel',()=>{ gateAction = null; });
    $('story-dialog').addEventListener('cancel',event=>{
        event.preventDefault();
        navigate(storyReturnPage);
    });
    $('story-dialog').addEventListener('click',event=>{
        if (event.target !== $('story-dialog')) return;
        const rect = $('story-dialog').getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) navigate(storyReturnPage);
    });
    $('story-dialog').addEventListener('close',()=>{
        if (page === 'story' && !$('story-dialog').open) navigate(storyReturnPage);
    });
    $('sound-toggle').addEventListener('click',()=>{
        if (!syncStorage()) return;
        data.sound = !data.sound;
        stopAudio();
        if (data.consent) save();
        soundButton();
    });
    $('parent-button').addEventListener('click',()=>openGate(()=>{ parentAccess = true; navigate('parents'); },!data.consent));
    document.querySelectorAll('[data-nav]').forEach(button=>button.addEventListener('click',()=>navigate(button.dataset.nav)));
    document.querySelector('.island-brand').addEventListener('click',event=>{event.preventDefault();navigate('map');});
    window.addEventListener('pagehide',stopAudio);
    window.addEventListener('storage',event=>{ if (event.key === C.STORAGE_KEY || event.key === null) syncStorage(); });
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) stopAudio(); else syncStorage(); });
    document.addEventListener('keydown',event=>{
        if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey && !event.target.matches('input,select,textarea') && !event.target.isContentEditable && (event.key === 'f' || event.key === 'F')) {
            if (window.parent !== window && typeof window.parent.togglePoetryFullscreen === 'function') {event.preventDefault();window.parent.togglePoetryFullscreen();}
        }
    });
    window.HanziApp = {home:()=>navigate('map'),stopAudio,
        catalog:()=>lessons.map(lesson=>({id:lesson.id,title:lesson.title,meta:`${lesson.char} · ${lesson.sceneCategory}`})),
        open:id=>{ if (data.draft?.lessonId === id) ensureConsent(()=>navigate('story')); else start(id); },
        leave:()=>{
        discovery.close();
        stopAudio();
        if ($('parent-dialog').open) $('parent-dialog').close();
        gateAction = null;
        if (page === 'story') navigate(storyReturnPage,false);
        if (parentAccess) navigate('map',false);
        parentAccess = false;
        if (data.draft) {data.draft.audioReady = false; save();}
    }};
    render();
})();
