import {paperFriction,paperContact,stopPaperSound} from '../sound/paper-sound.js';
import {confirmAndContinue} from './continue-button.js';
import {EXAMPLE_LYRICS,lyricAt} from './lyric-cues.js';
import {lyricFrame,markLyricFrame} from '../music/lyric-state.js';
import {TRANSLATION_EXAMPLES} from './translation-examples.js';
import {mountTranslationAudio} from './translation-audio.js';
import {songPaper,paperImage,paperGrain} from './paper-material.js';
const SONGS=[
  {id:'yesterday',title:'昨日重现',artist:'Carpenters',english:'Yesterday Once More',color:'#f3d17a'},
  {id:'heart',title:'我心永恒',artist:'Céline Dion',english:'My Heart Will Go On',color:'#9fcbbf'},
  {id:'everyday',title:'天天',artist:'陶喆',english:'',color:'#ef9f89'},
];
let warmed=false;
/** Spread paper printing over idle slices before a user's first grab. */
export function prepareTranslationPaper(){
 if(warmed)return;warmed=true;
 const jobs=[()=>paperGrain(),...SONGS.map(s=>()=>paperImage(songPaper(s))),...SONGS.slice(0,2).map(s=>()=>paperImage(songPaper(s,true)))];
 const schedule=()=>{if(!jobs.length)return;if(window.requestIdleCallback)requestIdleCallback(d=>{if(d.timeRemaining()>7||d.didTimeout)jobs.shift()();schedule();},{timeout:1000});else setTimeout(()=>{jobs.shift()();schedule();},40);};schedule();
}
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const ease=v=>v*v*(3-2*v);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let serial=0;

