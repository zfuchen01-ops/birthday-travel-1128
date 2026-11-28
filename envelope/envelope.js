import {MAP_STOPS} from './map-labels.js';
import {mountFoldPaper} from './fold-paper.js';

const clamp=value=>Math.max(0,Math.min(1,value));
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
const between=(t,start,end)=>smooth((t-start)/(end-start));
const mix=(a,b,t)=>a+(b-a)*t;
let prepared;
export function prepareEnvelopeAssets(){
  return prepared??=Promise.all(['landscape-map-raster.png','landscape-map-night-raster.png','landscape-map-back.svg'].map(name=>{
    const image=new Image();image.src=new URL(name,import.meta.url).href;
    return image.decode().catch(()=>{});
  }));
}

/** The call's paper cover and the landscape map share one moving footprint. */
export function mountEnvelope(container,{onNight=()=>{},onComplete=()=>{},onFrame=()=>{},onUnfold=()=>{},callCard=null,reducedMotion=false,particles=null,manual=false,autoParticles=true,deferred=false}={}){
  const root=document.createElement('section');
  root.className=`fold-scene${reducedMotion?' reduce-motion':''}${callCard?' from-call':''}`;
  root.dataset.step=callCard?'call':'sealed';
  root.setAttribute('aria-label','电话纸卡沿五道相连折缝展开横向地图');
  root.innerHTML='<div class="fold-wash" aria-hidden="true"><div class="fold-halo"></div><div class="fold-day"></div><div class="fold-night-wash"></div></div><div class="fold-shadow" aria-hidden="true"></div><div class="fold-canvas" aria-hidden="true"></div><p class="sr-only" role="status" aria-live="polite"></p>';
  let source=null,activated=!deferred,targetCache=null;
  if(deferred)root.style.visibility='hidden';
  container.append(root);
  const canvas=root.querySelector('.fold-canvas'),status=root.querySelector('[role="status"]');
  const paper=mountFoldPaper(canvas,{foldProgress:1});
  const INTRO=callCard?(reducedMotion?250:350):0;
  const OPEN_END=reducedMotion?1600:6400,DURATION=reducedMotion?2100:8000;
  let destroyed=false,completed=false,nightStarted=false,frame=0,start=0,assetsReady=false,pendingTime=0;
  let leafStarted=false,flowerStarted=false,lastStep='',unfolded=false,cardRestored=false;
  let travelLight=null;
  const atlas=container.querySelector('#night-atlas');
  function activate(){
    if(destroyed)return;activated=true;root.style.visibility='';
    if(callCard&&!source){source={x:callCard.offsetLeft+callCard.offsetWidth/2,y:callCard.offsetTop+callCard.offsetHeight/2,width:callCard.offsetWidth,height:callCard.offsetHeight,style:callCard.getAttribute('style')};container.classList.remove('call-morphed');container.classList.add('call-morphing');}
  }
  if(!deferred)activate();
  const targetObserver=new ResizeObserver(()=>{targetCache=null;});targetObserver.observe(container);if(atlas)targetObserver.observe(atlas);
  function restoreCard(){
    if(!callCard||!source||cardRestored)return;cardRestored=true;
    if(source.style===null)callCard.removeAttribute('style');else callCard.setAttribute('style',source.style);
    container.classList.remove('call-morphing');container.style.removeProperty('--call-heading');
  }
  function target(){
    if(targetCache)return targetCache;
    // Use the flat atlas's layout coordinates, not its incoming CSS zoom.
    // That zoom used to move the folded map below the phone viewport.
    const host=root.getBoundingClientRect();
    return targetCache={x:atlas?atlas.offsetLeft:host.width/2,y:atlas?atlas.offsetTop:host.height/2,width:atlas?.offsetWidth||host.width*.88,host};
  }
  function state(name,text){if(lastStep===name)return;lastStep=name;root.dataset.step=name;if(text)status.textContent=text;}
  function burst(key,kind){
    const stop=MAP_STOPS.find(item=>item.key===key);
    if(!stop||!particles)return;
    const position=paper.projectMapPoint(stop.x,stop.y),host=container.getBoundingClientRect();
    particles.burst({x:position.x-host.left,y:position.y-host.top,kind});
  }
  function render(elapsed){
    const t=target(),local=Math.max(0,elapsed-INTRO);
    const morphing=Boolean(callCard&&elapsed<INTRO);
    // F→E→D→C→B→A. Each hinge gets a short turn followed by a visible rest.
    const turnTimes=reducedMotion?[0,180,360,540,720,1050]:[0,480,960,1440,1920,3120];
    const turnTime=Math.max(0,elapsed-INTRO);
    let segment=0;while(segment<4&&turnTime>=turnTimes[segment+1])segment++;
    const f=smooth(clamp((turnTime-turnTimes[segment])/(turnTimes[segment+1]-turnTimes[segment])/.85));
    const p=clamp((elapsed-INTRO)/(OPEN_END-INTRO));
    const foldProgress=1-(segment+f)/5;
    let night=0,settle=between(elapsed,OPEN_END,OPEN_END+600);
    const zoom=smooth(p),calm=1-smooth(p);
    let pose={x:t.x,y:t.y,width:mix(t.host.width*1.4,t.width,smooth(clamp(turnTime/turnTimes[5]))),stretchY:1,
      rotateX:reducedMotion?0:5*calm,rotateY:0,rotateZ:reducedMotion?0:-3*calm,opacity:1};
    if(morphing){
      unfolded=false;cardRestored=false;container.classList.remove('call-morphed');container.classList.add('call-morphing');
      const travel=between(elapsed,0,INTRO),shape=between(elapsed,INTRO*.1,INTRO);
      const x=mix(source.x,t.x,travel),y=mix(source.y,t.y,travel);
      pose={...pose,x,y,rotateX:0,rotateZ:-3*travel};
      paper.update({foldProgress:1,pose});
      const box=paper.bounds,width=mix(source.width,box.width,shape),height=mix(source.height,box.height,shape);
      const cover=1-between(elapsed,INTRO*.35,INTRO),ink=1-between(elapsed,0,INTRO*.6);
      callCard.style.transition='none';
      callCard.style.transform=`translate3d(${x-source.x}px,${y-source.y}px,0) rotate(${-3*travel}deg) scale(${width/source.width},${height/source.height})`;
      callCard.style.setProperty('--call-cover',String(cover));callCard.style.setProperty('--call-ink',String(ink));
      callCard.style.boxShadow=`0 3px 8px rgba(50,67,70,${.12*cover})`;
      root.dataset.callInk=ink.toFixed(4);root.dataset.callCover=cover.toFixed(4);
      root.dataset.callPose=JSON.stringify({x,y,width,height,angle:-3*travel});
      state('call-print');
    }else{
      if(!unfolded){unfolded=true;if(callCard)container.classList.add('call-morphed');onUnfold();restoreCard();}
      state(p>=1?'unfolded':['short-top','right-in','lower-up','large-left','diagonal-bottom'][segment],p>=1?'地图已经展开。':'纸张沿共享折缝展开。');
    }
    if(travelLight){night=travelLight.night;root.dataset.travelLight='true';root.style.setProperty('--paper-warmth',String(travelLight.warmth));}
    if(!morphing)paper.update({foldProgress,night,pose});
    const day=callCard?between(elapsed,INTRO*.15,INTRO+650):1;
    root.style.setProperty('--fold-day',String(day));root.style.setProperty('--fold-halo',String((1-day)*.5));
    root.style.setProperty('--fold-halo-y',`${pose.y}px`);root.style.setProperty('--fold-night',String(night));
    root.style.setProperty('--fold-shadow',String((1-settle)*.06));
    root.dataset.elapsed=String(Math.round(elapsed));root.dataset.foldElapsed=String(Math.round(local));
    root.dataset.transitionElapsed=String(Math.round(Math.min(elapsed,INTRO)));root.dataset.wash=day.toFixed(4);
    if(autoParticles&&!leafStarted&&p>.5){leafStarted=true;burst('phone','ginkgo');}
    if(autoParticles&&!flowerStarted&&p>.88){flowerStarted=true;burst('wish','kapok');}
    const isNight=night>.45;root.classList.toggle('fold-night',isNight);
    if(isNight&&!nightStarted){nightStarted=true;onNight();}else if(!isNight)nightStarted=false;
    if(manual||!morphing)onFrame({paper,elapsed,night,progress:clamp(elapsed/DURATION),transitionElapsed:Math.min(elapsed,INTRO),morphing:Boolean(morphing)});
  }
  function applyTime(elapsed){
    if(destroyed||!activated)return;
    if(elapsed<DURATION)completed=false;
    render(elapsed);
    if(!destroyed&&elapsed>=DURATION){state('complete');if(!completed){completed=true;onComplete();}}
  }
  function tick(now){
    frame=0;if(destroyed)return;
    const elapsed=Math.max(0,Math.min(DURATION,now-start));applyTime(elapsed);
    if(!destroyed&&elapsed<DURATION)frame=requestAnimationFrame(tick);
  }
  function seek(ms,lighting){
    if(destroyed||!Number.isFinite(ms))return;
    pendingTime=Math.max(0,Math.min(DURATION,ms));
    if(lighting)travelLight=lighting;
    if(!assetsReady)return pendingTime;
    if(!manual)start=performance.now()-pendingTime;
    applyTime(pendingTime);return pendingTime;
  }
  const ready=Promise.all([prepareEnvelopeAssets(),paper.ready]).then(()=>{
    if(destroyed)return;assetsReady=true;root.classList.add('fold-visible');start=performance.now()-pendingTime;
    root.dataset.started=String(start);root.dataset.duration=String(DURATION);root.dataset.manual=String(manual);
    applyTime(pendingTime);if(!manual&&!destroyed&&pendingTime<DURATION)frame=requestAnimationFrame(tick);
  });
  return {paper,ready,activate,duration:DURATION,seek,destroy(){if(destroyed)return;destroyed=true;cancelAnimationFrame(frame);targetObserver.disconnect();restoreCard();paper.destroy();root.remove();}};
}
