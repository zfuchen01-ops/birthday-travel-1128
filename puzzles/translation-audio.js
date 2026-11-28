import {paperContact,paperSwipe,stopPaperSound} from '../sound/paper-sound.js';
import {EXAMPLE_LYRICS} from './lyric-cues.js';
import {TRANSLATION_EXAMPLES} from './translation-examples.js';
const clamp=(n,min=0,max=1)=>Math.max(min,Math.min(max,n));

/** Independent example recordings. Never selects, seeks or pauses the main music. */
export function mountTranslationAudio({getLevel=()=>.65,getPaused=()=>false,onDuckLevel=()=>{},onState=()=>{},sources=TRANSLATION_EXAMPLES,settingsRoot=document.querySelector('#music-controls')}={}) {
  const paperOwner={},paperAction={n:0};
  const configs=new Map(Object.entries(sources).map(([id,item])=>[id,{...item,id,objectUrl:''}]));
  const states=new Map(),prepared=new Map();const events=new AbortController();const mechanicalNodes=new Set();
  let queued=null,replaceSerial=0,replacing=false,replacement=null;
  let serial=0,active=null,destroyed=false,ducked=false,context=null,mechanicalGain=null;
  const level=()=>{try{return clamp(Number(getLevel())||0);}catch{return 0;}};
  const initial=id=>({id,status:'idle',available:Boolean(configs.get(id)?.src),loaded:false,playing:false,currentTime:0,sourceTime:0,duration:0,progress:0,error:''});
  for(const id of configs.keys())states.set(id,initial(id));
  function emit(id,patch={}) {
    const state={...(states.get(id)||initial(id)),...patch};states.set(id,state);
    try{onState({...state});}catch{/* A UI failure must not strand audio ownership. */}
    return state;
  }
  function duck(value,durationMs) {try{onDuckLevel(value,{durationMs});}catch{}}
  function releaseDuck(durationMs=600){if(!ducked)return;ducked=false;duck(1,durationMs);}
  function clearMechanical(){stopPaperSound(paperOwner);for(const node of mechanicalNodes){try{node.stop();}catch{}try{node.disconnect();}catch{}}mechanicalNodes.clear();}
  function detach(entry) {
    if(!entry)return;
    cancelAnimationFrame(entry.frame);clearTimeout(entry.timeout);entry.events.abort();
    entry.audio.pause();entry.audio.removeAttribute('src');entry.audio.load();entry.audio.remove();
  }
  function clearActive({restore=true,status='idle',reason='stopped'}={}) {
    ++serial;const previous=active;active=null;detach(previous);
    if(restore)releaseDuck();
    if(previous)emit(previous.id,{status,playing:false,reason,requestId:previous.requestId});
  }
  function sourceRange(entry){
    const total=Number.isFinite(entry.audio.duration)?entry.audio.duration:0;
    const start=Math.max(0,Number(entry.config.start)||0);
    const stop=Number.isFinite(entry.config.end)?Math.min(entry.config.end,total||Infinity):total;
    return {start,end:stop,duration:Math.max(0,stop-start)};
  }
  function sample(entry){const range=sourceRange(entry),time=clamp(entry.audio.currentTime-range.start,0,range.duration||Infinity);return {currentTime:time,sourceTime:entry.audio.currentTime,duration:range.duration,progress:range.duration?clamp(time/range.duration):0,loaded:entry.audio.readyState>=2};}
  function current(entry){return !destroyed&&active===entry&&entry.serial===serial;}
  function finish(entry,status,error='',reason=status) {
    if(!current(entry))return;
    const snapshot=sample(entry);active=null;++serial;detach(entry);if(!replacing)releaseDuck();
    emit(entry.id,{...snapshot,status,playing:false,error,reason,requestId:entry.requestId,progress:status==='ended'?1:snapshot.progress});
    const next=queued;queued=null;if(next){if(status==='ended'){if(next.id)void play(next.id).then(next.resolve);else next.resolve(true);}else next.resolve(false);}
  }
  function tick(entry){
    entry.frame=0;if(!current(entry))return;
    setLevel();
    if(getPaused()&&!entry.userHeld){entry.userHeld=true;entry.audio.pause();releaseDuck(200);emit(entry.id,{status:'paused',playing:false,reason:'user-paused',requestId:entry.requestId});}
    if(!getPaused()&&entry.userHeld&&!entry.resuming){entry.resuming=true;entry.userHeld=false;Promise.resolve(entry.audio.play()).catch(()=>{if(current(entry))finish(entry,'error','试听暂停后未能恢复。','resume-error');}).finally(()=>{entry.resuming=false;});}
    const snapshot=sample(entry),range=sourceRange(entry);
    if(entry.stopAt!==undefined&&snapshot.currentTime>=entry.stopAt){finish(entry,'ended','','lyric-boundary');return;}
    if(Number.isFinite(entry.config.end)&&entry.config.end<entry.audio.duration-.002&&range.end>range.start&&entry.audio.currentTime>=range.end){finish(entry,'ended','','segment-ended');return;}
    emit(entry.id,{...snapshot,requestId:entry.requestId});entry.frame=requestAnimationFrame(()=>tick(entry));
  }
  function unlockMechanical(){/* Shared paper bus unlocks from the same user gesture. */}
  function setLevel(){
    const value=level();if(active){active.audio.volume=value*(active.mix??1);active.audio.muted=value===0;}
    if(mechanicalGain&&context)mechanicalGain.gain.setValueAtTime(value,context.currentTime);
  }
  function mechanical(kind='click'){if(getPaused()||!level()||document.hidden)return false;if(kind==='click')paperContact(paperOwner,`align-${paperAction.n++}`,'contact',.08);else paperSwipe(paperOwner,'slide',kind==='feed'?.09:.075);return true;}
  function createAudio(id,config){
    const audio=document.createElement('audio');audio.dataset.example=id;audio.hidden=true;audio.preload='auto';audio.playsInline=true;audio.loop=false;audio.src=config.src;return audio;
  }
  function discardPrepared(id){
    const entry=prepared.get(id);if(!entry)return;
    prepared.delete(id);entry.settle(false);entry.audio.removeAttribute('src');entry.audio.load();entry.audio.remove();
  }
  /** Preload only: no play/pause unlock trick and no ownership of the music duck. */
  function prepare(id){
    const config=configs.get(id);
    if(destroyed||!config?.src)return Promise.resolve(false);
    if(active?.id===id)return Promise.resolve(active.audio.readyState>=2);
    if(prepared.has(id))return prepared.get(id).promise;
    const audio=createAudio(id,config),controller=new AbortController();
    const entry={audio,source:config.src,controller,timeout:0,promise:null,settle:null};
    let settled=false;
    entry.promise=new Promise(resolve=>{entry.settle=value=>{if(settled)return;settled=true;clearTimeout(entry.timeout);controller.abort();resolve(value);};});
    prepared.set(id,entry);
    audio.addEventListener('loadeddata',()=>entry.settle(true),{signal:controller.signal});
    audio.addEventListener('error',()=>discardPrepared(id),{signal:controller.signal});
    entry.timeout=setTimeout(()=>{if(prepared.get(id)===entry)discardPrepared(id);},12000);
    audio.load();return entry.promise;
  }
  function takePrepared(id,config){
    const entry=prepared.get(id);if(!entry)return createAudio(id,config);
    if(entry.source!==config.src){discardPrepared(id);return createAudio(id,config);}
    prepared.delete(id);entry.settle(entry.audio.readyState>=2);return entry.audio;
  }
  function play(id,{handoff=false}={}) {
    if(destroyed)return Promise.resolve(false);
    if(getPaused()){emit(id,{status:'paused',playing:false,error:'',reason:'user-paused',requestId:replaceSerial});return Promise.resolve(false);}
    unlockMechanical();const config=configs.get(id);
    // Stop the previous element before creating the next, including pending plays.
    clearActive({restore:!handoff,status:'idle',reason:'replaced'});
    if(!config?.src){releaseDuck();emit(id,{...initial(id),status:'missing',reason:'no-source',requestId:replaceSerial});return Promise.resolve(false);}
    const audio=takePrepared(id,config);audio.className='translation-example-audio';
    const entry={id,config,audio,serial,requestId:replaceSerial,mix:handoff?0:1,events:new AbortController(),frame:0,timeout:0};active=entry;document.body.append(audio);setLevel();
    const on=(name,fn)=>audio.addEventListener(name,fn,{signal:entry.events.signal});
    emit(id,{...initial(id),status:'loading',available:true,reason:'requested',requestId:entry.requestId});
    const onMetadata=()=>{if(!current(entry))return;const range=sourceRange(entry);if(range.duration<=0){finish(entry,'error','所选片段不在音频范围内。','invalid-range');return;}if(audio.currentTime!==range.start)try{audio.currentTime=range.start;}catch{}emit(id,{...sample(entry),requestId:entry.requestId});};
    on('loadedmetadata',onMetadata);
    on('loadeddata',()=>{if(current(entry))emit(id,{...sample(entry),requestId:entry.requestId});});
    on('playing',()=>{if(!current(entry))return;clearTimeout(entry.timeout);ducked=true;duck(.25,200);emit(id,{...sample(entry),status:'playing',playing:true,reason:'native-playing',requestId:entry.requestId});if(handoff)void fadeMix(entry,1,160);if(!entry.frame)entry.frame=requestAnimationFrame(()=>tick(entry));});
    on('waiting',()=>{if(current(entry)){if(!replacing)releaseDuck();emit(id,{status:'loading',playing:false,reason:'buffering',requestId:entry.requestId});}});
    on('pause',()=>{if(current(entry)&&!entry.userHeld&&!audio.ended)finish(entry,'idle','','native-paused');});
    on('ended',()=>finish(entry,'ended','','native-ended'));
    on('error',()=>finish(entry,'error','试听暂不可用。','media-error'));
    entry.timeout=setTimeout(()=>finish(entry,'error','音频载入超时。','load-timeout'),12000);
    if(audio.readyState>=1)onMetadata();
    if(!current(entry))return Promise.resolve(false);
    if(Number(config.start)>0&&audio.readyState<1)try{audio.currentTime=Number(config.start);}catch{}
    let pending;try{pending=audio.play();}catch(error){finish(entry,'error',error.message,'play-rejected');return Promise.resolve(false);}
    return Promise.resolve(pending).then(()=>current(entry)&&!audio.paused).catch(error=>{if(current(entry))finish(entry,'error',error.name==='NotAllowedError'?'轻点重听以开启声音。':'试听暂不可用。','play-rejected');return false;});
  }
  function fadeMix(entry,to,ms){
    const from=entry.mix??1,start=performance.now();return new Promise(resolve=>{const step=now=>{if(!current(entry)){resolve();return;}const p=clamp((now-start)/ms);entry.mix=from+(to-from)*p;setLevel();if(p<1)requestAnimationFrame(step);else resolve();};requestAnimationFrame(step);});
  }
  async function replace(id){
    const ticket=++replaceSerial;replacing=true;
    if(replacement)replacement.cancelled='superseded';
    const request={id,ticket,cancelled:''};replacement=request;
    const result=status=>({ok:status==='playing'||status==='stopped',status,id,requestId:ticket});
    const cancelled=()=>request.cancelled||(destroyed?'cancelled':ticket!==replaceSerial?'superseded':'');
    if(queued){queued.resolve(false);queued=null;}
    const previous=active,loading=id?prepare(id):Promise.resolve(true);
    // Keep ownership of the duck through the short, silent handover gap.
    if(previous){ducked=true;duck(.25,160);}
    const [ready]=await Promise.all([loading,previous?fadeMix(previous,0,190):Promise.resolve()]);
    if(cancelled())return result(cancelled());
    clearActive({restore:false,status:'idle',reason:'input-handoff'});
    if(!id){replacing=false;releaseDuck();return result('stopped');}
    if(!ready){replacing=false;releaseDuck();emit(id,{status:'error',playing:false,error:'试听暂不可用。',reason:'prepare-failed',requestId:ticket});return result('error');}
    const ok=await play(id,{handoff:true});
    if(cancelled())return result(cancelled());
    replacing=false;if(!ok)releaseDuck();return result(ok?'playing':getPaused()?'paused':'error');
  }
  function queueAfterPhrase(id){
    if(!active)return id?play(id):Promise.resolve(true);
    if(queued){queued.resolve(false);queued=null;}
    const t=sample(active).currentTime;const cue=EXAMPLE_LYRICS[active.id]?.find(c=>c.boundary&&c.end>t+.06);
    active.stopAt=cue?.end??sourceRange(active).duration;if(id)prepare(id);
    return new Promise(resolve=>{queued={id,resolve};});
  }
  function stop(){if(replacement)replacement.cancelled='cancelled';replaceSerial++;replacing=false;if(queued){queued.resolve(false);queued=null;}clearActive();clearMechanical();for(const id of [...prepared.keys()])discardPrepared(id);}
  function setSource(id,source,{start=0,end=null}={}) {
    if(destroyed||!configs.has(id))return false;
    if(active?.id===id)stop();discardPrepared(id);const config=configs.get(id);
    if(config.objectUrl)URL.revokeObjectURL(config.objectUrl);
    config.objectUrl=source instanceof Blob?URL.createObjectURL(source):'';
    config.src=config.objectUrl||(typeof source==='string'?source:'');config.start=Math.max(0,Number(start)||0);config.end=Number.isFinite(end)?end:null;
    emit(id,{...initial(id),available:Boolean(config.src)});return true;
  }
  settingsRoot?.addEventListener('input',setLevel,{signal:events.signal});settingsRoot?.addEventListener('click',setLevel,{signal:events.signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();},{signal:events.signal});window.addEventListener('pagehide',stop,{signal:events.signal});
  return {play,replace,queueAfterPhrase,prepare,unlockFromGesture:unlockMechanical,stop,setLevel,setSource,mechanical,getRequestId:()=>replaceSerial,getState:id=>({...states.get(id||active?.id)||initial(id||null)}),
    destroy(){if(destroyed)return;stop();destroyed=true;events.abort();for(const config of configs.values())if(config.objectUrl)URL.revokeObjectURL(config.objectUrl);if(context&&context.state!=='closed')void context.close().catch(()=>{});},
  };
}
