window.VideoDiscovery = {
    create(video, host, nextVideo) {
        const panel=document.createElement('section');panel.className='video-discovery';panel.setAttribute('aria-label','视频跟看小工具');
        panel.innerHTML=`<div class="vd-row"><button data-vd="back" disabled>刚才那段再听听</button><button data-vd="start" disabled>标记片段起点</button><button data-vd="end" disabled>标记终点并循环</button><button data-vd="stop" hidden>退出片段循环</button><button data-vd="talk" disabled>停一下，说一说</button><label><input type="checkbox" data-vd="auto">看完自动下一集</label></div><p class="vd-status" role="status" aria-live="polite">视频加载后，就可以重听和跟着讲。</p><section class="vd-prompt" hidden><h3>轮到你来讲啦</h3><div class="vd-age"><button data-vd-age="preschool" aria-pressed="true">学龄前</button><button data-vd-age="primary" aria-pressed="false">小学低年级</button></div><p data-vd="prompt"></p><div class="vd-row"><button data-vd="question">换个问题</button><button data-vd="continue">讲完了，继续看</button><button data-vd="next">我想看下一集</button></div></section>`;
        host.append(panel);
        const find=s=>panel.querySelector(s), action=name=>find(`[data-vd="${name}"]`);
        let start=null,end=null,looping=false,age='preschool',question=0,loaded=false,cycles=0,generation=0;
        const prompts={preschool:['刚才你看见了谁，或者什么东西？指一指，再说出它的名字。','挑一个喜欢的动作，学着做一做，再说说它在干什么。','刚才哪个画面让你开心或惊讶？说给身边的人听。'],primary:['用“先、接着、最后”说说刚才看到的内容。','选一件发生的事，说说为什么会这样；从画面里找一个线索。','你发现了什么新东西？它和生活里的什么事情有联系？']};
        const status=text=>find('.vd-status').textContent=text;
        const time=value=>`${Math.floor(value/60)}:${String(Math.floor(value%60)).padStart(2,'0')}`;
        const play=()=>{const token=generation;return video.play().catch(()=>{if(token===generation)status('播放还没开始，请点画面中的播放按钮重试。');});};
        function stopLoop(){looping=false;action('stop').hidden=true;action('end').setAttribute('aria-pressed','false');}
        function prompt(){action('prompt').textContent=prompts[age][question%prompts[age].length];}
        function talk(){video.pause();stopLoop();status('先停在这里，轮到你来讲了。');find('.vd-prompt').hidden=false;action('continue').textContent=video.ended?'从头再看':'讲完了，继续看';action('next').hidden=!nextVideo(false);prompt();}
        function reset(){generation++;stopLoop();loaded=false;start=end=null;cycles=0;question=0;find('.vd-prompt').hidden=true;action('start').textContent='标记片段起点';for(const name of ['back','start','end','talk'])action(name).disabled=true;status('视频加载后，就可以重听和跟着讲。');}
        action('back').onclick=()=>{stopLoop();find('.vd-prompt').hidden=true;video.currentTime=Math.max(0,video.currentTime-10);play();status('倒回刚才，再听一遍。');};
        action('start').onclick=()=>{stopLoop();start=video.currentTime;end=null;action('start').textContent=`起点 ${time(start)} · 重选`;status('记住这里了，看到想停的位置，再点「标记终点并循环」。');};
        action('end').onclick=()=>{
            if(start===null){status('先点「标记片段起点」，再选择后面的终点。');return;}
            const candidate=video.currentTime;
            if(candidate-start<1){status('终点要比起点至少晚一秒。继续看一小段再标记吧。');return;}
            end=candidate;looping=true;cycles=0;find('.vd-prompt').hidden=true;action('stop').hidden=false;action('end').setAttribute('aria-pressed','true');video.currentTime=start;play();status(`正在重听 ${time(start)}—${time(end)}，随时可以退出循环。`);
        };
        action('stop').onclick=()=>{stopLoop();status('已经退出循环，接着往下看。');};
        action('talk').onclick=talk;
        action('question').onclick=()=>{question++;prompt();};
        action('continue').onclick=()=>{find('.vd-prompt').hidden=true;if(video.ended)video.currentTime=0;play();};
        action('next').onclick=()=>nextVideo(true);
        panel.querySelectorAll('[data-vd-age]').forEach(b=>b.onclick=()=>{age=b.dataset.vdAge;panel.querySelectorAll('[data-vd-age]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));prompt();});
        video.addEventListener('loadedmetadata',()=>{loaded=true;for(const name of ['back','start','end','talk'])action(name).disabled=false;status('想再听一次就点「刚才那段再听听」，也可以自己圈出一个片段。');});
        video.addEventListener('error',()=>{reset();status('这个视频暂时无法读取。请返回选择其他视频，或等资源恢复后重试。');});
        const repeat=()=>{if(!looping||!loaded)return false;cycles++;video.currentTime=start;play();status(`片段又回到起点了 · 已重听 ${cycles} 次。可以暂停跟着说，也可以退出循环。`);return true;};
        video.addEventListener('timeupdate',()=>{if(looping&&video.currentTime>=end)repeat();});
        // Scrubbing out of a chosen interval ends it instead of unexpectedly snapping back.
        video.addEventListener('seeking',()=>{if(looping&&(video.currentTime<start-.2||video.currentTime>end+.2)){stopLoop();status('已离开所选片段，继续自由观看。');}});
        return {reset,close:reset,ended(){if(repeat())return;if(action('auto').checked&&nextVideo(false))nextVideo(true);else talk();}};
    }
};
