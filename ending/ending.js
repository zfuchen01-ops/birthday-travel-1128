import {paperContact,paperFriction,stopPaperSound} from '../sound/paper-sound.js';
import {mountFlockLetter} from './flock-letter.js';
import {mountMailEnvelope} from './mail-envelope.js';
import {createFlightScene,FLIGHT_DURATION} from './flight-scene.js';
import {mountFoldPaper} from '../envelope/fold-paper.js';
import {PAPER_WIDTH,PAPER_HEIGHT,PAPER_ASSETS} from '../envelope/map-space.js';
const DEFAULT_LINES=['生日快乐，今年看到燕子现场～'];
const clamp=(n,min=0,max=1)=>Math.min(max,Math.max(min,n));
const progress=(t,a,b)=>clamp((t-a)/(b-a));
const ease=n=>n*n*(3-2*n);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const END=20200;
// Five visible hinge turns share the opening's paper; the final 6.4 s include the returning flock and lettering.
const FLIGHT_START=9450;
const TIMING=[[0,0],[2400,4400],[2950,5400],[5050,8200],[FLIGHT_START,11600],[FLIGHT_START+FLIGHT_DURATION,END]];
const DURATION=TIMING.at(-1)[0];
function storyTime(ms){let i=0;while(i<TIMING.length-2&&ms>TIMING[i+1][0])i++;const[a,s]=TIMING[i],[b,e]=TIMING[i+1];return s+(e-s)*progress(ms,a,b);}
const letterCopy=line=>escape(line).replace(/燕子/g,'<span class="ending-swallow-word"><span>燕</span><span>子</span></span>').replace('，','，<br>');
const cubic=(a,b,c,d,u)=>a.map((v,i)=>(1-u)**3*v+3*(1-u)**2*u*b[i]+3*(1-u)*u*u*c[i]+u**3*d[i]);
// Warm the locally served OFL fonts while the reader is still exploring the map.
const handwritingReady=Promise.all([
  document.fonts.load('42px "NightLetterChineseNote"','快乐生日今年看到燕子现场，～'),
  document.fonts.load('52px "NightLetterLatin"','birthday to you 11.28'),
]).then(()=>document.fonts.check('42px "NightLetterChineseNote"','快乐生日今年看到燕子现场，～')&&document.fonts.check('52px "NightLetterLatin"','birthday to you')).catch(()=>false);