/* A single thin surface is sampled continuously around each feed roller. */
function mountPaperTransport(canvas){
  const ctx=canvas.getContext('2d'),textures=new Map();let width=330,dpr=1,lastState=null;
  const texture=songPaper;
  function triangle(image,src,dest){
    const [s0,s1,s2]=src,[d0,d1,d2]=dest;
    const a=s1[0]-s0[0],b=s1[1]-s0[1],c=s2[0]-s0[0],d=s2[1]-s0[1],det=a*d-b*c;if(Math.abs(det)<.0001)return;
    const A=((d1[0]-d0[0])*d-(d2[0]-d0[0])*b)/det,B=((d1[1]-d0[1])*d-(d2[1]-d0[1])*b)/det;
    const C=((d2[0]-d0[0])*a-(d1[0]-d0[0])*c)/det,D=((d2[1]-d0[1])*a-(d1[1]-d0[1])*c)/det;
    ctx.save();ctx.beginPath();const cx=(d0[0]+d1[0]+d2[0])/3,cy=(d0[1]+d1[1]+d2[1])/3;
    [d0,d1,d2].forEach((p,i)=>{const dx=p[0]-cx,dy=p[1]-cy,n=Math.hypot(dx,dy)||1;ctx[i?'lineTo':'moveTo'](p[0]+dx/n*.35,p[1]+dy/n*.35)});ctx.closePath();ctx.clip();
    ctx.transform(A,B,C,D,d0[0]-A*s0[0]-C*s0[1],d0[1]-B*s0[0]-D*s0[1]);ctx.drawImage(image,0,0);ctx.restore();
  }
  function surface(image,rows){
    if(rows.length<2)return;
    ctx.save();ctx.shadowColor='#304b532b';ctx.shadowBlur=5;ctx.shadowOffsetY=3;ctx.fillStyle='#fffdf4';ctx.beginPath();rows.forEach((r,i)=>ctx[i?'lineTo':'moveTo'](r.left,r.y));[...rows].reverse().forEach(r=>ctx.lineTo(r.right,r.y));ctx.closePath();ctx.fill();ctx.restore();
    for(let i=0;i<rows.length-1;i++){
      const a=rows[i],b=rows[i+1],v0=a.v*image.height,v1=b.v*image.height;
      triangle(image,[[0,v0],[image.width,v0],[image.width,v1]],[[a.left,a.y],[a.right,a.ry??a.y],[b.right,b.ry??b.y]]);
      triangle(image,[[0,v0],[image.width,v1],[0,v1]],[[a.left,a.y],[b.right,b.ry??b.y],[b.left,b.y]]);
      const shade=Math.abs(b.y-a.y)<1.4?.1:.018;ctx.fillStyle=`rgba(28,49,60,${shade})`;ctx.beginPath();ctx.moveTo(a.left,a.y);ctx.lineTo(a.right,a.ry??a.y);ctx.lineTo(b.right,b.ry??b.y);ctx.lineTo(b.left,b.y);ctx.closePath();ctx.fill();
    }
    ctx.strokeStyle='#74888b80';ctx.lineWidth=.55;for(const side of ['left','right']){ctx.beginPath();rows.forEach((r,i)=>ctx[i?'lineTo':'moveTo'](r[side],side==='right'?(r.ry??r.y):r.y));ctx.stroke();}
  }
  function resize(){const w=canvas.parentElement.clientWidth,nextDpr=Math.min(2,window.devicePixelRatio||1);if(!w||(w===width&&dpr===nextDpr&&canvas.width===Math.round(w*dpr)))return;width=w;dpr=nextDpr;canvas.width=Math.round(w*dpr);canvas.height=Math.round(660*dpr);canvas.style.width=`${w}px`;canvas.style.height='660px';if(lastState)render(lastState);}
  const ro=new ResizeObserver(resize);ro.observe(canvas.parentElement);resize();
  function render(state){lastState=state;const{song,phase='idle',progress=0,drag=null,origin=null}=state;
    ctx.setTransform(dpr,0,0,dpr,0,240*dpr);ctx.clearRect(0,-240,width,660);canvas.dataset.phase=phase;canvas.dataset.progress=progress.toFixed(3);if(!song)return;
    const center=width/2,paperWidth=phase==='eject'?width-6:(origin?.width||drag?.width||128),L=phase==='eject'?104:176,entry=105;
    if(drag){
      const rows=[],bend=drag.bend||0,grab=drag.grabY??.5;
      for(let i=0;i<=40;i++){const v=i/40,free=v-grab,curve=Math.sin(free*Math.PI)*bend,twist=(drag.grabX-.5)*curve*.3;
        rows.push({left:drag.x-paperWidth/2+free*bend*.18,right:drag.x+paperWidth/2+free*bend*.18,y:drag.y-L/2+v*L+curve-twist,ry:drag.y-L/2+v*L+curve+twist,v});}
      ctx.save();ctx.translate(drag.x,drag.y);ctx.rotate(drag.angle||0);ctx.translate(-drag.x,-drag.y);surface(texture(song),rows);ctx.restore();return;
    }
    if(phase==='align'){
      const e=ease(progress),image=texture(song),rows=[],ox=origin?.x??center,oy=origin?.y??entry-L/2,cx=ox+(center-ox)*e,cy=oy+(entry-L/2-oy)*e;for(let i=0;i<=30;i++){const v=i/30,y=cy-L/2+v*L+Math.sin(v*Math.PI)*3*e;const skew=(v-.5)*6*Math.sin(e*Math.PI);rows.push({left:cx-paperWidth/2+skew,right:cx+paperWidth/2+skew,y,v});}surface(image,rows);return;
    }
    if(phase==='feed'){
      const image=texture(song),travel=progress*L,rows=[];
      // Material coordinates stay continuous; only the part outside the mouth is visible.
      for(let i=0;i<=56;i++){
        const v=i/56,s=v*L-L+travel;if(s>0)break;
        const curl=Math.exp(s/20),y=entry+s+13*(1-curl),z=19*curl;
        const scale=1+z/560;rows.push({left:center-paperWidth*scale/2,right:center+paperWidth*scale/2,y,v});
      }
      ctx.save();ctx.beginPath();ctx.rect(0,-240,width,entry+241);ctx.clip();surface(image,rows);ctx.restore();return;
    }
    if(phase==='eject'){
      const image=texture(song,true),travel=progress*L,rows=[],outlet=285;
      for(let i=0;i<=56;i++){
        const v=i/56,s=v*L-L+travel;if(s<0)continue;
        const bend=Math.exp(-s/20),y=outlet+s-8*(1-bend)+Math.sin(s/L*Math.PI)*3,z=15*Math.sin(Math.PI*clamp(s/L));
        const scale=1+z/600;rows.push({left:center-paperWidth*scale/2,right:center+paperWidth*scale/2,y,v});
      }
      ctx.save();ctx.beginPath();ctx.rect(0,outlet,width,390-outlet);ctx.clip();surface(image,rows);ctx.restore();
    }
  }
  return{render,resize,freeze(){ro.disconnect();},destroy(){ro.disconnect();textures.clear();ctx.clearRect(0,0,canvas.width,canvas.height);}};
}

