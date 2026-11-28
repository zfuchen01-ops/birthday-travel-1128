import {paperContact,stopPaperSound} from '../sound/paper-sound.js';
import {mountPaperLyrics} from '../music/paper-lyrics.js';
import {confirmAndContinue} from './continue-button.js';
/** A record that can be spun in either direction and reveals a pictorial clue, and keeps its state between visits. */
export function mountRecordPuzzle(container, {onSolve, onContinue, getContinueLabel, onSignal, reducedMotion = false, music} = {}) {
  container.innerHTML = `<div class="record-puzzle"><div class="record-table"><span class="reading-mark" aria-hidden="true">◀</span><span class="window-word" aria-hidden="true">♪</span><button class="record-disc" type="button" aria-label="转动唱片，手滑转动，左右方向键每次转动20度"><span class="record-rings" aria-hidden="true"></span><span class="record-center" aria-hidden="true">SIDE<br><b>B</b><i></i></span><span class="record-notch" aria-hidden="true"></span><span class="record-etch etch-one" aria-hidden="true">33⅓ RPM</span><span class="record-etch etch-two" aria-hidden="true">A SONG FROM FAR AWAY</span></button></div><div class="record-controls"><span class="record-start-hint">轻拨一下唱片</span></div><div class="record-memories" aria-label="生日图案"><button type="button" class="memory-object memory-calendar" aria-label="撕下日历，翻到十一月二十八日"><span class="calendar-binding"><i></i><i></i></span><span class="calendar-still"><i>NOV</i><b>28</b></span><span class="calendar-page"><i>NOV</i><b>27</b></span><span class="calendar-curl" aria-hidden="true"></span></button><button type="button" class="memory-object memory-candle" aria-label="点亮蜡烛"><span class="candle-glow" aria-hidden="true"></span><span class="candle-body"><i></i></span><span class="candle-wick" aria-hidden="true"></span><span class="candle-flame" aria-hidden="true"><i></i></span><span class="candle-spark" aria-hidden="true"></span></button><button type="button" class="memory-object memory-gift" aria-label="打开礼物"><span class="gift-sparkles" aria-hidden="true"><i></i><i></i><i></i></span><span class="gift-inside" aria-hidden="true">✦</span><span class="gift-box"><i></i></span><span class="gift-lid"><i></i><b></b></span></button></div><form class="record-word-form" novalidate><label for="record-word"></label><div><input id="record-word" name="word" type="text" placeholder="填写歌名" aria-label="填写这一关的歌名" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="40" enterkeyhint="done"><button type="submit">填好了</button></div><p class="record-word-message" role="status"></p></form></div>`;
  if(!document.querySelector('link[data-whistle-style]')){const link=document.createElement('link');link.rel='stylesheet';link.href=new URL('./whistle.css',import.meta.url);link.dataset.whistleStyle='';document.head.append(link);}
  const introPanel=document.createElement('div');introPanel.className='record-whistle-intro';
  introPanel.innerHTML=`<div class="whistle-paper-sleeve" aria-hidden="true"><i>33⅓</i></div><button class="birthday-whistle" type="button" aria-label="点响下一段前奏"><svg viewBox="0 0 240 220" aria-hidden="true"><defs><linearGradient id="whistle-cream" x2=".3" y2="1"><stop stop-color="#fffdf4"/><stop offset="1" stop-color="#ede4c9"/></linearGradient></defs><path class="whistle-cord" d="M171 76C193 49 193 21 174 28S153 57 166 68C185 86 191 105 190 127"/><ellipse class="whistle-shadow" cx="122" cy="175" rx="62" ry="9"/><g class="whistle-body"><path d="M178 112L209 97Q217 96 216 106L209 128L174 139" fill="#df8a73" stroke="#b87260" stroke-width="1"/><path d="M55 126Q58 75 114 79Q138 53 161 72Q185 82 181 119Q179 161 120 168Q73 172 55 147L39 144L51 132Z" fill="url(#whistle-cream)" stroke="#acb5a2" stroke-width="1"/><path d="M62 146Q102 175 156 151" fill="none" stroke="#d3c8ac" stroke-width="2"/><path d="M88 104Q121 94 144 115Q130 147 94 141Q80 129 88 104Z" fill="#eee9d4" stroke="#cbc6ae" stroke-width="1"/><path d="M92 106Q113 101 132 113" fill="none" stroke="#fffdf5" stroke-width="2"/><circle cx="157" cy="89" r="3" fill="#244b5a"/><ellipse cx="169" cy="72" rx="5" ry="3" fill="#fffdf4" stroke="#acb5a2"/><path d="M192 114l13-6" stroke="#ac614e" stroke-width="3" stroke-linecap="round"/></g><path d="M190 127l-8 18" stroke="#b79c76" fill="none"/><g transform="translate(169 143) rotate(12)"><path d="M0 0h29v30H0z" fill="#f6d676" stroke="#d6bd6e" stroke-width=".6"/><text x="14" y="21" text-anchor="middle" font-size="17" fill="#355060">♪</text></g></svg></button><div class="whistle-phrases" aria-hidden="true"></div><p class="whistle-caption" role="status">点响这一段前奏</p><div class="whistle-links"><button type="button" class="whistle-skip">直接听歌</button><button type="button" class="whistle-again">再点一遍</button></div></div>`;
  container.querySelector('.record-puzzle').prepend(introPanel);
  const controller=new AbortController(),options={signal:controller.signal};
  const disc=container.querySelector('.record-disc'),puzzle=container.querySelector('.record-puzzle');
  const whistle=container.querySelector('.birthday-whistle'),caption=container.querySelector('.whistle-caption');
  let introUnsubscribe=()=>{},introComplete=false,pressAnimation=null;
  function introState(value){
    if(!value)return;const was=introComplete;introComplete=value.done;if(was&&!value.done){spinStarted=false;velocity=0;run();}
    puzzle.dataset.prelude=value.done?'complete':'waiting';puzzle.dataset.preludeMode=value.mode;
    for(const selector of ['.record-controls','.record-memories','.record-word-form'])container.querySelector(selector).inert=!value.done;
    disc.disabled=!value.done;
    const marks=container.querySelector('.whistle-phrases');
    if(marks.children.length!==value.count)marks.innerHTML=Array.from({length:value.count},()=>'<i></i>').join('');
    [...marks.children].forEach((mark,i)=>{mark.dataset.heard=String(i<value.index);mark.dataset.current=String(i===value.index&&['playing','continuous'].includes(value.mode));});
    caption.textContent=value.mode==='error'?value.error:value.mode==='loading'?'正在准备声音…':value.mode==='paused'?'声音已暂停':value.mode==='waiting'?'再点一下':value.queued?'下一段已接上':value.mode==='playing'?'♪':value.done?'': '点响这一段前奏';
    whistle.setAttribute('aria-label',value.done?'哨子挂件，点按轻晃':value.mode==='error'?'重试前奏':'点响下一段前奏');

  }
  whistle.addEventListener('keydown',event=>{if(event.repeat&&(event.key===' '||event.key==='Enter'))event.preventDefault();},options);
  whistle.addEventListener('click',()=>{pressAnimation?.cancel();if(!reducedMotion)pressAnimation=whistle.querySelector('.whistle-body').animate([{transform:'translate(0,0) rotate(0deg)'},{offset:.22,transform:'translate(1px,3px) rotate(4deg)'},{offset:.7,transform:'translate(0,-1px) rotate(-1deg)'},{transform:'none'}],{duration:350,easing:'ease-out'});if(!introComplete)void music?.triggerBirthday?.();},options);
  container.querySelector('.whistle-skip').addEventListener('click',()=>void music?.skipBirthdayIntro?.(),options);
  container.querySelector('.whistle-again').addEventListener('click',()=>{stop();spinStarted=false;run();void music?.restartChapter?.('birthday');},options);
  const TAP_SLOP=11,VELOCITY_WINDOW=120;
  let angle=-112.5,total=0,solved=false,drag=null,velocity=0,frame=0,lastTime=0,suspended=false,destroyed=false,composing=false;
  let spinStarted=false,armTravel=0,armLift=1,needleDown=false,soundAction=0;
  const tone=document.createElementNS('http://www.w3.org/2000/svg','svg');tone.setAttribute('viewBox','0 0 300 320');tone.classList.add('record-tonearm');tone.setAttribute('aria-hidden','true');
  tone.innerHTML='<ellipse cx="266" cy="48" rx="16" ry="14" fill="#bec3b5" stroke="#738781"/><circle cx="266" cy="46" r="9" fill="#eeeadd" stroke="#a0aba1"/><path d="M262 222h16m-8-6v12" stroke="#7b8983" stroke-width="3"/><g class="tone-moving"><path class="arm-stick" d="M266 46L274 99L266 213"/><path class="arm-edge" d="M264 49L271 99L263 211"/><path d="M258 208l16 2-2 18-16-2z" fill="#284957"/><path d="M264 226v7" stroke="#273c45" stroke-width="1"/><ellipse class="needle-contact" cx="264" cy="234" rx="3.2" ry="1.6" fill="#263e4c55"/><circle cx="264" cy="232" r="1" fill="#d36f4e"/></g>';
  container.querySelector('.record-table').append(tone);
  const lyricHost=document.createElement('div');lyricHost.className='record-sleeve-lyric';container.querySelector('.record-controls').before(lyricHost);
  const lyrics=mountPaperLyrics(lyricHost,{music,id:'birthday',direction:'right',enabled:()=>introComplete,reducedMotion});
  function media(){return music?.snapshot?.('birthday')||{playing:true,paused:false,currentTime:0,duration:1};}
  function run(){if(!frame&&!suspended&&!destroyed)frame=requestAnimationFrame(coast);}

  const word=container.querySelector('#record-word'), message=container.querySelector('.record-word-message');
  const memories=[...container.querySelectorAll('.memory-object')],uncovered=new Set(),memoryAnimations=new Map();
  const playingAnimations=new Set();
  function playMemory(index){
    if(destroyed||suspended)return;
    const item=memories[index];uncovered.add(index);item.classList.add('appeared');
    const previous=memoryAnimations.get(index)||[];previous.forEach(a=>{playingAnimations.delete(a);a.cancel();});
    const list=[];memoryAnimations.set(index,list);
    function motion(node,frames,duration,delay=0){
      if(reducedMotion)return;
      const a=node.animate(frames,{duration,delay,fill:'both',easing:'cubic-bezier(.22,.7,.25,1)'});list.push(a);playingAnimations.add(a);
      a.onfinish=()=>{playingAnimations.delete(a);};
    }
    item.dataset.revealed='true';
    if(index===0){
      motion(item.querySelector('.calendar-page'),[{transform:'translate(0,0) rotate(0deg) rotateX(0deg)',opacity:1},{offset:.28,transform:'translate(1px,2px) rotate(-3deg) rotateX(-25deg)',opacity:1},{offset:.7,transform:'translate(8px,39px) rotate(16deg) rotateX(-70deg)',opacity:.95},{transform:'translate(23px,69px) rotate(30deg) rotateX(-105deg)',opacity:0}],1150);
      motion(item.querySelector('.calendar-curl'),[{opacity:0,transform:'scaleX(.3)'},{offset:.3,opacity:1,transform:'scaleX(1)'},{opacity:0,transform:'translateY(25px) scaleX(.2)'}],650);
    }else if(index===1){
      motion(item.querySelector('.candle-flame'),[{opacity:0,transform:'scale(.1)'},{offset:.48,opacity:1,transform:'scale(1.25)'},{transform:'scale(1)',opacity:1}],660);
      motion(item.querySelector('.candle-glow'),[{opacity:0,transform:'scale(.1)'},{opacity:1,transform:'scale(1)'}],900);
      motion(item.querySelector('.candle-spark'),[{opacity:1,transform:'translate(-10px,5px) scale(0)'},{offset:.3,opacity:1,transform:'translate(-4px,0) scale(1.2)'},{opacity:0,transform:'translate(3px,-10px) scale(.2)'}],500);
    }else{
      motion(item.querySelector('.gift-lid'),[{transform:'translateY(0) rotate(0deg)'},{offset:.2,transform:'translateY(-3px) rotate(-4deg)'},{offset:.58,transform:'translate(-4px,-28px) rotate(-17deg)'},{transform:'translate(-7px,-32px) rotate(-18deg)'}],1000);
      motion(item.querySelector('.gift-inside'),[{transform:'translateY(15px) scale(.2)',opacity:0},{offset:.6,transform:'translateY(-12px) scale(1.18)',opacity:1},{transform:'translateY(-8px) scale(1)',opacity:1}],1000,180);
      item.querySelectorAll('.gift-sparkles i').forEach((dot,i)=>motion(dot,[{transform:'translateY(12px) scale(0)',opacity:0},{offset:.5,transform:`translate(${[-9,0,9][i]}px,${[-18,-28,-15][i]}px) scale(1)`,opacity:1},{transform:`translate(${[-16,1,17][i]}px,${[-33,-42,-29][i]}px) scale(.3)`,opacity:0}],900,300+i*90));
    }
  }
  memories.forEach((item,i)=>item.addEventListener('click',()=>playMemory(i),options));
  function update(delta=0){
    angle+=delta;total+=Math.abs(delta);disc.style.setProperty('--rotation',`${angle}deg`);
    disc.dataset.velocity=velocity.toFixed(3);
    const alignment=(Math.cos(angle*Math.PI/180)+1)/2;
    puzzle.style.setProperty('--alignment',String(.15+alignment*.85));
    onSignal?.({clarity:Math.min(1,Math.abs(velocity)/4+.15)});
    memories.forEach((item,i)=>{if(total>=(i+1)*70&&!uncovered.has(i))playMemory(i);});
  }
  function stop(){cancelAnimationFrame(frame);frame=0;velocity=0;disc.dataset.velocity='0';}
  function coast(time){
    frame=0;if(suspended||destroyed)return;const step=Math.min(40,time-lastTime||16.67)/16.67;lastTime=time;
    const state=media(),playing=spinStarted&&state.playing;
    if(!drag){const target=playing?(reducedMotion?.32:1.2):0;velocity+=(target-velocity)*(1-Math.exp(-step*16.67/(playing?180:130)));if(Math.abs(velocity)>.002)update(velocity*step);}
    const fraction=state.duration?state.currentTime/state.duration:0,targetArm=spinStarted&&!state.ended?1:0;
    armTravel+=(targetArm-armTravel)*(1-Math.exp(-step*16.67/200));
    const liftTarget=playing&&armTravel>.96?0:1;armLift+=(liftTarget-armLift)*(1-Math.exp(-step*16.67/100));
    const armAngle=armTravel*(32+fraction*12);
    tone.querySelector('.tone-moving').setAttribute('transform',`rotate(${armAngle.toFixed(3)} 266 46) translate(0 ${(-4*armLift).toFixed(2)})`);
    const nowDown=playing&&armLift<.12;if(nowDown&&!needleDown)paperContact(puzzle,`needle-${soundAction++}`,'needle-down',.08);if(needleDown&&!nowDown&&!state.userPaused)paperContact(puzzle,`needle-${soundAction++}`,'needle-up',.07);needleDown=nowDown;
    tone.querySelector('.needle-contact').style.opacity=String(1-armLift);
    tone.dataset.state=!spinStarted?'rest':!state.playing?'lifted':armTravel<.96?'moving':'groove';tone.dataset.angle=armAngle.toFixed(3);tone.dataset.lift=armLift.toFixed(3);tone.dataset.mediaTime=state.currentTime.toFixed(3);
    puzzle.dataset.spin=spinStarted?'latched':'waiting';puzzle.dataset.visualSpeed=velocity.toFixed(3);run();
  }
  function pointerAngle(event){const r=drag?.bounds||disc.getBoundingClientRect();return Math.atan2(event.clientY-r.top-r.height/2,event.clientX-r.left-r.width/2)*180/Math.PI;}
  function recentVelocity(current,now){
    // Fit the recent path, including the release point. A final stationary
    // pointermove cannot erase a flick; a deliberate >120 ms pause can.
    const samples=current.samples.filter(sample=>sample.time>=now-VELOCITY_WINDOW);
    if(!samples.length)return 0;
    if(samples.at(-1).time<now)samples.push({time:now,value:current.travel});
    if(samples.length<2)return 0;
    const meanT=samples.reduce((sum,s)=>sum+s.time,0)/samples.length;
    const meanV=samples.reduce((sum,s)=>sum+s.value,0)/samples.length;
    let numerator=0,denominator=0;
    for(const sample of samples){const dt=sample.time-meanT;numerator+=dt*(sample.value-meanV);denominator+=dt*dt;}
    return denominator>1?Math.max(-14,Math.min(14,numerator/denominator*16.67)):0;
  }
  disc.addEventListener('pointerdown',event=>{
    if(suspended||destroyed||drag||event.button!==0||event.isPrimary===false)return;
    event.preventDefault();velocity=0;
    const now=performance.now(),bounds=disc.getBoundingClientRect();
    drag={bounds,id:event.pointerId,angle:pointerAngle(event),started:now,startX:event.clientX,startY:event.clientY,
      distance:0,active:false,travel:0,startScroll:container.closest('#clue-sheet')?.scrollTop||0,centerGrab:Math.hypot(event.clientX-bounds.left-bounds.width/2,event.clientY-bounds.top-bounds.height/2)<disc.clientWidth*.24,mode:null,samples:[{time:now,value:0}]};
    disc.dataset.gesture='pending';
    disc.setPointerCapture(event.pointerId);disc.classList.add('dragging');
  },options);
  disc.addEventListener('pointermove',event=>{
    if(!drag||drag.id!==event.pointerId)return;
    event.preventDefault();
    drag.distance=Math.max(drag.distance,Math.hypot(event.clientX-drag.startX,event.clientY-drag.startY));
    if(!drag.active&&drag.distance<=TAP_SLOP)return;
    if(!drag.mode)drag.mode=drag.centerGrab&&Math.abs(event.clientY-drag.startY)>Math.abs(event.clientX-drag.startX)*1.5?'scroll':'spin';
    if(drag.mode==='scroll'){const sheet=container.closest('#clue-sheet');if(sheet)sheet.scrollTop=drag.startScroll-(event.clientY-drag.startY);return;}
    drag.active=true;spinStarted=true;disc.dataset.gesture='dragging';run();
    const next=pointerAngle(event);let delta=next-drag.angle;if(delta>180)delta-=360;if(delta< -180)delta+=360;
    const now=performance.now();drag.travel+=delta;drag.samples.push({time:now,value:drag.travel});
    while(drag.samples.length>1&&drag.samples[1].time<now-VELOCITY_WINDOW)drag.samples.shift();
    velocity=recentVelocity(drag,now);drag.angle=next;update(delta);
  },options);
  function release(event){
    if(!drag||event.pointerId!==drag.id)return;
    const current=drag,pointerId=drag.id,now=performance.now();drag=null;disc.classList.remove('dragging');
    disc.dataset.gesture='idle';
    if(disc.hasPointerCapture(pointerId))disc.releasePointerCapture(pointerId);
    if(event.type!=='pointerup'||suspended||destroyed){velocity=0;run();return;}
    if(current.active){spinStarted=true;velocity=recentVelocity(current,now);}else velocity=0;
    run();
  }
  disc.addEventListener('pointerup',release,options);disc.addEventListener('pointercancel',release,options);disc.addEventListener('lostpointercapture',release,options);
  disc.addEventListener('keydown',event=>{if(['ArrowRight','ArrowLeft'].includes(event.key)&&introComplete){event.preventDefault();spinStarted=true;velocity=0;update(event.key==='ArrowRight'?20:-20);run();}},options);
  word.addEventListener('compositionstart',()=>{composing=true;},options);
  word.addEventListener('compositionend',()=>{composing=false;},options);
  word.addEventListener('input',()=>{message.textContent='';word.removeAttribute('aria-invalid');},options);
  container.querySelector('.record-word-form').addEventListener('submit',event=>{
    event.preventDefault();if(solved||destroyed||suspended||composing||!introComplete)return;
    const value=word.value.normalize('NFKC').toLowerCase().replace(/[^a-z]/g,'');
    if(value!=='birthday'){message.textContent='再听听音乐，看看图案。';word.setAttribute('aria-invalid','true');return;}
    solved=true;puzzle.classList.add('solved');word.value='birthday';word.readOnly=true;
    confirmAndContinue(container.querySelector('.record-word-form button'),{label:getContinueLabel,onContinue,signal:controller.signal});
    message.textContent='';onSolve?.();
  },options);
  update();run();
  introUnsubscribe=music?.subscribeBirthday?.(introState)||(()=>{});
  if(!music){introState({done:true,index:0,count:0,mode:'complete'});}
  return {suspend(){stopPaperSound(puzzle);needleDown=false;suspended=true;lyrics.suspend();tone.querySelector('.tone-moving').style.transition='transform .35s ease';tone.querySelector('.tone-moving').setAttribute('transform','rotate(0 266 46) translate(0 -4)');armTravel=0;armLift=1;music?.suspendBirthday?.();puzzle.classList.add('record-suspended');playingAnimations.forEach(a=>a.pause());stop();if(drag){const id=drag.id;drag=null;if(disc.hasPointerCapture(id))disc.releasePointerCapture(id);}disc.classList.remove('dragging');},resume(){suspended=false;lyrics.resume();tone.querySelector('.tone-moving').style.transition='';lastTime=0;run();puzzle.classList.remove('record-suspended');playingAnimations.forEach(a=>a.play());update();},destroy(){stopPaperSound(puzzle);destroyed=true;lyrics.destroy();introUnsubscribe();music?.suspendBirthday?.();pressAnimation?.cancel();stop();controller.abort();memoryAnimations.forEach(list=>list.forEach(a=>a.cancel()));memoryAnimations.clear();playingAnimations.clear();}};
}
