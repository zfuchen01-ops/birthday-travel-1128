import {paintPaper} from './paper-material.js';
/** The note is fed through one slot; its material rows curve around the lip. */
export function mountRadioPaper(root,{reducedMotion=false,onReady=()=>{}}={}){
  const form=root.querySelector('.radio-note'),wrap=root.querySelector('.radio-paper-wrap');
  const canvas=document.createElement('canvas');canvas.className='radio-note-surface';canvas.setAttribute('aria-hidden','true');wrap.append(canvas);
  let frame=0,start=0,elapsed=0,paused=false,running=false,done=false,texture=null,w=0,h=0;
  const ctx=canvas.getContext('2d');
  function prepare(){
    w=form.offsetWidth;h=form.offsetHeight;const ratio=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*ratio);canvas.height=Math.round((h+14)*ratio);canvas.style.width=w+'px';canvas.style.height=(h+14)+'px';ctx.setTransform(ratio,0,0,ratio,0,0);
    texture=document.createElement('canvas');texture.width=w*2;texture.height=h*2;const g=texture.getContext('2d');g.scale(2,2);paintPaper(g,w,h,'#fffdf3');
    g.strokeStyle='#82978f66';g.lineWidth=.6;g.strokeRect(.5,0,w-1,h-.5);g.fillStyle='#193a58';g.textAlign='center';g.font='18px "PingFang SC",sans-serif';
    const label=form.querySelector('.radio-note-line'),button=form.querySelector('button');
    g.fillText('愿你，____。',w/2,label.offsetTop+27);
    g.fillStyle='#f5dc64';g.fillRect(button.offsetLeft,button.offsetTop,button.offsetWidth,button.offsetHeight);g.strokeRect(button.offsetLeft,button.offsetTop,button.offsetWidth,button.offsetHeight);g.fillStyle='#193a58';g.font='11px "PingFang SC",sans-serif';g.fillText('填好了',w/2,button.offsetTop+button.offsetHeight/2+4);
  }
  function draw(){
    const p=Math.min(1,elapsed/(reducedMotion?45:820));const e=1-(1-p)**2,travel=e*h,settle=Math.sin(p*Math.PI)*5;
    ctx.clearRect(0,0,w,h+14);
    // Texture coordinates move with the paper, never through a stationary mask.
    for(let i=0;i<100;i++){
      const v0=i/100,v1=(i+1)/100,s0=v0*h-h+travel,s1=v1*h-h+travel;if(s1<0)continue;
      const curl=s=>s-7*(1-Math.exp(-Math.max(0,s)/19))*(1-e)+Math.sin(Math.max(0,s)/h*Math.PI)*settle;
      const y0=curl(Math.max(0,s0)),y1=curl(s1),bow=Math.sin(v0*Math.PI)*settle*.25;
      ctx.drawImage(texture,0,Math.max(v0,1-e)*texture.height,texture.width,(v1-Math.max(v0,1-e))*texture.height,bow,y0,w-bow*2,Math.max(.3,y1-y0+.25));
      ctx.fillStyle=`rgba(30,52,65,${.09*Math.exp(-s1/14)*(1-e)})`;ctx.fillRect(bow,y0,w-bow*2,y1-y0);
    }
    root.dataset.noteProgress=p.toFixed(3);
    if(p>=1){running=false;done=true;root.classList.remove('radio-note-running');canvas.hidden=true;onReady();}
  }
  function tick(now){frame=0;if(paused||!running)return;if(start)elapsed+=Math.min(60,now-start);start=now;draw();if(running)frame=requestAnimationFrame(tick);}
  return {play(){if(done||running)return;prepare();running=true;root.classList.add('radio-note-running');frame=requestAnimationFrame(tick);},suspend(){paused=true;cancelAnimationFrame(frame);start=0;},resume(){paused=false;start=0;if(running)frame=requestAnimationFrame(tick);},destroy(){cancelAnimationFrame(frame);canvas.remove();}};
}
