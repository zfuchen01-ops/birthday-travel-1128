/** Printed paper is shared by the resting DOM object and its moving surface. */
const cache=new Map(),images=new WeakMap();let grain;
export const PAPER_INK='#203e50',PAPER_WHITE='#fffdf4';
export function paintPaper(g,w,h,color=PAPER_WHITE,seed=1128){
  g.fillStyle=color;g.fillRect(0,0,w,h);
  let n=seed;const random=()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296;};
  for(let i=0;i<w*h/85;i++){const x=random()*w,y=random()*h;g.strokeStyle=i%3?'#ffffff26':'#2344570b';g.lineWidth=.45+random()*.4;g.beginPath();g.moveTo(x,y);g.lineTo(x+1+random()*4,y+random()*1.4);g.stroke();}
  g.strokeStyle='#ffffffaa';g.lineWidth=1.2;g.strokeRect(.7,.7,w-1.4,h-1.4);
}
export function songPaper(song,output=false){
  const key=song.id+(output?'-out-'+(song.english||''):'-v14');if(cache.has(key))return cache.get(key);
  const c=document.createElement('canvas');c.width=output?900:320;c.height=output?312:440;const g=c.getContext('2d');
  paintPaper(g,c.width,c.height,output?PAPER_WHITE:({yesterday:'#ecddb6',heart:'#d5e5e1',everyday:'#f4e3cc'}[song.id]||song.color));
  g.fillStyle=PAPER_INK;g.strokeStyle='#203e5033';g.lineWidth=1;
  if(output){
    g.font='27px "PingFang SC",sans-serif';g.fillText(song.title,36,48);g.font='italic 53px Georgia';g.fillText(song.english||'____________________',36,146,820);
    g.font='26px Georgia';g.fillStyle='#5d777d';g.fillText(song.artist,36,207);g.beginPath();g.moveTo(36,244);g.lineTo(864,244);g.stroke();
  }else{
    g.font='15px monospace';g.fillText(({yesterday:'01 / 旧藏',heart:'02 / 远航',everyday:'03 / 日常'}[song.id]),24,43);
    if(song.id==='yesterday'){
      g.fillStyle='#c9b18a';g.fillRect(0,0,320,9);g.fillStyle='#294c53';g.beginPath();g.arc(163,184,92,0,Math.PI*2);g.fill();
      g.strokeStyle='#b8c2a668';for(let r=47;r<92;r+=11){g.beginPath();g.arc(163,184,r,0,Math.PI*2);g.stroke();}
      g.fillStyle='#dcc27c';g.beginPath();g.arc(163,184,35,0,Math.PI*2);g.fill();g.fillStyle='#f4e7b9';g.beginPath();g.arc(163,184,5,0,Math.PI*2);g.fill();
      g.strokeStyle='#9d774b';g.beginPath();g.moveTo(27,296);g.lineTo(293,296);for(let i=0;i<21;i++){const x=34+i*12;g.moveTo(x,296);g.lineTo(x,296-(i%5===0?16:7));}g.stroke();
      g.strokeStyle='#b87153';g.beginPath();g.arc(266,54,22,0,Math.PI*2);g.stroke();g.fillStyle='#a66950';g.font='13px "PingFang SC",sans-serif';g.fillText('重听',253,59);
      g.fillStyle='#fff6d9';g.beginPath();g.moveTo(299,440);g.lineTo(320,410);g.lineTo(320,440);g.fill();g.strokeStyle='#bca77b';g.beginPath();g.moveTo(299,440);g.lineTo(316,414);g.lineTo(316,438);g.stroke();
    }else if(song.id==='heart'){
      g.fillStyle='#f2ebcc';g.beginPath();g.arc(248,115,20,0,Math.PI*2);g.fill();g.strokeStyle='#91b8b1';g.beginPath();g.moveTo(42,153);g.lineTo(280,153);g.stroke();
      g.fillStyle='#476c78';g.beginPath();g.moveTo(55,222);g.lineTo(270,222);g.lineTo(241,247);g.lineTo(76,247);g.fill();g.fillStyle='#a1bcbc';g.fillRect(90,190,137,31);g.fillRect(118,174,58,16);g.fillRect(188,160,21,30);g.fillStyle='#476c78';for(let i=0;i<6;i++)g.fillRect(101+i*20,202,9,5);
      g.strokeStyle='#729da5';for(let i=0;i<3;i++){g.beginPath();g.moveTo(38,260+i*14);for(let x=38;x<=282;x+=4)g.lineTo(x,260+i*14+Math.sin(x/24)*4);g.stroke();}
      g.strokeStyle='#c7765c';g.beginPath();g.moveTo(25,306);g.lineTo(293,306);g.moveTo(270,303);g.lineTo(280,306);g.lineTo(270,309);g.stroke();
      g.globalCompositeOperation='destination-out';for(const x of [0,320]){g.beginPath();g.arc(x,221,8,0,Math.PI*2);g.fill();}g.globalCompositeOperation='source-over';
    }else{
      g.fillStyle='#fff4dc';g.fillRect(52,115,212,160);g.strokeStyle='#c8b897';g.strokeRect(52,115,212,160);g.beginPath();g.moveTo(158,115);g.lineTo(158,275);g.moveTo(52,195);g.lineTo(264,195);g.stroke();
      g.fillStyle='#d89458';g.beginPath();g.arc(107,156,27,0,Math.PI*2);g.fill();g.strokeStyle='#b7ac82';g.beginPath();for(let i=0;i<=3;i++){g.moveTo(70+i*23,210);g.lineTo(70+i*23,258);g.moveTo(70,210+i*16);g.lineTo(139,210+i*16);}g.stroke();g.fillStyle='#ba7e4e';g.font='13px Georgia';g.fillText('28',95,254);g.strokeStyle='#b7ac82';g.beginPath();for(let i=0;i<3;i++){g.moveTo(175,220+i*10);g.lineTo(240-i*9,220+i*10);}g.stroke();
      g.strokeStyle='#80958088';g.beginPath();g.moveTo(282,298);g.bezierCurveTo(244,262,232,225,257,170);g.stroke();g.fillStyle='#839c7e44';for(const [x,y,angle]of[[254,197,-.7],[245,228,.6],[264,252,-.6]]){g.save();g.translate(x,y);g.rotate(angle);g.beginPath();g.ellipse(0,0,7,19,0,0,Math.PI*2);g.fill();g.stroke();g.restore();}
      g.fillStyle='#fff8e9';g.beginPath();g.moveTo(285,0);g.lineTo(320,36);g.lineTo(285,22);g.fill();g.strokeStyle='#c4a982';g.beginPath();g.moveTo(285,0);g.lineTo(285,22);g.lineTo(320,36);g.stroke();
      g.globalCompositeOperation='destination-out';for(let x=0;x<320;x+=16){g.beginPath();g.moveTo(x,440);g.lineTo(x+8,434);g.lineTo(x+16,440);g.fill();}g.globalCompositeOperation='source-over';
    }
    g.fillStyle=PAPER_INK;g.font='600 38px "PingFang SC","Microsoft YaHei",sans-serif';g.fillText(song.title,25,340,280);g.font='24px Georgia';g.fillText(song.artist,25,370,280);
    const line={yesterday:'When I was young',heart:'Every night in my dreams',everyday:'我想要你在我身边'}[song.id];if(line){g.font='italic 25px Georgia,"PingFang SC",serif';g.fillStyle='#415e66';const lines=song.id==='heart'?['Every night','in my dreams']:[line];lines.forEach((text,i)=>g.fillText(text,25,404+i*25,276));}
  }
  cache.set(key,c);return c;
}
export function paperImage(canvas){if(!images.has(canvas))images.set(canvas,`url("${canvas.toDataURL()}")`);return images.get(canvas);}
export function paperGrain(){
  if(grain)return grain;
  const c=document.createElement('canvas');c.width=c.height=144;const g=c.getContext('2d');
  paintPaper(g,144,144,'#fff9ec');return grain=paperImage(c);
}
