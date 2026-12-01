'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=__dirname;
const books=vm.runInNewContext(fs.readFileSync(path.join(root,'science-data.js'),'utf8')+';ScienceBooks');
const {entries}=JSON.parse(fs.readFileSync(path.join(root,'science-assets/audio/manifest.json'),'utf8'));
test('每本故事的页面、操作、反馈和年龄提示都有配套朗读',()=>{
 for(const b of books){
  b.pages.forEach((s,i)=>assert.ok(entries[`${b.id}-page-${i}`].startsWith(s)));
  for(const [field,suffix] of [['choices','choice'],['settings','setting'],['results','result'],['goalAudio','goal']]){
   b[field].forEach((s,i)=>assert.ok(entries[`${b.id}-${suffix}-${i}`].includes(s)));
  }
  for(const age of ['preschool','primary'])assert.equal(entries[`${b.id}-${age}`],b[age].join('。'));
  b.challenges.forEach((s,i)=>assert.equal(entries[`${b.id}-challenge-${i}`],s));
  assert.equal(entries[`${b.id}-touch`],b.interaction);
  assert.ok(entries[`${b.id}-success`].startsWith(b.success));
 }
});
test('每个故事都有可完成的任务和可重复探索的发现卡',()=>{
 for(const b of books){
  assert.equal(b.solutions.length,b.goals.length);
  for(const options of b.solutions){assert.ok(options.length>0);for(const n of options)assert.ok(Number.isInteger(n)&&n>=0&&n<b.settings.length);}
  assert.equal(b.challenges.length,b.settings.length);
  assert.equal(b.symbols.length,b.settings.length);
  assert.equal(b.choiceIcons.length,b.choices.length);
 }
});
test('清单中所有本地朗读文件存在且含 MP3 帧头',()=>{
 for(const id of Object.keys(entries)){
  const data=fs.readFileSync(path.join(root,'science-assets/audio',id+'.mp3'));
  assert.ok(data.length>1000,id);
  assert.ok(data.toString('ascii',0,3)==='ID3'||(data[0]===255&&(data[1]&224)===224),id);
 }
});
test('每个绘本及实验背景包含可加载的插图',()=>{
 for(const id of [...books.map(b=>b.id),'garden']){
  const data=fs.readFileSync(path.join(root,'science-assets',id+'.jpg'));
  assert.equal(data.readUInt16BE(0),0xffd8);assert.ok(data.length>10000);
 }
});
test('讲述分龄、科学来源和实验边界完整',()=>{
 for(const b of books){
  assert.notDeepEqual(b.preschool,b.primary);
  assert.equal(new URL(b.source).protocol,'https:');
  assert.ok(b.controlHint.length>10&&b.explanation.length>30);
 }
});
test('首页在同一窗口内嵌科学绘本',()=>{
 const index=fs.readFileSync(path.join(root,'index.html'),'utf8');
 assert.match(index,/data-mode="science" onclick="setScienceView\(true\)"/);
 assert.match(index,/science: \{ frame: '#scienceFrame', src: 'science\.html'/);
 assert.doesNotMatch(index,/href="science\.html"/);
 assert.doesNotThrow(()=>new vm.Script(fs.readFileSync(path.join(root,'science.js'),'utf8')));
});
