'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
require('node:dns').setDefaultResultOrder('ipv4first');
const { EdgeTTS } = require('node-edge-tts');
const books = vm.runInNewContext(fs.readFileSync(path.join(__dirname, 'science-data.js'), 'utf8') + ';ScienceBooks');
const output = path.join(__dirname, 'science-assets', 'audio');
fs.mkdirSync(output, { recursive: true });
let previous={entries:{}};
try {previous=JSON.parse(fs.readFileSync(path.join(output,'manifest.json'),'utf8'));} catch {}
const entries = {};
entries['shared-challenge-win']='发现卡完成啦！你可以再抽一个新任务，也可以讲讲自己的发现。';
for (const b of books) {
    b.pages.forEach((s, i) => entries[`${b.id}-page-${i}`] = s + (i === 0 ? '点右下角，一起猜一猜。' : i === 3 ? '点听讲故事提示，再把你的发现说出来吧。' : ''));
    b.choices.forEach((s, i) => entries[`${b.id}-choice-${i}`] = `你猜的是：${s}。记住啦！点去试试看，用自己的眼睛找答案。`);
    b.settings.forEach((s, i) => entries[`${b.id}-setting-${i}`] = `${s}。点${b.action}，看会发生什么。`);
    b.results.forEach((s, i) => entries[`${b.id}-result-${i}`] = s);
    b.goalAudio.forEach((s, i) => entries[`${b.id}-goal-${i}`] = s);
    b.challenges.forEach((s, i) => entries[`${b.id}-challenge-${i}`] = s);
    entries[`${b.id}-touch`] = b.interaction;
    entries[`${b.id}-success`] = b.success + '点讲讲我的发现，给故事一个结尾吧。';
    for (const age of ['preschool','primary']) entries[`${b.id}-${age}`] = b[age].join('。');
}
async function main() {
    const jobs = Object.entries(entries);
    async function worker() {
        while(jobs.length) {
            const [id,text] = jobs.shift(), file = path.join(output,id+'.mp3');
            if(fs.existsSync(file) && fs.statSync(file).size>1000 && previous.entries?.[id]===text) continue;
            for(let attempt=0; attempt<8; attempt++) {
                try {
                    const tts = new EdgeTTS({voice:'zh-CN-XiaoxiaoNeural',lang:'zh-CN',rate:'-15%',pitch:'+0Hz',outputFormat:'audio-24khz-96kbitrate-mono-mp3',timeout:15000,proxy:process.env.HTTPS_PROXY||process.env.https_proxy});
                    await tts.ttsPromise(text,file+'.part');
                    if(fs.statSync(file+'.part').size<1000) throw new Error('empty audio');
                    fs.renameSync(file+'.part',file); console.log(id); break;
                } catch(error) {if(attempt===7) throw new Error(id+': '+error.message); await new Promise(resolve=>setTimeout(resolve,500));}
            }
        }
    }
    await Promise.all([worker(),worker(),worker()]);
    fs.writeFileSync(path.join(output, 'manifest.json'), JSON.stringify({voice:'zh-CN-XiaoxiaoNeural',rate:'-15%',entries},null,2));
}
main().catch(e=>{console.error(e.message);process.exitCode=1;});
