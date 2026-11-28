import {configurePaperSound,stopPaperSound} from './sound/paper-sound.js';
import {mountMusicPlayer} from './music/player.js';
import {mountCallAudio} from './call-audio.js';
import {mountCallSlider} from './call-slider.js';
import {mountEnvelope,prepareEnvelopeAssets} from './envelope/envelope.js';
import {createLeafField} from './envelope/leaf-burst.js';
import {mountMapLabels,projectMapAnchors,atlasAnchors} from './envelope/map-labels.js';
import {mountRadioPuzzle} from './puzzles/radio.js';
import {mountRecordPuzzle} from './puzzles/record.js';
import {mountWishPuzzle,prepareTranslationPaper} from './puzzles/wish.js';
import {mountJourneyRoutes} from './intro/journey-routes.js';
import {mountRecordedIntro} from './intro/recorded-intro.js';
import {travelLightAt} from './intro/travel-light.js';
import {canonicalToPaper,PAPER_WIDTH,PAPER_HEIGHT} from './envelope/map-space.js';

const $ = selector => document.querySelector(selector);
const experience = $('#experience'), answer = $('#answer-call'), panel = $('#call-panel');
const controls = $('#explore-controls'), sheet = $('#clue-sheet'), close = $('#close-clue');
const announcer = $('#announcer'), stations = [...document.querySelectorAll('.station')];
const mapLabels = mountMapLabels(experience,{buttons:stations});
let mapLabelFrame=0,mapSettleUntil=0;
const music = mountMusicPlayer($('#music-controls'));
const callAudio = mountCallAudio({button:answer,isIncoming:()=>experience.dataset.phase==='incoming',settingsRoot:$('#music-controls'),getLevel:()=>$('.music-player-mute').getAttribute('aria-pressed')==='true'?0:Number($('.music-player-volume input').value)/100,onDuckLevel:(value,durationMs)=>music.setSceneGain(value,{durationMs})});
void prepareEnvelopeAssets();
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const petals = createLeafField(experience,{reducedMotion:reducedMotion.matches});
petals.setVisible(false);
const journey = mountJourneyRoutes(experience);
const introHost = document.createElement('div');introHost.className='recorded-intro-host';introHost.hidden=true;panel.append(introHost);
const timers = new Set(), collected = new Set(), sessions = new Map();
let activeStop = null, originButton = null, currentEnvelope = null, currentEnding = null;
let endingScheduled = false, endingTimer = null, endingMounting = false, endingGeneration = 0;
let introFrame=null,introPreviousTime=-1,journeyStarted=false,introGeneration=0;
let journeyEmissions=new Set(),introDockAnimation=null;
let journeyProjection=null;
const recordedIntro=mountRecordedIntro(introHost,{music,reducedMotion:reducedMotion.matches,
  onFrame:renderIntroFrame,onEnd:finishIntro
});
configurePaperSound(()=>{const s=music.snapshot();return {...s,paused:s.userPaused||introFrame?.state==='paused'||currentEnding&&document.querySelector('.birthday-ending')?.dataset.paused==='true',speech:introFrame?.state==='playing'&&['connected','envelope','envelope-night'].includes(experience.dataset.phase)};});
const blessingLines = ['生日快乐，今年看到燕子现场～'];
const isEnding = () => ['finale','sent'].includes(experience.dataset.phase);
const stops = {
  phone:{title:'风里',english:'WIND',body:'',code:'快乐',found:'已填入',chapter:'joy',mount:mountRadioPuzzle},
  record:{title:'回声',english:'ECHO',body:'',code:'birthday',found:'已填入',chapter:'birthday',mount:mountRecordPuzzle},
  wish:{title:'唱片译名机',english:'',body:'',code:'Close to You',found:'已填入',chapter:'everyday',mount:mountWishPuzzle}
};
function later(fn,ms){const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);}
function syncLiveMapLabels(){
  cancelAnimationFrame(mapLabelFrame);
  if(experience.dataset.phase!=='explore')return;
  if(introFrame&&journeyStarted)syncJourneyProjection();
  else mapLabels.update({anchors:atlasAnchors($('#night-atlas')),paperBounds:$('#night-atlas').getBoundingClientRect(),night:0,visible:!experience.dataset.focus,interactive:true});
  // Once stationary, geometry only changes on resize or returning from a stop.
  // Brief settling frames let label avoidance ease to its final position.
  if(performance.now()<mapSettleUntil)mapLabelFrame=requestAnimationFrame(syncLiveMapLabels);
}
function phase(value){stopPaperSound();
  experience.dataset.phase=value;cancelAnimationFrame(mapLabelFrame);
  petals.setVisible(['connected','envelope','envelope-night','explore'].includes(value)&&!experience.dataset.focus);
  journey.setVisible(journeyStarted&&['envelope','envelope-night','explore'].includes(value)&&!experience.dataset.focus);
  if(value==='explore'){mapSettleUntil=performance.now()+700;syncLiveMapLabels();}
  else if(!['envelope','envelope-night'].includes(value))mapLabels.update({visible:false});
}
function updateProgress(){
  experience.dataset.solved=String(collected.size);
  experience.style.setProperty('--route-left','0');
  for(const button of stations){
    const key=button.dataset.stop,wrap=button.closest('.station-wrap'),solved=collected.has(key);
    wrap.classList.toggle('collected',solved);wrap.classList.remove('locked','current');
    button.disabled=experience.dataset.phase!=='explore';
    button.setAttribute('aria-label',`${solved?'重访':'探索'}${stops[key].title}`);
  }
  const complete=collected.size===3;
  $('#open-letter').disabled=experience.dataset.phase!=='explore';
  $('#letter-status').textContent=complete?'查看祝福':'查看信纸';
  $('#letter-sheet').dataset.complete=String(complete);
  $('#letter-title').textContent=complete?'快乐 birthday to you':'11.28';
  $('#replay-delivery').hidden=!complete;
  $('#letter-ending').textContent=complete?blessingLines.join('\n').replace('，','，\n'):'';
  document.querySelectorAll('.letter-seams i').forEach(el=>el.classList.toggle('inked',collected.has(el.dataset.word)));
  document.querySelectorAll('[data-letter-stop]').forEach(el=>{const key=el.dataset.letterStop;el.classList.toggle('empty',!collected.has(key));el.textContent=collected.has(key)?stops[key].code:'____';});
}
function enableExploration(){phase('explore');prepareTranslationPaper();$('#map-world').inert=false;$('#map-world').removeAttribute('aria-hidden');controls.hidden=false;$('#map-world').style.willChange='auto';updateProgress();$('#explore-prompt').textContent='点一个地点，开始探索';announcer.textContent='点一个地点，开始探索。';}
function atlasProjector(){const r=$('#night-atlas').getBoundingClientRect();return (x,y)=>{const p=canonicalToPaper(x,y);return{x:r.left+p.x/PAPER_WIDTH*r.width,y:r.top+p.y/PAPER_HEIGHT*r.height,visible:true,valid:true,occluded:false};};}
function syncJourneyProjection(paper=currentEnvelope?.paper,night=paper?.state.night??0){
  if(!introFrame||!journeyStarted)return;
  const projectPoint=paper?(x,y,options)=>(paper.projectMapPoint||paper.projectPoint)(x,y,options):atlasProjector();
  const visible=['envelope','envelope-night','explore'].includes(experience.dataset.phase)&&!experience.dataset.focus;
  const result=journey.update({time:introFrame.time,markers:introFrame.markers,projectPoint,visible,night});
  const m=introFrame.markers,t=introFrame.time,pulse=at=>t>=at&&t<at+.7?Math.sin((t-at)/.7*Math.PI):0;
  const birthday=t>=m.birthdayStart;
  experience.dataset.birthday=String(birthday);
  const vehicle=result.leg==='flight'?result.planePoint:result.leg==='train'||result.leg==='changsha'?result.trainPoint:null;
  mapLabels.update({anchors:projectMapAnchors(projectPoint),night,visible,interactive:experience.dataset.phase==='explore',activeKeys:birthday?['phone','record','wish']:result.activeKeys,
    paperBounds:paper?.bounds||$('#night-atlas').getBoundingClientRect(),
    safeBottom:experience.dataset.phase==='explore'?100:160,
    avoid:vehicle?[{x:vehicle.x,y:vehicle.y,radius:38}]:[],
    pulses:{phone:Math.max(pulse(m.flightStart),pulse(m.birthdayStart)),record:Math.max(pulse(m.changshaArrival),pulse(m.birthdayStart)),wish:Math.max(pulse(m.guangzhouArrival),pulse(m.birthdayStart))}});
  return journeyProjection={time:t,projectPoint,result};
}
function resetIntroTravel(){
  introGeneration++;currentEnvelope?.destroy();currentEnvelope=null;journey.reset();petals.reset();
  journeyStarted=false;introFrame=null;introPreviousTime=-1;journeyEmissions=new Set();journeyProjection=null;
  introDockAnimation?.cancel();introHost.classList.remove('travel');panel.append(introHost);panel.style.removeProperty('min-height');experience.classList.remove('call-morphed');delete experience.dataset.birthday;
  panel.removeAttribute('aria-hidden');$('.incoming-heading').removeAttribute('aria-hidden');
  applyTravelLight({sky:['#d5edf5','#e5f3ef','#f5f0df'],night:0,warmth:.05,name:'day'});
}
function emitTravelLeaves(projectPoint,key,kind,count,extra={}){
  const stop=stops[key],anchor=projectMapAnchors(projectPoint)[key],r=experience.getBoundingClientRect();
  if(stop&&anchor)petals.burst({x:anchor.x-r.left,y:anchor.y-r.top,kind,count,...extra});
}
function dockCall(){
  const before=introHost.getBoundingClientRect();
  panel.style.minHeight=`${panel.offsetHeight}px`;
  experience.append(introHost);introHost.classList.add('travel');
  const after=introHost.getBoundingClientRect();
  if(!reducedMotion.matches)introDockAnimation=introHost.animate([
    {transform:`translate(${before.x-after.x}px,${before.y-after.y}px)`},
    {transform:'translate(0,0)'}
  ],{duration:650,easing:'cubic-bezier(.2,.65,.25,1)'});
}
function applyTravelLight(light){
  for(const [i,key] of ['top','middle','bottom'].entries())experience.style.setProperty(`--journey-sky-${key}`,light.sky[i]);
  experience.style.setProperty('--journey-night',String(light.night));
  experience.style.setProperty('--journey-warmth',String(light.warmth));
  experience.dataset.journeyDark=String(light.night>.45);experience.dataset.dayPeriod=light.name;
}
function prepareIntroPaper(){
  if(currentEnvelope||journeyStarted||isEnding())return;
  currentEnvelope=mountEnvelope(experience,{callCard:panel,particles:petals,reducedMotion:reducedMotion.matches,manual:true,autoParticles:false,deferred:true,
    onUnfold:()=>{callAudio.stop();phase('envelope');panel.setAttribute('aria-hidden','true');$('.incoming-heading').setAttribute('aria-hidden','true');},
    onFrame:({paper,night,morphing})=>{if(!morphing&&night>.001&&experience.dataset.phase!=='envelope-night')phase('envelope-night');syncJourneyProjection(paper,night);}});
}
function renderIntroFrame(frame){
  if(!frame?.markers||!Number.isFinite(frame.time))return;
  if(frame.time<introPreviousTime-.05||(journeyStarted&&frame.time<frame.markers.flightStart)){resetIntroTravel();phase('connected');}
  introFrame=frame;introPreviousTime=frame.time;
  const t=frame.time,m=frame.markers;
  const light=travelLightAt(t,m);applyTravelLight(light);
  if(!Number.isFinite(m.flightStart)||t<m.flightStart)return;
  if(!journeyStarted){
    prepareIntroPaper();journeyStarted=true;dockCall();currentEnvelope.activate();
  }
  const liftOff=m.planeLiftOff??m.flightStart,flightSpan=Math.max(.1,m.changshaArrival-liftOff);
  const unfoldSpan=Math.max(5.6,Math.min(6.4,m.guangzhouArrival-m.flightStart-.6));
  const dayTime=reducedMotion.matches?1600:6400;
  const settleProgress=Math.min(1,Math.max(0,(t-m.guangzhouArrival)/Math.max(.1,m.recordEnd-m.guangzhouArrival)));
  const foldTime=t<m.flightStart+unfoldSpan?dayTime*Math.max(0,(t-m.flightStart)/unfoldSpan)
    :dayTime+(currentEnvelope.duration-dayTime)*settleProgress;
  currentEnvelope.seek(foldTime,light);
  const projection=journeyProjection?.time===t?journeyProjection:syncJourneyProjection();if(!projection)return;
  // Audio events trigger forces; particles then evolve under their own materials.
  const waves=[
    {id:'g0',at:liftOff+flightSpan*.29,kind:'ginkgo',count:18,key:'phone',side:-1},
    {id:'g1',at:liftOff+flightSpan*.49,kind:'ginkgo',count:18,vehicle:'planePoint',side:1},
    {id:'g2',at:liftOff+flightSpan*.72,kind:'ginkgo',count:18,vehicle:'planePoint',side:-1},
    {id:'k0',at:m.trainStart+.18,kind:'kapok',count:12,vehicle:'trainPoint',side:1},
    {id:'k1',at:m.trainStart+(m.guangzhouArrival-m.trainStart)*.56,kind:'kapok',count:12,vehicle:'trainPoint',side:-1},
    {id:'k2',at:m.guangzhouArrival,kind:'kapok',count:24,key:'wish',side:1},
    {id:'k3',at:m.guangzhouArrival+.55,kind:'kapok',count:24,key:'wish',side:-1},
  ];
  for(const wave of waves){if(t<wave.at||journeyEmissions.has(wave.id))continue;journeyEmissions.add(wave.id);
    const extra={spreadX:35,spreadY:18,staggerMs:18,velocityX:wave.side*3};
    if(wave.key)emitTravelLeaves(projection.projectPoint,wave.key,wave.kind,wave.count,extra);
    else{const p=projection.result[wave.vehicle],r=experience.getBoundingClientRect();if(p)petals.burst({x:p.x-r.left,y:p.y-r.top,kind:wave.kind,count:wave.count,...extra});}
  }
}
function finishIntro(){
  if(!introFrame)return;
  renderIntroFrame({...introFrame,time:Math.max(introFrame.time,introFrame.markers.recordEnd),ended:true});
  const envelope=currentEnvelope,generation=introGeneration;
  if(!envelope)return;
  void envelope.ready.then(()=>{
    if(generation!==introGeneration||currentEnvelope!==envelope)return;
    envelope.seek(envelope.duration);envelope.destroy();currentEnvelope=null;
    introHost.hidden=true;enableExploration();
  });
}
const callSlider = mountCallSlider(answer,{onAnswer:()=>{
  if(experience.dataset.phase!=='incoming')return;
  callAudio.answer();
  music.setSceneGain(1);
  void music.unlockFromGesture();void music.playChapter('joy');
  phase('connected');answer.disabled=true;answer.hidden=true;
  announcer.textContent='电话已接通。';
  panel.inert=false;$('#map-world').inert=true;$('#map-world').setAttribute('aria-hidden','true');
  introHost.hidden=false;recordedIntro.start();
  // Build and decode fold panels while the conversation is still stationary.
  later(prepareIntroPaper,400);
}});
$('#enable-leaf-motion').addEventListener('click',async()=>{
  const button=$('#enable-leaf-motion');
  try{const enabled=await petals.requestMotion();button.textContent=enabled===false?'轻扫落叶':'倾斜已开启';button.disabled=enabled!==false;}
  catch{button.textContent='轻扫落叶';}
});
function signal(key,{clarity=0}={}){
  if(activeStop!==key)return;
  const amount=Math.min(1,Math.max(0,clarity));
  sheet.style.setProperty('--scene-signal',String(amount));
  experience.style.setProperty('--scene-signal',String(amount));
}
// One cancellable transition owns success navigation. A revisit never schedules it.
let advanceTimer=null,advanceGeneration=0;
function cancelAdvance(){clearTimeout(advanceTimer);advanceTimer=null;advanceGeneration++;}
function solveStop(key){
  if(collected.has(key))return;
  collected.add(key);if(key==='phone')music.setChapterCompleted('joy',true);
  updateProgress();refreshContinueLabels();
  if(activeStop===key)$('.clue-ticket').classList.add('solved-ticket');
  $('#scene-response').textContent='';$('#scene-letter').hidden=true;
  announcer.textContent='✓';
}
function continueLabel(){return collected.size===3?'看祝福':'下一站';}
function refreshContinueLabels(){for(const b of sheet.querySelectorAll('[data-continue=ready]'))b.textContent=continueLabel();}
function continueStop(key){
  if(activeStop!==key||!sheet.open||!collected.has(key))return;
  const next=['phone','record','wish'].find(id=>!collected.has(id));
  if(next)openClue(next);else void startEnding();
}
function openClue(key,button){
  if(experience.dataset.phase!=='explore'||!stops[key])return;
  if(activeStop===key&&sheet.open)return;
  cancelAdvance();
  if(activeStop)sessions.get(activeStop)?.puzzle.suspend?.();
  activeStop=key;
  if(button&&!sheet.contains(button))originButton=button;
  const stop=stops[key];
  if(key==='record'){void music.prepareBirthday();void music.unlockFromGesture({start:false});}
  else{void music.unlockFromGesture({start:false});void music.playChapter(stop.chapter);}
  music.setClarity(1);
  $('.clue-ticket').dataset.kind=key;sheet.dataset.scene=key;
  $('.clue-ticket').classList.toggle('solved-ticket',collected.has(key));
  $('#clue-english').textContent=stop.english;$('#clue-title').textContent=stop.title;$('#clue-body').textContent=stop.body;
  $('#scene-response').textContent='';
  $('#scene-letter').hidden=true;
  sheet.style.setProperty('--scene-signal','0');
  for(const session of sessions.values())session.node.hidden=true;
  if(!sessions.has(key)){
    const node=document.createElement('div');node.className=`object-scene object-scene-${key}`;$('#clue-interaction').append(node);
    sessions.set(key,{node,puzzle:stop.mount(node,{music,reducedMotion:reducedMotion.matches,onSolve:()=>solveStop(key),onContinue:()=>continueStop(key),getContinueLabel:continueLabel,onSignal:value=>signal(key,value)})});
  }
  const session=sessions.get(key);session.node.hidden=false;session.puzzle.resume?.();refreshContinueLabels();
  const pos={phone:['61%','19%'],record:['45%','62%'],wish:['47%','80%']}[key];
  experience.style.setProperty('--focus-x',pos[0]);experience.style.setProperty('--focus-y',pos[1]);
  experience.dataset.focus=key;
  petals.setVisible(false);
  journey.setVisible(false);mapLabels.update({visible:false});
  sheet.querySelectorAll('[data-roam]').forEach(link=>link.setAttribute('aria-current',String(link.dataset.roam===key)));
  if(!sheet.open)sheet.showModal();
  sheet.scrollTop=0;
  close.focus({preventScroll:true});
}
stations.forEach(button=>button.addEventListener('click',()=>openClue(button.dataset.stop,button)));
sheet.querySelectorAll('[data-roam]').forEach(button=>button.addEventListener('click',()=>openClue(button.dataset.roam,button)));
close.addEventListener('click',()=>sheet.close());
function openLetter(){$('#letter-sheet').showModal();$('#close-letter').focus({preventScroll:true});}
$('#open-letter').addEventListener('click',openLetter);
$('#scene-letter').addEventListener('click',openLetter);
$('#close-letter').addEventListener('click',()=>$('#letter-sheet').close());
$('#letter-sheet').addEventListener('close',()=>{if(!isEnding())(sheet.open?$('#scene-letter'):$('#open-letter')).focus({preventScroll:true});});
document.querySelectorAll('[data-letter-stop]').forEach(button=>button.addEventListener('click',()=>{const key=button.dataset.letterStop;$('#letter-sheet').close();openClue(key,stations.find(s=>s.dataset.stop===key));}));
$('#scene-sound').addEventListener('click',()=>$('.music-player-toggle').click());
$('.music-player-panel').addEventListener('close',()=>{if(!isEnding()&&sheet.open)$('#scene-sound').focus({preventScroll:true});});
sheet.addEventListener('click',event=>{if(event.target===sheet)sheet.close();});
sheet.addEventListener('close',()=>{cancelAdvance();sessions.get(activeStop)?.puzzle.suspend?.();music.setClarity(1);delete experience.dataset.focus;petals.setVisible(experience.dataset.phase==='explore');if(!isEnding())originButton?.focus({preventScroll:true});activeStop=null;mapSettleUntil=performance.now()+800;syncLiveMapLabels();});
function closeSceneDialogs(){
  for(const dialog of [$('.music-player-panel'),$('#letter-sheet'),sheet])if(dialog.open)dialog.close();
}
function returnToMap(){
  cancelAdvance();
  endingGeneration++;
  currentEnding?.destroy();currentEnding=null;
  $('#music-controls').inert=false;controls.inert=false;
  delete experience.dataset.focus;enableExploration();
  $('#open-letter').focus({preventScroll:true});
}
async function startEnding(){
  cancelAdvance();
  if(collected.size!==3||endingMounting||experience.dataset.phase!=='explore')return;
  const generation=++endingGeneration;
  endingMounting=true;
  try {
  const {mountBirthdayEnding}=await import('./ending/ending.js');
  if(generation!==endingGeneration||experience.dataset.phase!=='explore')return;
  clearTimeout(endingTimer);endingTimer=null;endingScheduled=true;
  // Set phase before native dialog close events can restore background focus.
  phase('finale');
  sessions.forEach(session=>session.puzzle.suspend?.());
  closeSceneDialogs();
  $('#map-world').inert=true;controls.inert=true;$('#music-controls').inert=true;
  delete experience.dataset.focus;
  currentEnding?.destroy();
  music.setClarity(1);
  currentEnding=mountBirthdayEnding(experience,{
    reducedMotion:reducedMotion.matches,messageLines:blessingLines,
    onSoundFrame:frame=>callAudio.endingFrame(frame),
    onSoundStop:()=>callAudio.stopEnding(),
    onMapFrame:({paper,visible,opacity,layout,night})=>mapLabels.update({
      anchors:paper?projectMapAnchors((x,y)=>(paper.projectMapPoint||paper.projectPoint)(x,y,{side:'back'})):{},
      visible,opacity,layout,night,retainOccluded:true,interactive:false
    }),
    onComplete(){if(generation!==endingGeneration)return;phase('sent');announcer.textContent='信封被燕子托着，送向远处。';},
    onReplay(){phase('finale');},onExplore:returnToMap
  });
  } catch {
    announcer.textContent='送信动画暂时没有加载好，可以从信纸重新打开。';
    if(isEnding())returnToMap();
  } finally {endingMounting=false;}
}
$('#replay-delivery').addEventListener('click',startEnding);
$('#replay').addEventListener('click',()=>{
  cancelAdvance();
  recordedIntro.reset();resetIntroTravel();introHost.hidden=true;
  endingGeneration++;
  clearTimeout(endingTimer);endingTimer=null;
  currentEnding?.destroy();currentEnding=null;$('#music-controls').inert=false;controls.inert=false;
  if(sheet.open)sheet.close();
  timers.forEach(clearTimeout);timers.clear();currentEnvelope?.destroy();currentEnvelope=null;experience.classList.add('resetting');experience.classList.remove('call-morphed');phase('incoming');
  petals.reset();
  music.setSceneGain(0);
  callAudio.replay();
  panel.inert=false;panel.removeAttribute('aria-hidden');$('#map-world').inert=false;$('#map-world').removeAttribute('aria-hidden');$('.incoming-heading').removeAttribute('aria-hidden');$('#map-world').style.willChange='transform';controls.hidden=true;
  answer.hidden=false;answer.disabled=false;
  callSlider.reset();
  updateProgress();announcer.textContent='重播生日来电。你留下的声音与花仍然保留。';answer.focus({preventScroll:true});
  requestAnimationFrame(()=>requestAnimationFrame(()=>experience.classList.remove('resetting')));
});
updateProgress();

window.addEventListener('resize',()=>{mapSettleUntil=performance.now()+800;syncLiveMapLabels();});
