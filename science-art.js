'use strict';
const scienceGarden = new Image();
scienceGarden.src = 'science-assets/garden.jpg';
scienceGarden.onload = () => window.dispatchEvent(new Event('scienceartready'));
// Canvas is reserved for the moving experiment; story pages use the original painted illustrations.
function drawScienceScene(canvas, book, setting, progress, mission, completed) {
 const c=canvas.getContext('2d'), W=900,H=600;
 const rect=(x,y,w,h,color,r=12)=>{c.fillStyle=color;c.beginPath();c.moveTo(x+r,y);c.lineTo(x+w-r,y);c.quadraticCurveTo(x+w,y,x+w,y+r);c.lineTo(x+w,y+h-r);c.quadraticCurveTo(x+w,y+h,x+w-r,y+h);c.lineTo(x+r,y+h);c.quadraticCurveTo(x,y+h,x,y+h-r);c.lineTo(x,y+r);c.quadraticCurveTo(x,y,x+r,y);c.closePath();c.fill();};
 const ellipse=(x,y,rx,ry,color)=>{c.fillStyle=color;c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);c.fill();};
 const line=(points,color,width=3)=>{c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();};
 const label=(t,x,y,size=23,color='#594d37')=>{c.font=`${size}px "KaiTi","Microsoft YaHei",sans-serif`;c.fillStyle=color;c.fillText(t,x,y);};
 const star=(x,y,size,color='#ecc669')=>{c.save();c.translate(x,y);c.fillStyle=color;c.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?size*.43:size;c.lineTo(Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fill();c.restore();};
 const bunny=(x,y,s,color,face=false)=>{c.save();c.translate(x,y);c.scale(s,s);ellipse(0,-30,27,36,color);ellipse(0,-66,25,23,color);ellipse(-13,-102,8,26,color);ellipse(10,-105,8,29,color);ellipse(-21,-4,16,9,color);ellipse(18,-4,16,9,color);ellipse(28,-30,11,11,color);if(face){ellipse(-13,-101,3,17,'#e2a99d');ellipse(10,-105,3,18,'#e2a99d');ellipse(7,-70,3,3,'#3d352c');ellipse(19,-62,3,2,'#ad7467');}c.restore();};
 const parcel=(x,y,s=1,color='#cf7552')=>{c.save();c.translate(x,y);c.scale(s,s);rect(-23,-42,46,42,color,5);rect(-3,-42,6,42,'#f2d489',1);line([[-23,-28],[23,-28]],'#f2d489',5);c.restore();};
 const house=(x,y,s=1)=>{c.save();c.translate(x,y);c.scale(s,s);rect(-48,-65,96,72,'#e6bd7e');c.fillStyle='#b55e43';c.beginPath();c.moveTo(-62,-62);c.lineTo(0,-118);c.lineTo(62,-62);c.fill();rect(-13,-37,27,44,'#7f694f',12);rect(22,-45,16,18,'#fff3bd',3);c.restore();};
 const fox=(x,y,s=1)=>{c.save();c.translate(x,y);c.scale(s,s);ellipse(0,0,26,30,'#c87c42');c.fillStyle='#c87c42';c.beginPath();c.moveTo(-26,-6);c.lineTo(-29,-45);c.lineTo(0,-20);c.lineTo(29,-45);c.lineTo(26,-6);c.fill();ellipse(0,7,22,17,'#fff0cd');ellipse(-11,-5,2.5,3,'#42372b');ellipse(11,-5,2.5,3,'#42372b');ellipse(0,7,4,3,'#42372b');c.restore();};
 c.clearRect(0,0,W,H);
 if(book.id==='shadow'){
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#243951');g.addColorStop(1,'#53605d');rect(0,0,W,H,g,0);
  for(let i=0;i<13;i++)star(25+i*70,28+(i%3)*22,3,'#c9c59e');
  rect(0,495,900,105,'#967f60',0);for(let i=0;i<5;i++)line([[0,510+i*20],[900,510+i*20]],'#8a7457',1);
  rect(601,74,264,389,'#ad8b61',10);rect(612,85,242,365,'#f9e9b7',4);
  for(let i=0;i<3;i++)star(650+i*76,104,8);
  // Fixed light and screen; changing only the paper puppet distance changes magnification.
  const distance=[440,320,220][setting],px=85+distance;
  c.fillStyle='#f6d77d29';c.beginPath();c.moveTo(85,320);c.lineTo(612,90);c.lineTo(612,450);c.closePath();c.fill();
  rect(35,305,60,38,'#d6a349',9);line([[60,343],[60,440]],'#d6a349',9);ellipse(60,446,37,9,'#d6a349');ellipse(87,325,8,21,'#fff2ad');
  if(mission===0&&!completed){ellipse(759,157,29,29,'#d6a53c');ellipse(770,145,26,26,'#f9e9b7');}
  if(mission>=1||completed){c.save();c.globalAlpha=.35;house(735,420,1.0);c.restore();}
  const scale=590/distance*.70,shade=[224-131*progress,209-121*progress,163-90*progress].map(Math.round); bunny(724,410,scale,'rgb('+shade.join(',')+')');
  line([[px,386],[px,478]],'#a7804c',6);bunny(px,390,.63,'#f9edce',true);
  label('灯',40,480,22,'#fff0c9');label('纸兔子',px-33,510,22,'#fff0c9');label('屏幕',708,486,22,'#fff0c9');
  fox(155,546,.9);bunny(235,575,.46,'#e4caa1',true);
  label(currentCaption(),340,563,22,'#fff2cd');
 }else{
  const g=c.createLinearGradient(0,0,0,600);g.addColorStop(0,'#e2edda');g.addColorStop(1,'#f7edcc');rect(0,0,900,600,g,0);
  if(scienceGarden.complete&&scienceGarden.naturalWidth)c.drawImage(scienceGarden,0,0,900,600);
  else ellipse(450,620,660,250,'#bccb92');
  if(book.id==='ramp'){
   const angle=[12,25,40][setting]*Math.PI/180,L=520,ex=665,ey=440,sx=ex-L*Math.cos(angle),sy=ey-L*Math.sin(angle);
   for(let y=ey-25;y>sy;y-=38)rect(sx-16,y,48,32,y%3?'#c6aa73':'#d8be87',4);
   line([[sx,sy+9],[ex,ey+9]],'#a27a4f',20);line([[sx,sy],[ex,ey]],'#e1bd80',15);
   const travel=Math.sqrt(4/(9.81*Math.sin(angle))), slow=Math.sqrt(4/(9.81*Math.sin(12*Math.PI/180)));
   if(mission>0&&setting>0){const ghost=Math.min(1,progress*(travel/slow)**2);c.save();c.globalAlpha=.23;c.translate(sx+(ex-sx)*ghost,sy+(ey-sy)*ghost);c.rotate(angle);parcel(0,-8,1.1,'#637d65');c.restore();label('淡影：缓坡那次的进度',270,92,22);}
   c.save();c.translate(sx+(ex-sx)*progress,sy+(ey-sy)*progress);c.rotate(angle);parcel(0,-9,1.1);c.restore();
   house(780,ey+3,.92);fox(791,501,.8);
   if(progress===1){star(708,349,19);star(760,287,12);}
   label('从这里松手',sx-50,sy-76,22);label(book.settings[setting],65,70,31);
   label(progress===1?'叮咚，快递到啦！':'不推它，让它自己滑下来',270,560,27);
  }else if(book.id==='float'){
   ellipse(450,365,365,172,'#88a9a1');ellipse(450,350,350,155,'#beddda');ellipse(450,349,331,139,'#7ebec6');
   for(let i=0;i<7;i++)line([[185+i*79,340+(i%2)*40],[215+i*79,340+(i%2)*40]],'#cce8da',4);
   const load=[0,2,4][setting],safe=setting===1, x=280+(safe?progress*300:0), sink=setting===2?progress*135:setting===1?22:0, y=304+sink;
   c.save();c.translate(x,y);c.fillStyle='#cc8051';c.beginPath();c.moveTo(-110,-18);c.lineTo(110,-18);c.lineTo(72,55);c.quadraticCurveTo(0,69,-72,55);c.closePath();c.fill();line([[-108,-17],[108,-17]],'#f2ba75',7);
   for(let i=0;i<load;i++)parcel(-58+(i%2)*74,-18-Math.floor(i/2)*43,.8,i%2?'#759883':'#d19962');
   c.restore();
   // Water overlays the hull, so loading visibly changes how far the boat sits in water.
   c.save();c.beginPath();c.ellipse(450,349,331,139,0,0,Math.PI*2);c.clip();rect(100,337,700,190,'#7ebec699',0);line([[125,337],[775,337]],'#deeee1',3);c.restore();
   bunny(96,275,.74,'#fff0cf',true);fox(792,265,.95);
   for(let i=0;i<Math.max(0,(2-mission)*2-load);i++)parcel(125+i*43,528,.7,i%2?'#759883':'#d19962');
   for(let i=0;i<mission*2;i++)parcel(650+i*40,528,.65,'#d19962');
   label('等着上船',92,575,23);label('已经送到',659,575,23);
   label(setting===2&&progress===1?'卸下来，分批试试就好':safe&&progress===1?'靠岸啦！':'看看水面碰到船身哪里',270,85,26);
   if(safe&&progress===1){star(643,220,18);star(697,263,12);}
  }else if(book.id==='magnet'){
   rect(130,350,640,120,'#be9966',22);rect(147,365,606,87,'#e6cc9b',14);
   const xs=[240,450,660],mx=xs[setting],lift=setting===1?progress*140:0;
   ellipse(240,409,43,20,'#a8794d');line([[212,405],[263,414]],'#805a3e',3);
   c.save();c.translate(450,406-lift);c.lineWidth=19;c.strokeStyle='#7e8f96';c.beginPath();c.ellipse(0,0,30,23,0,0,Math.PI*2);c.stroke();c.restore();
   ellipse(660,402,33,28,'#b6c4c5');line([[640,391],[657,415],[679,388],[655,399],[680,411]],'#edf0dc',3);
   c.save();c.translate(mx,175);c.lineWidth=28;c.strokeStyle='#b75545';c.beginPath();c.arc(0,0,47,Math.PI,0);c.stroke();line([[-47,0],[-47,56]],'#b75545',28);line([[47,0],[47,56]],'#b75545',28);line([[-47,43],[-47,56]],'#d3d9cc',28);line([[47,43],[47,56]],'#d3d9cc',28);c.restore();
   if(progress>0){line([[mx-25,248],[mx-18,270]],'#b49240',3);line([[mx+25,248],[mx+18,270]],'#b49240',3);}
   for(let i=0;i<3;i++){label(book.settings[i],xs[i]-40,500,25);if(i===setting){c.strokeStyle='#597550';c.lineWidth=3;c.beginPath();c.ellipse(xs[i],405,63,46,0,0,Math.PI*2);c.stroke();}}
   label(progress===1?(setting===1?'吸起来啦！':'还在原地呢'): '点一件宝贝，让磁铁试一试',280,82,27);
   fox(100,520,.9);bunny(804,545,.65,'#fff0cf',true);
  }else if(book.id==='sound'){
   rect(147,205,606,259,'#b4824f',24);rect(159,214,582,228,'#dbb77c',18);ellipse(460,332,88,73,'#77573c');
   for(let i=0;i<6;i++)line([[175,230+i*36],[724,230+i*36]],'#be9b663b',2);
   const length=[480,320,240][setting],end=210+length,amp=Math.sin(progress*Math.PI)*17;
   rect(200,263,18,118,'#84613d',4);rect(end-9,263,18,118,'#84613d',4);
   c.strokeStyle='#fff0be';c.lineWidth=5;c.beginPath();
   for(let i=0;i<=80;i++){const x=210+length*i/80,y=314+Math.sin(i/80*Math.PI)*Math.sin(progress*40)*amp;i?c.lineTo(x,y):c.moveTo(x,y);}c.stroke();
   label(book.settings[setting],345,93,31);label('点弦，就能弹奏',338,504,27);
   bunny(95,440,.66,'#fff0cf',true);fox(800,420,.95);
   if(progress>0&&progress<1){label('♪',340,180,48);label('♫',535,169,42);}
   label(['低音','中音','高音'][setting],420,564,26);
  }else if(book.id==='balance'){
   c.fillStyle='#af8752';c.beginPath();c.moveTo(450,315);c.lineTo(389,443);c.lineTo(511,443);c.closePath();c.fill();
   rect(370,440,160,18,'#8a6f47',6);
   c.save();c.translate(450,315);c.rotate([-.16,0,.16][setting]*progress);
   rect(-340,-3,680,18,'#b58a54',7);rect(-340,-8,680,10,'#e3bd7b',4);
   for(let i=-3;i<=3;i++){if(i===0)continue;line([[i*100,0],[i*100,-15]],'#745c3d',3);label(String(Math.abs(i)),i*100-6,43,19);}
   parcel(-100,-10,1,'#bd7455');parcel(-100,-53,1,'#bd7455');parcel((setting+1)*100,-10,1,'#718d72');
   c.restore();ellipse(450,315,10,10,'#efd4a1');
   label('左边不动，右边挪一挪',288,86,27);label(progress===1?['左边低','平衡啦！','右边低'][setting]:'松手看看，哪边会低？',330,538,29);
   bunny(116,509,.62,'#fff0cf',true);fox(787,505,.85);
  }
 }
 // Deterministic paper grain keeps the moving toys visually connected to the painted book.
 c.save();c.globalAlpha=.045;for(let i=0;i<1400;i++){const x=(i*137.51)%900,y=(i*83.73)%600;c.fillStyle=i%2?'#fff':'#654a2c';c.fillRect(x,y,1.5,1.5);}c.restore();
 if(completed){for(let i=0;i<7;i++)star(265+i*62,33+(i%2)*19,10,'#dab14c');}
 function currentCaption(){return completed?'谢谢你，小小导演！':mission===0?'让影子够到月亮':'让小影子回到家';}
}
