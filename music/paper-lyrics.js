import {lyricFrame,markLyricFrame} from './lyric-state.js';
/** A fixed sheet; modest text travel is a pure function of the audio clock. */
export function mountPaperLyrics(host,{music,id,direction='feed',enabled=()=>true,reducedMotion=false}={}){
 const root=document.createElement('div');root.className=`paper-lyrics paper-lyrics--${direction}`;root.setAttribute('aria-label','歌曲歌词');root.innerHTML='<div class="paper-lyrics-aperture"><span></span></div>';host.append(root);
 const line=root.querySelector('span');let raf=0,last='',suspended=false,destroyed=false;
 function render(){
  root.hidden=!enabled();if(root.hidden)return;
  const state=lyricFrame(music?.snapshot?.(id)||{id});
  if(last!==state.text){line.textContent=state.text;last=state.text;}
  const travel=state.cue&&!reducedMotion?(state.progress-.5)*(direction==='right'?20:8):0;
  line.style.transform=direction==='right'?`translateX(${travel.toFixed(3)}px)`:`translateY(${(-travel).toFixed(3)}px)`;
  line.style.opacity=state.cue?'1':'.62';
  root.dataset.offset=travel.toFixed(3);root.dataset.direction=direction;markLyricFrame(root,state);
 }
 function tick(){raf=0;if(suspended||destroyed)return;render();raf=requestAnimationFrame(tick);}
 tick();return{root,render,suspend(){suspended=true;cancelAnimationFrame(raf);raf=0;},resume(){if(destroyed)return;suspended=false;if(!raf)tick();},destroy(){destroyed=true;cancelAnimationFrame(raf);root.remove();}};
}
