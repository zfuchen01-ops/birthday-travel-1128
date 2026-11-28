import {paintPaper} from './paper-material.js';
const clamp=v=>Math.max(0,Math.min(1,v));
/** A printed strip wraps around the upper lip: adjacent texture rows keep their
 * material coordinates, rather than swapping strings on a flat display. */
export function mountTranslationBelt(canvas,{reducedMotion=false}={}){
  const g=canvas.getContext('2d'),cache=new Map();let width=250,height=67,dpr=1,last=null;
  const ro=new ResizeObserver(()=>{width=canvas.clientWidth||250;height=canvas.clientHeight||67;dpr=Math.min(2,devicePixelRatio||1);canvas.width=width*dpr;canvas.height=height*dpr;if(last)render(last);});ro.observe(canvas);
  function paper(song,english){
    const key=song.id+'-'+english;if(cache.has(key))return cache.get(key);
    const c=document.createElement('canvas');c.width=720;c.height=190;const p=c.getContext('2d');paintPaper(p,c.width,c.height,'#fffdf2',42);
    p.fillStyle='#244b60';p.textAlign='center';p.textBaseline='middle';
    if(english){p.font='italic 49px Georgia,serif';const words=song.id==='yesterday'?['Yesterday','Once More']:song.id==='heart'?['My Heart','Will Go On']:['',''];words.forEach((t,i)=>p.fillText(t,360,59+i*65));if(!song.english){p.strokeStyle='#8da2a3';p.lineWidth=1;p.beginPath();p.moveTo(190,98);p.lineTo(530,98);p.stroke();}}
    else{p.font='48px "PingFang SC",serif';p.fillText(song.title,360,83);}
    cache.set(key,c);return c;
  }
  function render(state){
    last=state;const {song,progress=0,showEnglish=false}=state;g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,width,height);if(!song)return;
    let turn=showEnglish?1:clamp((progress-.08)/.12);if(reducedMotion)turn=turn>=.5?1:0;
    canvas.dataset.turn=turn.toFixed(4);canvas.dataset.source=song.id;
    const front=paper(song,false),back=paper(song,true),h=height-3;
    // The incoming English belt is fixed under the moving Chinese strip.
    g.drawImage(back,0,0,width,h);
    if(turn<1){
      // Material rows climb into a curled lip; print and fibre bend together.
      const travel=turn*h*1.35;
      for(let v=0;v<front.height;v+=2){const y=v/front.height*h-travel;const curl=Math.max(0,14-y);const yy=y<14?14-Math.sin(clamp(curl/25)*Math.PI/2)*14:y;const sy=Math.max(.12,y<14?Math.cos(clamp(curl/25)*Math.PI/2):1);if(y< -23)continue;
        const inset=y<14?Math.sin(clamp(curl/25)*Math.PI)*2:0;g.drawImage(front,0,v,front.width,2,inset,yy,width-inset*2,2/front.height*h*sy+.4);
      }
      // Top curl reveals a very thin unprinted back, with restrained self-shadow.
      if(turn>0){g.fillStyle='#e1dfce';g.fillRect(0,0,width,1.4);}
    }
    const shade=g.createLinearGradient(0,0,0,9);shade.addColorStop(0,'#274b601b');shade.addColorStop(1,'#274b6000');g.fillStyle=shade;g.fillRect(0,0,width,9);
  }
  return{render,destroy(){ro.disconnect();cache.clear();}};
}
