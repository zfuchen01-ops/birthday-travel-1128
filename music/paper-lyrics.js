import {cueAt} from './lyric-data.js';
/** Paper is stationary; all text positions are pure functions of the media clock. */
export function mountPaperLyrics(host,{music,id,direction='feed',enabled=()=>true,reducedMotion=false}={}){
 const root=document.createElement('div');root.className=`paper-lyrics paper-lyrics--${direction}`;root.setAttribute('aria-label','歌曲歌词');root.innerHTML='<div class="paper-lyrics-aperture"><span></span></div>';host.append(root);
 const line=root.querySelector('span'),slot=root.firstElementChild;let frame=0,last='',width=280,textWidth=0,suspended=false,destroyed=false;
 const ro=new ResizeObserver(()=>{width=slot.clientWidth;textWidth=line.offsetWidth;});ro.observe(slot);
 function render(){const s=music?.snapshot?.(id),cue=s&&enabled()?cueAt(s.lyricId||s.id,s.lyricTime??s.currentTime):null;const key=cue?`${cue.start}/${cue.text}`:'';
  if(key!==last){line.textContent=cue?.text||'';last=key;textWidth=line.offsetWidth;root.dataset.cue=key;}
  const t=cue?Math.max(0,Math.min(1,((s.lyricTime??s.currentTime)-cue.start)/(cue.end-cue.start))):0;
  const slide=reducedMotion?0:direction==='right'?(t<.09?-18*(1-t/.09):Math.max(0,(t-.86)/.14)*(width+12)):((t<.13?(1-t/.13)*18:t>.84?-(t-.84)/.16*22:0));
  line.style.transform=direction==='right'?`translateX(${slide.toFixed(2)}px)`:`translateY(${slide.toFixed(2)}px)`;
  line.style.opacity=String(!cue?0:reducedMotion?1:direction==='right'?Math.min(1,t/.09):Math.min(1,t/.09,(1-t)/.07));
  root.dataset.mediaTime=(s?.currentTime||0).toFixed(3);root.dataset.direction=direction;root.dataset.offset=slide.toFixed(3);root.dataset.track=s?.lyricId||s?.id||'';
 }
 function tick(){frame=0;if(suspended||destroyed)return;render();frame=requestAnimationFrame(tick);}
 tick();return{root,render,suspend(){suspended=true;cancelAnimationFrame(frame);frame=0;},resume(){if(destroyed)return;suspended=false;if(!frame)tick();},destroy(){destroyed=true;cancelAnimationFrame(frame);ro.disconnect();root.remove();}};
}