/** A local visual ending; no network request or external message is sent. */
export function mountBirthdayEnding(container,{
  reducedMotion=false,onComplete=()=>{},onReplay=()=>{},onExplore,onSoundFrame=()=>{},onSoundStop=()=>{},onMapFrame=()=>{},
  messageLines=DEFAULT_LINES
}={}){
  const lines=Array.isArray(messageLines)&&messageLines.length?messageLines.map(String):DEFAULT_LINES;
  const root=document.createElement('section');
  root.className=`birthday-ending${reducedMotion?' ending-reduced':''}`;
  root.setAttribute('aria-label','生日祝福与送信');root.dataset.stage='words';root.dataset.paused='false';
  const letter=`<div class="ending-letter-print"><div class="ending-letter-top"><b>11.28</b></div><div class="ending-letter-message"><h2 class="ending-letter-title">快乐 birthday to you</h2><div class="ending-letter-copy">${lines.map(line=>`<p>${letterCopy(line)}</p>`).join('')}</div></div></div>`;
  root.innerHTML=`<header class="ending-top"><span>11.28</span><button type="button" data-ending-action="pause" aria-pressed="false">暂停</button></header>
  <div class="ending-sky" aria-hidden="true"></div><div class="ending-stage" aria-hidden="true"></div>
  <div class="ending-wordline" aria-hidden="true"><span class="ending-word word-joy">快乐</span><span class="ending-word word-birthday">birthday</span><span class="ending-word word-you"><span class="ending-close-word">Close </span><span class="ending-to-you">to You</span></span></div>
  <p class="ending-phase-note" aria-hidden="true"></p>
  <div class="ending-delivered" hidden><h2 class="ending-final-line"><span>快乐 birthday to you</span><i aria-hidden="true"></i></h2><p class="ending-final-line"><span>生日快乐，</span><i aria-hidden="true"></i></p><p class="ending-final-line"><span>今年看到燕子现场～</span><i aria-hidden="true"></i></p></div>
  <footer class="ending-controls" hidden><button type="button" data-ending-action="read">再看祝福</button><button type="button" data-ending-action="replay">重播</button>${typeof onExplore==='function'?'<button type="button" data-ending-action="explore">返回地图</button>':''}</footer>
  <div class="ending-sr"><h2>快乐 birthday to you</h2>${lines.map(line=>`<p>${escape(line)}</p>`).join('')}</div><p class="ending-sr ending-announcer" role="status" aria-live="polite"></p>`;
  container.append(root);
  const leader=document.createElementNS('http://www.w3.org/2000/svg','svg');leader.classList.add('ending-letter-swallow');leader.setAttribute('viewBox','-70 -50 140 108');leader.setAttribute('aria-hidden','true');
  leader.innerHTML='<path class="letter-wing-left"/><path class="letter-wing-right"/><path d="M0-29C4-23 5-12 3-2L2 20Q8 33 11 49Q1 39 0 29Q-1 39-11 49Q-8 33-2 20L-3-2C-5-12-4-23 0-29Z"/>';
  root.append(leader);
  const $=s=>root.querySelector(s);
  const paper=mountFoldPaper($('.ending-stage'),{frontHTML:letter,frontImage:false,nightImage:false,backImage:PAPER_ASSETS.front});
  paper.element.classList.add('ending-fold-paper');
  const words=[...root.querySelectorAll('.ending-word')],wordline=$('.ending-wordline'),closeWord=$('.ending-close-word'),toYou=$('.ending-to-you');
  const aerial=createFlightScene($('.ending-stage'));
  const mail=mountMailEnvelope($('.ending-stage'));
  const note=$('.ending-phase-note'),pauseButton=$('[data-ending-action="pause"]'),controls=$('.ending-controls'),delivered=$('.ending-delivered');
  const flockLetter=mountFlockLetter($('.ending-stage'),delivered,{reducedMotion});
  const events=new AbortController();let elapsed=0,last=0,frame=0,paused=false,destroyed=false,completed=false,lastStage='',autoPaused=false;
  let soundRun=0,previousInsert=0,previousSeal=0;
  let size={width:390,height:844,paper:304,titleY:240,prefix:49};
  function measure(){
    const r=root.getBoundingClientRect();size.width=r.width;size.height=r.height;
    size.paper=Math.min(r.width*.88,(r.height-300)*PAPER_WIDTH/PAPER_HEIGHT);
    const title=$('.ending-letter-title');
    const titleY=title?.offsetHeight/2+(title?.offsetTop||0)+($('.ending-letter-message')?.offsetTop||0);
    size.titleX=r.width*.5;size.titleY=r.height*.49+((titleY||222)-PAPER_HEIGHT/2)*size.paper/PAPER_WIDTH;
    size.baseFont=clamp(r.width*.048,17,20);size.titleFont=76*size.paper/PAPER_WIDTH;
    const metrics=document.createElement('canvas').getContext('2d');metrics.font=`${size.baseFont}px "NightLetterLatin"`;
    size.prefix=Math.ceil(metrics.measureText('Close ').width);
    const word=$('.ending-swallow-word');let wordX=PAPER_WIDTH/2,wordY=430;
    if(word){wordX=word.offsetWidth/2;wordY=word.offsetHeight/2;let node=word;
      while(node&&!node.classList.contains('ending-letter-print')){wordX+=node.offsetLeft;wordY+=node.offsetTop;node=node.offsetParent;}}
    size.wordX=r.width*.5+(wordX-PAPER_WIDTH/2)*size.paper/PAPER_WIDTH;
    size.wordY=r.height*.49+(wordY-PAPER_HEIGHT/2)*size.paper/PAPER_WIDTH;
  }
  function stageFor(t){return t<5400?'words':t<8200?'letter':t<11600?'folding':t<12400?'sealed':t<19500?'flight':'delivered';}
  function setPaused(value){
    paused=value;if(value){stopPaperSound(root);stopPaperSound(paper.element);}root.dataset.paused=String(value);root.classList.toggle('is-paused',value);
    pauseButton.textContent=value?'继续':'暂停';pauseButton.setAttribute('aria-pressed',String(value));last=0;notifySound();
    if(!value&&!completed&&!frame)frame=requestAnimationFrame(tick);
  }
  function notifySound(){onSoundFrame({elapsed:storyTime(elapsed),playback:elapsed,flightTime:elapsed-FLIGHT_START,flightDuration:FLIGHT_DURATION,paused});}
  function render(){
    const t=storyTime(elapsed),w=size.paper,stage=elapsed>=FLIGHT_START?(elapsed-FLIGHT_START>=5850?'delivered':'flight'):stageFor(t);root.dataset.stage=stage;root.dataset.elapsed=String(Math.round(t));root.dataset.playback=String(Math.round(elapsed));notifySound();
    const flightTime=elapsed-FLIGHT_START;root.dataset.flight=String(Math.round(flightTime));root.dataset.flightDuration=String(FLIGHT_DURATION);
    const flightBlue=ease(progress(flightTime,-500,390))*(1-ease(progress(flightTime,3400,4450)));
    root.style.setProperty('--flight-blue',String(flightBlue));
    root.style.setProperty('--ending-ink',`rgb(${[25,58,88].map((v,i)=>Math.round(v+([255,253,244][i]-v)*flightBlue)).join(',')})`);
    root.dataset.daylight=String((1-flightBlue).toFixed(3));
    if(stage!==lastStage){lastStage=stage;$('.ending-announcer').textContent=({words:'快乐 birthday to you',letter:lines.join(' '),folding:'信纸折叠。',sealed:'地图信纸已经折好。',flight:'白色燕子群从四面飞来，带着信飞向远方。',delivered:lines.join(' ')})[stage];}
    const close=ease(progress(t,1600,2600)),join=ease(progress(t,2400,3500)),morph=ease(progress(t,4400,5400));
    closeWord.style.width=`${size.prefix*(1-close)}px`;closeWord.style.opacity=String(1-close);
    toYou.textContent=t<2600?'to You':'to you';
    wordline.style.top=`${size.height*.45+(size.titleY-size.height*.45)*morph}px`;
    wordline.style.left=`${size.width*.5+(size.titleX-size.width*.5)*morph}px`;
    wordline.style.opacity=t<5400?'1':'0';
    wordline.style.fontSize=`${size.baseFont+(size.titleFont-size.baseFont)*morph}px`;
    wordline.style.gap=`${.5-.32*morph}em`;
    words.forEach((word,i)=>{
      const alpha=reducedMotion?1:progress(t,i*250,i*250+450);
      word.style.opacity=String(alpha);word.style.transform=reducedMotion?'none':`translate(${[-14,0,14][i]*(1-join)}px,${[-65,0,65][i]*(1-join)}px) rotate(${[-5,3,-4][i]*(1-join)}deg)`;
      word.style.padding=`${8*(1-join)}px ${6*(1-join)}px`;word.style.backgroundColor=`rgba(241,232,188,${1-progress(join,.85,1)})`;word.style.color=morph>.1?'#354d50':'#193a58';word.style.boxShadow=join>.95?'none':'2px 3px 0 #020c2833';
    });
    root.style.setProperty('--ending-title-alpha',t>=5400?'1':'0');
    root.style.setProperty('--ending-copy-alpha',String(progress(t,4700,5400)));
    const lift=reducedMotion?0:ease(progress(t,6600,7350));
    root.style.setProperty('--swallow-lift',String(lift));
    root.style.setProperty('--swallow-ink',String(reducedMotion?1:1-progress(t,6950,7350)));
    const foldPhase=progress(elapsed,5050,8050)*5,foldStep=Math.min(4,Math.floor(foldPhase));
    const foldProgress=foldPhase>=5?1:(foldStep+ease(clamp((foldPhase-foldStep)/.78)))/5;
    const tilt=reducedMotion?0:ease(progress(t,8000,8750));
    const labelSpace=ease(progress(t,8200,9300));
    const labelDeparture=1-ease(progress(elapsed,8700,9050));
    const insert=ease(progress(elapsed,8050,8850)),seal=ease(progress(elapsed,8850,9300));
    if(!paused){if(insert>previousInsert&&insert<1)paperFriction(root,.65);if(previousSeal<.98&&seal>=.98)paperContact(root,`seal-${soundRun}`,'contact',.09);if(elapsed>=7800&&elapsed<8050)paperContact(root,`flap-${soundRun}`,'slide',.085);}
    previousInsert=insert;previousSeal=seal;
    const envW=Math.min(size.width*.3675,157.5),envH=envW*.8,envX=size.width*.51,envY=size.height*.52,ratio=size.width/390;
    let pose={x:size.width*(.5+.01*labelSpace),y:size.height*.49-(size.height*.49-(envY-envH*.5-70))*ease(progress(elapsed,7400,8050)),width:w,rotateX:12*tilt,rotateY:-10*tilt,rotateZ:-5*tilt,scale:1-.25*ease(progress(elapsed,7050,8050)),opacity:progress(t,4400,5200)};
    // The original folded sheet travels behind a separate opaque pocket.
    if(insert>0)pose.y=pose.y*(1-insert)+envY*insert;
    const flightOffset=1-ease(progress(flightTime,0,1700));
    const flightView=aerial.render(flightTime,{width:size.width,height:size.height,paper:w,reducedMotion,offsetX:size.width*.01*flightOffset,storyClock:elapsed-3850,envelopeOffsetY:envY-size.height*.49,envelopeWidth:envW,envelopeHeight:envH});
    const envVisible=elapsed>=7800&&flightTime<FLIGHT_DURATION;
    const arrive=ease(progress(elapsed,7800,8050));
    const preProject=p=>[envX+p[0]*ratio,envY+(1-arrive)*65-p[1]*ratio,p[2],ratio];
    mail.render({visible:envVisible,w:envW/ratio,h:envH/ratio,center:flightView?.letterPosition||[0,0,0],project:flightView?.project||preProject,rotate:flightView?.envelopeRotation,turn:seal,view:size});
    // Once inside, occlusion already covers the map; no alpha morph/replacement.
    paper.element.style.visibility=flightTime>=0?'hidden':'visible';
    if(flightTime<0)paper.update({foldProgress,night:0,fit:true,pose});
    root.dataset.mapInserted=insert.toFixed(4);root.dataset.envelopeSeal=seal.toFixed(4);
    if(flightView?.light){root.style.setProperty('--flight-light-x',`${clamp(flightView.light[0]/size.width*100,15,85)}%`);}
    // The word's swallow stays alive: it circles back to the paper corner,
    // then follows the same 3D journey as the flock. No replacement bird.
    if(!reducedMotion&&t>=6600&&flightTime<0){
      const bounds=paper.bounds,corner=insert>0?[envX-envW*.2,envY-envH*.5-16]:[bounds.left+bounds.width*.3,bounds.top-16];
      let point,leaderScale=1;
      if(flightTime>=0&&flightView){
        const entry=ease(progress(flightTime,0,900)),lead=flightView.leader;
        point=[corner[0]*(1-entry)+lead.x*entry,corner[1]*(1-entry)+lead.y*entry];leaderScale=lead.scale;
      }else{
        const f=ease(progress(t,6750,11100));
        const arc=cubic([size.wordX,size.wordY],[size.width*.9,size.height*.25],[size.width*.33,size.height*.27],corner,f);
        point=arc;
      }
      const wingPhase=(elapsed-3850)/370*Math.PI*2;
      const flap=Math.sin(wingPhase),span=55-11*flap,tip=15-24*Math.sin(wingPhase-.6);
      for(const side of [-1,1])leader.querySelector(side<0?'.letter-wing-left':'.letter-wing-right').setAttribute('d',`M${side*3} -12 C${side*17} -20 ${side*span*.7} -21 ${side*span} ${tip} C${side*span*.72} ${tip-4} ${side*27} 14 ${side*11} 12 Q${side*5} 6 ${side*3} -12Z`);
      leader.style.opacity=String(progress(t,6800,7200)*Math.min(1,leaderScale*4));
      const glow=ease(progress(t,7100,7750));leader.style.color=`rgb(${[16,36,84].map((v,i)=>Math.round(v+([246,250,255][i]-v)*glow)).join(',')})`;
      const bank=flightTime<0?Math.sin(elapsed/560)*18:-10+Math.sin(elapsed/740)*9;
      leader.style.transform=`translate(${point[0]}px,${point[1]}px) translate(-50%,-50%) rotate(${bank}deg) scale(${(.4+.6*ease(progress(t,6800,8000)))*leaderScale})`;
      leader.dataset.position=JSON.stringify(point);leader.dataset.scale=String(leaderScale);
    }else leader.style.opacity='0';
    onMapFrame({paper,visible:false,opacity:ease(progress(t,8200,8500))*labelDeparture,layout:'stack',night:flightBlue});
    flockLetter.render(flightTime,size);controls.hidden=flightTime<FLIGHT_DURATION;
    pauseButton.hidden=t>=END;
    note.textContent='';
    note.style.opacity=t<19500?'1':'0';
  }
  function tick(now){
    if(destroyed)return;frame=0;
    if(last&&!paused&&!completed)elapsed=Math.min(DURATION,elapsed+Math.min(now-last,100));
    last=now;render();
    if(elapsed>=DURATION&&!completed){completed=true;$('[data-ending-action="read"]').focus({preventScroll:true});onComplete();}
    if(!destroyed&&!paused&&!completed)frame=requestAnimationFrame(tick);
  }
  function restart(){stopPaperSound(root);soundRun++;previousInsert=previousSeal=0;completed=false;elapsed=0;lastStage='';setPaused(false);render();onReplay();pauseButton.focus({preventScroll:true});}
  root.addEventListener('click',event=>{
    const action=event.target.closest('[data-ending-action]')?.dataset.endingAction;
    if(action==='pause')setPaused(!paused);
    if(action==='replay')restart();
    if(action==='read'){elapsed=2950;completed=false;lastStage='';setPaused(true);render();pauseButton.focus({preventScroll:true});}
    if(action==='explore')onExplore?.();
  },{signal:events.signal});
  root.addEventListener('keydown',event=>{if(event.code==='Space'&&event.target===root){event.preventDefault();setPaused(!paused);}},{signal:events.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused&&!completed){autoPaused=true;setPaused(true);}else if(!document.hidden&&autoPaused){autoPaused=false;setPaused(false);}},{signal:events.signal});
  const resize=new ResizeObserver(()=>{measure();render();});resize.observe(root);
  root.dataset.handwriting='loading';
  measure();render();paper.ready.then(()=>{if(!destroyed){measure();render();}});
  handwritingReady.then(loaded=>{if(!destroyed){root.dataset.handwriting=loaded?'ready':'fallback';measure();render();}});
  frame=requestAnimationFrame(tick);pauseButton.focus({preventScroll:true});
  return {destroy(){if(destroyed)return;stopPaperSound(root);destroyed=true;cancelAnimationFrame(frame);events.abort();resize.disconnect();aerial.destroy();flockLetter.destroy();mail.destroy();paper.destroy();onMapFrame({visible:false});onSoundStop();root.remove();}};
}