export function mountTranslationMachine(container,{music,onSolve,onContinue,getContinueLabel,onSignal,reducedMotion=false,audioFactory=mountTranslationAudio}={}){
  const doc=container.ownerDocument,id=`translation-machine-${++serial}`;
  if(!doc.querySelector('link[data-translation-machine-style]')){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('./translation-machine.css',import.meta.url).href;link.dataset.translationMachineStyle='';doc.head.append(link);}
  const sheet=container.closest('#clue-sheet');sheet?.setAttribute('data-translation-machine','');
  const root=doc.createElement('section');root.className='wish-puzzle translation-machine';root.style.setProperty('--paper-grain',paperGrain());root.dataset.state='idle';root.dataset.completed='0';
  root.innerHTML=`<header class="tm-heading"><h3>唱片译名机</h3><p>把纸卡拖到纸口，再拉出纸条。</p></header>
    <div class="tm-card-tray" aria-label="唱片卡">${SONGS.map((song,i)=>`<button class="tm-song-card" data-song="${i}" type="button" ${i?'disabled':''} style="--card-paper:${song.color}" aria-label="${escape(song.title)}，${escape(song.artist)}。拖到下方纸口后松手。键盘空格拿起，方向键移动，空格放下"><small>0${i+1}</small><strong>${song.title}</strong><span>${song.artist}</span><i>${i?'待前一张完成':'送入'}</i></button>`).join('')}</div>
    <div class="tm-workbench">
      <div class="tm-infeed-guide" aria-hidden="true"><i></i><span>进纸</span><i></i></div>
      <div class="tm-machine-body">
        <div class="tm-metal-plate"><span>SONG TITLE</span><b>33⅓</b></div>
        <div class="tm-window"><div class="tm-window-top"><span class="tm-status-lamp"></span><span class="tm-window-state">等待唱片卡</span><output class="tm-audio-time"></output></div><strong class="tm-window-title">—</strong><p class="tm-lyrics" aria-live="off"></p><div class="tm-paper-gauge" aria-hidden="true"><i></i><b>▴</b></div></div>
        <div class="tm-controls"><button class="tm-feed-button" type="button">拿起纸卡</button><button class="tm-eject-button" type="button" disabled>退纸</button><span class="tm-machine-count">0 / 2</span></div>
        <i class="tm-screw screw-a" aria-hidden="true"></i><i class="tm-screw screw-b" aria-hidden="true"></i><i class="tm-screw screw-c" aria-hidden="true"></i><i class="tm-screw screw-d" aria-hidden="true"></i>
      </div>
      <canvas class="tm-paper-canvas" aria-hidden="true"></canvas>
      <div class="tm-input-slot" aria-label="进纸口"><i class="tm-roller"></i><i class="tm-roller-cap"></i></div>
      <div class="tm-output-slot" aria-hidden="true"><i class="tm-output-roller"></i></div>
      <div class="tm-output-shadow" aria-hidden="true"></div><button type="button" class="tm-pull-tab" hidden aria-label="向下拉出纸条，方向键也可拉动">↧<span>拉出纸条</span></button>
    </div>
    <div class="tm-availability" hidden><p role="status"></p><button class="tm-retry" type="button">重试试听</button><button class="tm-view-strip" type="button">看纸条</button></div>
    <p class="tm-live-note" role="status" aria-live="polite"></p>
    <div class="tm-receipts" aria-label="已译出的纸条"></div>
    <form class="tm-answer-slip" hidden novalidate><div class="tm-answer-head"><span>天天 <small>陶喆</small></span><i class="tm-answer-stamp" hidden>✓</i></div><label for="${id}-answer">唱片上的英文名</label><div class="tm-answer-line"><input id="${id}-answer" class="tm-answer" type="text" maxlength="80" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="填写歌名" aria-describedby="${id}-message"><button class="tm-submit" type="submit">盖章</button></div><div class="tm-hint-row"><button class="tm-hint" type="button">提示</button><p class="tm-hint-copy" aria-live="polite"></p></div><p id="${id}-message" class="tm-answer-message" role="status" aria-live="polite"></p></form>
    <div class="tm-formal-roll" hidden aria-label="正式译名纸带"><div class="tm-formal-paper"></div></div><button class="tm-handoff-retry" hidden type="button">重试接歌</button><p class="tm-ps" hidden></p>
    <p class="tm-announcer" aria-live="polite" role="status"></p>`;
  container.append(root);
  const $=s=>root.querySelector(s),cards=[...root.querySelectorAll('.tm-song-card')],canvas=$('.tm-paper-canvas'),transport=mountPaperTransport(canvas),bench=$('.tm-workbench');
  cards.forEach((card,i)=>{card.style.setProperty('--printed-card',paperImage(songPaper(SONGS[i])));card.dataset.identity=SONGS[i].id;});
  const controller=new AbortController(),opts={signal:controller.signal};
  let destroyed=false,suspended=false,solved=false,composing=false,nextInput=0,feeding=null,candidate=null,pointer=null,outlet=null,outputPointer=null,answerReady=false,hint=0;
  let frame=0,lastTime=0,formal=null,audioState={status:'idle',id:null},previewSerial=0,previewId=null,previewFailureId=null;
  const jobs=[],paperViews=new Set(),landings=new Set();
  const getLevel=()=>doc.querySelector('.music-player-mute')?.getAttribute('aria-pressed')==='true'?0:Number(doc.querySelector('.music-player-volume input')?.value??65)/100;
  const audio=audioFactory({getLevel,getPaused:()=>music?.snapshot?.().userPaused||false,onDuckLevel:(v,o)=>music?.setSceneGain?.(v,o),onState:s=>{
    if(destroyed||suspended||s.id!==previewId||(s.requestId!==undefined&&audio.getRequestId&&s.requestId!==audio.getRequestId()))return;
    audioState=s;root.dataset.audio=s.status;root.dataset.audioPlaying=String(s.status==='playing');
    if(s.status==='playing')clearPreviewError();
    else if(s.status==='error'||s.status==='missing')showPreviewError(s.id);
    renderBelt();updateListen();
  }});
  void music?.prepareYellow?.();
  const setStatus=text=>$('.tm-window-state').textContent=text;
  function clearPreviewError(){previewFailureId=null;$('.tm-availability').hidden=true;$('.tm-availability p').textContent='';}
  function showPreviewError(id){if(!id||id!==previewId||destroyed||suspended)return;previewFailureId=id;$('.tm-availability').hidden=false;$('.tm-availability p').textContent='试听暂不可用，纸条仍可取出。';}
  async function requestPreview(id){
    const ticket=++previewSerial;previewId=id;clearPreviewError();
    audioState={id,status:id?'loading':'idle',currentTime:0};root.dataset.audio=audioState.status;root.dataset.audioPlaying='false';renderBelt();updateListen();
    try{
      const result=await(audio.replace?audio.replace(id):id?audio.play(id):Promise.resolve(audio.stop()));
      if(destroyed||suspended||ticket!==previewSerial||id!==previewId)return;
      // Cancellation and an obsolete request are neutral, never load failures.
      if(result===false||result?.status==='error')showPreviewError(id);
      else if(result===true||result?.status==='playing'||result?.status==='stopped')clearPreviewError();
    }catch{if(ticket===previewSerial)showPreviewError(id);}
  }
  function stopPreview(){previewSerial++;previewId=null;clearPreviewError();audio.stop();audioState={id:null,status:'idle'};root.dataset.audio='idle';root.dataset.audioPlaying='false';if(!destroyed){renderBelt();updateListen();}}
  function signal(){onSignal?.({clarity:solved?1:.15+jobs.filter(j=>j.status==='collected').length*.25});}
  function renderBelt(){
    // A loading/failed excerpt does not own the audible lyric line. The bed continues.
    const example=audioState.id&&['playing','paused'].includes(audioState.status);
    const snapshot=music?.snapshot?.('everyday')||{id:'everyday'},id=example?audioState.id:snapshot.lyricId||snapshot.id||'everyday';
    const read=example?lyricFrame({paused:audioState.status==='paused'},{id,time:audioState.currentTime||0,cues:EXAMPLE_LYRICS[id],source:TRANSLATION_EXAMPLES[id]?.src}):lyricFrame(snapshot);
    const title=example?SONGS.find(song=>song.id===id)?.title||'':id==='yellow'?'黄宣 · Close to You':'陶喆 · 天天';
    if($('.tm-window-title').textContent!==title)$('.tm-window-title').textContent=title;
    const line=$('.tm-lyrics');if(line.textContent!==read.text)line.textContent=read.text;
    const offset=read.cue&&!reducedMotion?3-6*read.progress:0;line.style.transform=`translateY(${offset.toFixed(3)}px)`;line.style.opacity=read.cue?'1':'.62';
    const stamp=`${Math.floor(read.time)}s`;if($('.tm-audio-time').textContent!==stamp)$('.tm-audio-time').textContent=stamp;
    root.style.setProperty('--paper-gauge',String(audioState.progress||0));
    markLyricFrame($('.tm-window'),read);root.dataset.lyricTime=read.time.toFixed(3);root.dataset.lyric=read.text;root.dataset.lyricSource=id;root.dataset.lyricOffset=offset.toFixed(3);
  }
  function updateListen(){root.querySelectorAll('.tm-relisten').forEach(b=>{const thisOne=b.dataset.audio===audioState.id,playing=thisOne&&audioState.status==='playing';b.textContent=playing?'停止':thisOne&&audioState.status==='loading'?'载入中':'重听';b.setAttribute('aria-pressed',String(playing));});}
  function updateCards(){
    const front=candidate?.index??nextInput;
    cards.forEach((c,i)=>{const queued=candidate?.index===i; c.hidden=i<nextInput&&!queued;c.dataset.order=String(i-front);c.style.setProperty('--stack',String(Math.max(0,i-front)));c.disabled=solved||i!==nextInput||Boolean(candidate);c.setAttribute('aria-hidden',String(c.hidden));c.classList.toggle('is-candidate',queued);c.classList.toggle('is-in-machine',feeding?.index===i);c.querySelector('i').textContent=queued?'等纸口空出来':'送入';});
    $('.tm-feed-button').disabled=nextInput>=3||Boolean(candidate)||solved;$('.tm-eject-button').disabled=!feeding;
    $('.tm-machine-count').textContent=`${jobs.filter(j=>j.status==='collected'&&j.index<2).length} / 2`;
    root.dataset.inputState=feeding?.phase||'idle';root.dataset.inputSong=feeding?SONGS[feeding.index].id:'';root.dataset.candidate=candidate?SONGS[candidate.index].id:'';root.dataset.accepted=String(nextInput);
  }
  function drawInput(){transport.render(feeding?{song:SONGS[feeding.index],phase:feeding.phase,progress:feeding.progress,origin:feeding.origin}:pointer?.drag?{song:SONGS[pointer.index],drag:pointer.drag}:{});}
  function drawOutput(){
    const tab=$('.tm-pull-tab');tab.hidden=!outlet;root.dataset.state=feeding?.phase||(outlet?'pull':solved?'solved':answerReady?'answer':'idle');
    root.dataset.outputSong=outlet?SONGS[outlet.index].id:'';root.dataset.paperProgress=String(outlet?.progress||0);root.dataset.paperClock='gesture';
    root.dataset.completed=String(jobs.filter(j=>j.status==='collected').length);root.dataset.waitingOutput=String(jobs.filter(j=>j.status==='ready').length);
    root.dataset.paperJobs=JSON.stringify(jobs.map(j=>({id:SONGS[j.index].id,status:j.status,progress:+j.progress.toFixed(4)})));
    if(!outlet)return;
    outlet.view.render({song:SONGS[outlet.index],phase:'eject',progress:outlet.progress});
    tab.style.top=`${285+Math.max(0,outlet.progress*104-36)}px`;tab.setAttribute('aria-valuenow',String(Math.round(outlet.progress*100)));tab.dataset.song=SONGS[outlet.index].id;
    root.style.setProperty('--output-travel',`${outlet.progress*104%8}px`);root.dataset.paperTravel=(outlet.progress*104).toFixed(2);
  }
  function promoteOutput(){
    if(outlet)return;const job=jobs.find(j=>!['collected','landing'].includes(j.status));if(!job||job.status!=='ready')return;
    job.status='pull';job.progress=.3;const c=doc.createElement('canvas');c.className='tm-paper-canvas tm-active-output';c.setAttribute('aria-hidden','true');c.dataset.paperId=SONGS[job.index].id;bench.append(c);job.canvas=c;job.view=mountPaperTransport(c);paperViews.add(job.view);outlet=job;setStatus('拉出纸条');audio.mechanical?.('eject');drawOutput();
  }
  function startInput(index,origin){
    feeding={index,origin,phase:'align',progress:0,elapsed:0,duration:reducedMotion?80:150};
    setStatus('对齐纸口');if(index<2)void audio.prepare?.(SONGS[index].id);audio.mechanical?.('click');updateCards();drawInput();
  }
  function receive(index,origin){
    if(destroyed||suspended||solved||candidate||index!==nextInput||index>=3)return;
    nextInput++;pointer=null;cards.forEach(c=>c.classList.remove('is-dragging'));
    if(feeding){candidate={index,origin};setStatus('下一张在等纸口');updateCards();drawInput();return;}
    startInput(index,origin);
  }
  function swallowed(){
    const done=feeding;feeding=null;if(pointer?.preview){pointer.view.destroy();pointer.preview.remove();pointer.preview=null;pointer.view=null;}
    jobs.push({index:done.index,status:'processing',elapsed:0,progress:0});
    // Audio session replacement is independent of the occupied outlet.
    const id=done.index<2?SONGS[done.index].id:null;
    void requestPreview(id);
    setStatus('辨认歌名');if(candidate){const c=candidate;candidate=null;startInput(c.index,c.origin);}updateCards();drawInput();
  }
  function landOutput(){
    if(!outlet)return;const job=outlet;job.progress=1;drawOutput();outlet=null;outputPointer=null;job.status='landing';job.view.freeze();
    const br=bench.getBoundingClientRect(),paperLeft=br.left+3,paperTop=br.top+285;
    const receipts=$('.tm-receipts'),previous=[...receipts.children].map(el=>({el,rect:el.getBoundingClientRect()}));
    previous.forEach(x=>x.el.getAnimations().forEach(a=>a.cancel()));
    const song=SONGS[job.index],slot=doc.createElement('article');slot.className='tm-receipt tm-retained-paper';slot.dataset.song=song.id;slot.dataset.paperId=song.id;
    slot.setAttribute('aria-label',job.index<2?`${song.title}：${song.english}`:'天天：待填写的英文名');
    slot.innerHTML=job.index<2?`<button class="tm-relisten" type="button" data-audio="${song.id}" aria-label="重听${song.title}" aria-pressed="false">重听</button><p class="tm-receipt-audio-note"></p>`:'';
    receipts.prepend(slot);job.canvas.classList.remove('tm-active-output');job.canvas.classList.add('tm-retained-canvas');slot.prepend(job.canvas);
    job.canvas.style.top='-525px';job.canvas.style.left='-3px';
    const target=slot.getBoundingClientRect(),dx=paperLeft-target.left,dy=paperTop-target.top;
    // The exact same textured canvas moves into its reserved receipt position.
    const duration=reducedMotion?100:330;
    const a=job.canvas.animate([{transform:`translate(${dx}px,${dy}px)`},{transform:'none'}],{duration,easing:'cubic-bezier(.2,.65,.3,1)'});landings.add(a);
    previous.forEach(({el,rect})=>{const now=el.getBoundingClientRect();el.animate([{transform:`translateY(${rect.top-now.top}px)`},{transform:'none'}],{duration,easing:'ease-out'});});
    a.finished.catch(()=>{}).then(()=>{landings.delete(a);if(destroyed)return;job.status='collected';if(!suspended)paperContact(root,`land-${job.index}`,'contact',.08);slot.dataset.settled='true';if(job.index===2){answerReady=true;$('.tm-answer-slip').hidden=false;if(!suspended&&!pointer&&!outputPointer&&!feeding)$('.tm-answer-slip').scrollIntoView({block:'end',behavior:reducedMotion?'instant':'smooth'});}updateCards();drawOutput();signal();});
    $('.tm-live-note').textContent=nextInput<3?'纸口空着，可以接着放下一张。':'';promoteOutput();drawOutput();updateCards();updateListen();
  }
  function pickup(card,index){const box=card.getBoundingClientRect();return{index,x:box.x+box.width/2,y:box.y+box.height/2,cx:box.x+box.width/2,cy:box.y+box.height/2,grabX:.5,grabY:.5,distance:0,drag:null,dx:0,dy:0};}
  function atMouth(p){const r=$('.tm-input-slot').getBoundingClientRect(),b=bench.getBoundingClientRect(),x=b.left+p.drag.x,y=b.top+p.drag.y+88;return x>=r.left+5&&x<=r.right-5&&Math.abs(y-(r.top+r.height/2))<=28;}
  function movePaper(p,dx,dy){const r=bench.getBoundingClientRect();p.drag={x:p.cx+dx-r.left,y:p.cy+dy-r.top,grabX:p.grabX,grabY:p.grabY,bend:clamp(dy*.1+({yesterday:5,heart:-4,everyday:3}[SONGS[p.index].id]||0),-12,12),angle:clamp(dx/700,-.12,.12),width:cards[p.index].clientWidth};root.dataset.atMouth=String(atMouth(p));cards[p.index].classList.add('is-dragging');
    // During feeding, the candidate still has its own printed drag surface.
    if(feeding){if(!p.preview){p.preview=doc.createElement('canvas');p.preview.className='tm-paper-canvas tm-candidate-preview';bench.append(p.preview);p.view=mountPaperTransport(p.preview);}p.view.render({song:SONGS[p.index],drag:p.drag});}else drawInput();}
  function clearGrab(p){p?.view?.destroy();p?.preview?.remove();if(p)cards[p.index].classList.remove('is-dragging');}
  function releaseInput(e){if(!pointer||e.pointerId!==pointer.id)return;const p=pointer,inside=p.drag&&atMouth(p);pointer=null;clearGrab(p);root.dataset.atMouth='false';if(cards[p.index].hasPointerCapture(p.id))cards[p.index].releasePointerCapture(p.id);if(e.type==='pointerup'&&p.distance>10&&inside)receive(p.index,p.drag);else drawInput();}
  cards.forEach((card,index)=>{
    card.addEventListener('pointerdown',e=>{if(card.disabled||pointer||e.button!==0||e.isPrimary===false)return;e.preventDefault();card.focus({preventScroll:true});card.setPointerCapture(e.pointerId);const b=card.getBoundingClientRect();pointer={...pickup(card,index),id:e.pointerId,x:e.clientX,y:e.clientY,grabX:(e.clientX-b.x)/b.width,grabY:(e.clientY-b.y)/b.height};movePaper(pointer,0,0);},opts);
    card.addEventListener('pointermove',e=>{if(!pointer||e.pointerId!==pointer.id)return;e.preventDefault();pointer.distance=Math.max(pointer.distance,Math.hypot(e.clientX-pointer.x,e.clientY-pointer.y));movePaper(pointer,e.clientX-pointer.x,e.clientY-pointer.y);},opts);
    for(const type of ['pointerup','pointercancel','lostpointercapture'])card.addEventListener(type,releaseInput,opts);
    card.addEventListener('click',e=>{e.preventDefault();},opts);
    card.addEventListener('keydown',e=>{if(e.repeat||card.disabled)return;if([' ','Enter'].includes(e.key)){e.preventDefault();if(!pointer){pointer={...pickup(card,index),keyboard:true};movePaper(pointer,0,0);}else if(pointer.keyboard){const p=pointer;pointer=null;clearGrab(p);if(atMouth(p))receive(index,p.drag);else drawInput();}}else if(pointer?.keyboard&&e.key.startsWith('Arrow')){e.preventDefault();pointer.dx+=e.key==='ArrowRight'?24:e.key==='ArrowLeft'?-24:0;pointer.dy+=e.key==='ArrowDown'?24:e.key==='ArrowUp'?-24:0;movePaper(pointer,pointer.dx,pointer.dy);}else if(e.key==='Escape'){clearGrab(pointer);pointer=null;drawInput();}},opts);
  });
  const pull=$('.tm-pull-tab');pull.addEventListener('pointerdown',e=>{if(!outlet||e.button!==0)return;e.preventDefault();outputPointer={id:e.pointerId,y:e.clientY,start:outlet.progress,job:outlet,lastY:e.clientY,lastAt:performance.now()};pull.setPointerCapture(e.pointerId);root.dataset.pullGrabTop=pull.getBoundingClientRect().top.toFixed(3);},opts);
  pull.addEventListener('pointermove',e=>{if(!outputPointer||e.pointerId!==outputPointer.id||outputPointer.job!==outlet)return;e.preventDefault();const at=performance.now(),speed=Math.abs(e.clientY-outputPointer.lastY)/Math.max(8,at-outputPointer.lastAt);paperFriction(root,speed);outputPointer.lastY=e.clientY;outputPointer.lastAt=at;outlet.progress=clamp(outputPointer.start+(e.clientY-outputPointer.y)/104,.25,1);drawOutput();},opts);
  function releaseOutput(e){if(!outputPointer||e.pointerId!==outputPointer.id)return;stopPaperSound(root);outputPointer=null;if(pull.hasPointerCapture(e.pointerId))pull.releasePointerCapture(e.pointerId);if(outlet?.progress>=.98&&e.type==='pointerup')landOutput();else drawOutput();}
  for(const type of ['pointerup','pointercancel','lostpointercapture'])pull.addEventListener(type,releaseOutput,opts);
  pull.addEventListener('keydown',e=>{if(!outlet||!['ArrowDown','ArrowUp'].includes(e.key))return;e.preventDefault();outlet.progress=clamp(outlet.progress+(e.key==='ArrowDown'?.15:-.15),.25,1);drawOutput();if(outlet.progress>=.99)landOutput();},opts);
  $('.tm-feed-button').addEventListener('click',()=>cards[nextInput]?.focus({preventScroll:true}),opts);
  $('.tm-eject-button').addEventListener('click',()=>{if(feeding){nextInput=feeding.index;feeding=null;candidate=null;clearGrab(pointer);pointer=null;updateCards();drawInput();}},opts);
  $('.tm-receipts').addEventListener('click',e=>{const b=e.target.closest('.tm-relisten');if(!b||suspended)return;if(audioState.id===b.dataset.audio&&audioState.status==='playing')stopPreview();else void requestPreview(b.dataset.audio);},opts);
  $('.tm-retry').addEventListener('click',()=>{if(previewFailureId)void requestPreview(previewFailureId);},opts);
  $('.tm-view-strip').hidden=true;
  const HINTS=['找唱片实际使用的英文名，不是逐字翻译。','英文名一共 3 个词。','三个词分别是 5、2、3 个字母。'];
  $('.tm-hint').addEventListener('click',()=>{hint=Math.min(3,hint+1);$('.tm-hint-copy').textContent=HINTS[hint-1];$('.tm-hint').textContent=hint<3?'再提示':'提示';},opts);
  const input=$('.tm-answer');input.addEventListener('compositionstart',()=>composing=true,opts);input.addEventListener('compositionend',()=>composing=false,opts);input.addEventListener('input',()=>{input.removeAttribute('aria-invalid');$('.tm-answer-message').textContent='';},opts);
  function updatePS(){const show=solved&&formal?.done&&music?.snapshot?.().yellowOwned;$('.tm-ps').hidden=!show;if(show)$('.tm-ps').textContent='《天天》的英文名真的是 Close to You，接下来这首是黄宣的同名歌。';}
  async function attemptHandoff(){if(!formal||formal.pending||music?.snapshot?.().yellowOwned)return;formal.pending=true;formal.requested=true;$('.tm-handoff-retry').hidden=true;const ok=await music?.handoffToYellow?.();formal.pending=false;if(destroyed)return;if(!ok){if(suspended||music?.snapshot?.().userPaused)formal.requested=false;else{$('.tm-handoff-retry').hidden=false;$('.tm-handoff-retry').textContent='接歌暂不可用 · 重试';}}updatePS();}
  $('.tm-handoff-retry').addEventListener('click',()=>void attemptHandoff(),opts);
  $('.tm-answer-slip').addEventListener('submit',e=>{e.preventDefault();if(!answerReady||solved||suspended||composing)return;const answer=input.value.normalize('NFKC').toLowerCase().replace(/[\p{P}\p{S}\s]+/gu,'');if(answer!=='closetoyou'){input.setAttribute('aria-invalid','true');$('.tm-answer-message').textContent=input.value.trim()?'再看看两张纸条上的对应关系。':'先填入歌名。';return;}solved=true;input.readOnly=true;input.removeAttribute('aria-invalid');$('.tm-submit').disabled=true;root.classList.add('translation-solved');$('.tm-answer-message').textContent='';formal={p:0,elapsed:0,requested:false,pending:false,done:false};$('.tm-formal-roll').hidden=false;$('.tm-formal-paper').innerHTML='<span>天天 · 陶喆</span><span>Close to You</span>';setStatus('卷出译名');updateCards();},opts);
  function tick(now){frame=0;if(destroyed||suspended)return;const dt=lastTime?Math.min(60,now-lastTime):0;lastTime=now;let changed=false;
    if(feeding){feeding.elapsed+=dt;feeding.progress=clamp(feeding.elapsed/feeding.duration);root.style.setProperty('--input-travel',`${feeding.progress*176%8}px`);if(feeding.progress>=1){if(feeding.phase==='align'){feeding.phase='feed';feeding.progress=0;feeding.elapsed=0;feeding.duration=reducedMotion?130:350;audio.mechanical?.('feed');updateCards();}else swallowed();}drawInput();changed=true;}
    for(const j of jobs)if(j.status==='processing'){j.elapsed+=dt;if(j.elapsed>=800){j.status='ready';changed=true;}}
    promoteOutput();if(changed)drawOutput();renderBelt();
    if(formal&&!formal.done&&!music?.snapshot?.().userPaused&&!document.hidden){formal.elapsed=Math.min(2800,formal.elapsed+dt);formal.p=formal.elapsed/2800;root.dataset.formalProgress=formal.p.toFixed(5);$('.tm-formal-paper').style.transform=`translateY(${-48*(reducedMotion?(formal.p>.5?1:0):ease(formal.p))}px)`;if(formal.p>=.5&&!formal.requested)void attemptHandoff();if(formal.p>=1){formal.done=true;$('.tm-answer-stamp').hidden=false;confirmAndContinue($('.tm-submit'),{label:getContinueLabel,confirmation:getContinueLabel?.()||'下一站',onContinue,signal:controller.signal});onSolve?.('Close to You');setStatus('完成');updatePS();}}
    if(formal?.done&&!formal.requested&&!music?.snapshot?.().userPaused)void attemptHandoff();frame=requestAnimationFrame(tick);
  }
  // The receiving bay is fixed. Hints and receipts follow it in document flow.
  $('.tm-receipts').after($('.tm-live-note'));$('.tm-live-note').after($('.tm-availability'));
  updateCards();drawInput();drawOutput();signal();frame=requestAnimationFrame(tick);
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){stopPreview();lastTime=0;}},opts);
  return{suspend(){stopPaperSound(root);suspended=true;cancelAnimationFrame(frame);frame=0;lastTime=0;clearGrab(pointer);pointer=null;outputPointer=null;music?.cancelPendingHandoff?.();if(formal&&!music?.snapshot?.().yellowOwned)formal.requested=false;stopPreview();landings.forEach(a=>a.pause());root.dataset.suspended='true';},resume(){if(destroyed)return;suspended=false;lastTime=0;root.dataset.suspended='false';transport.resize();updateCards();drawInput();drawOutput();updatePS();landings.forEach(a=>a.play());if(!frame)frame=requestAnimationFrame(tick);},destroy(){stopPaperSound(root);destroyed=true;previewSerial++;cancelAnimationFrame(frame);clearGrab(pointer);controller.abort();audio.destroy();transport.destroy();paperViews.forEach(v=>v.destroy());landings.forEach(a=>a.cancel());root.remove();}};
}
