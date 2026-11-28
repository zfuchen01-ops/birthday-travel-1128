import {recordedIntroConfig, introPreviewMarkers, introMarkerFields} from './config.js';
import {subtitleAt} from './subtitles.js';

const clamp = (n, min=0, max=1) => Math.min(max, Math.max(min, n));
const timeText = seconds => {
  const value=Math.max(0,Math.floor(Number(seconds)||0));
  return `${String(Math.floor(value/60)).padStart(2,'0')}:${String(value%60).padStart(2,'0')}`;
};

/** Resolve the optional end cue against the real file and validate source-time cues. */
export function validateIntroMarkers(input={}, duration=NaN) {
  const markers={};
  for(const [key] of introMarkerFields){
    const raw=input[key];
    markers[key]=raw===null||raw===undefined||raw===''?null:Number(raw);
  }
  if(markers.recordEnd===null&&Number.isFinite(duration))markers.recordEnd=duration;
  for(const [key,label] of introMarkerFields){
    if(!Number.isFinite(markers[key])||markers[key]<0)return {valid:false,markers,error:`请填写“${label}”的秒数。`};
  }
  const m=markers;
  if(!(m.recordStart<=m.flightStart&&m.flightStart<m.changshaArrival&&m.changshaArrival<=m.trainStart&&m.trainStart<m.guangzhouArrival&&m.guangzhouArrival<=m.recordEnd&&m.recordStart<m.recordEnd))
    return {valid:false,markers,error:'标记须按录音顺序排列；抵达长沙与列车出发可以是同一时刻。'};
  if(Number.isFinite(duration)&&m.recordEnd>duration+.02)return {valid:false,markers,error:'结束标记不能超过录音长度。'};
  m.trainReveal=clamp(Number.isFinite(input.trainReveal)?input.trainReveal:m.changshaArrival,m.changshaArrival,m.trainStart);
  m.planeLiftOff=clamp(Number.isFinite(input.planeLiftOff)?input.planeLiftOff:m.flightStart,m.flightStart,m.changshaArrival-.1);
  m.birthdayStart=clamp(Number.isFinite(input.birthdayStart)?input.birthdayStart:m.recordEnd-.6,m.guangzhouArrival,m.recordEnd);
  return {valid:true,markers,error:''};
}

/**
 * The real timeline is audio.currentTime (seconds), including pauses and seeks.
 * start() must run inside the answer gesture. Missing audio never starts a clock.
 * onFrame({mode,time,elapsed,duration,markers,segment,segmentProgress,progress,
 *          playing,paused,ended}); preview is a separately labelled silent clock.
 * Files/cues are session-only; there is no upload or storage write.
 */
export function mountRecordedIntro(container, {
  music, onFrame=()=>{}, onEnd=()=>{}, onState=()=>{}, reducedMotion=false,
  config=recordedIntroConfig,
}={}) {
  if(!container?.append)throw new TypeError('Recorded intro needs a container.');
  const doc=container.ownerDocument, view=doc.defaultView;
  if(!doc.querySelector('link[data-recorded-intro-styles]')){
    const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('./recorded-intro.css',import.meta.url).href;
    link.dataset.recordedIntroStyles='';doc.head.append(link);
  }
  const root=doc.createElement('section');root.className='recorded-intro';root.hidden=true;
  const authorMode=new URLSearchParams(view.location.search).get('author')==='1';
  root.dataset.author=String(authorMode);
  root.setAttribute('aria-label','开场通话');
  root.innerHTML=`
    <div class="recorded-intro-top"><span class="recorded-intro-mode">未加入录音</span><output class="recorded-intro-time" aria-label="通话时间">00:00</output></div>
    <div class="recorded-intro-wave" aria-hidden="true">${'<i></i>'.repeat(11)}</div>
    <p class="recorded-intro-status sr-only" role="status" aria-live="polite">录音待加入</p>
    <div class="call-subtitles" aria-label="通话字幕" aria-live="off"><p></p></div>
    <div class="recorded-intro-actions">
      <button class="recorded-intro-play" type="button" hidden>播放录音</button>
      <button class="recorded-intro-replay" type="button" hidden>重听</button>
      <button class="recorded-intro-captions" type="button" aria-pressed="true">字幕 开</button>
      <button class="recorded-intro-preview" type="button">预览旅程</button>
      <button class="recorded-intro-settings" type="button" aria-haspopup="dialog" aria-label="录音设置"><span class="recorded-intro-settings-long">录音设置</span><span class="recorded-intro-settings-short" aria-hidden="true">设置</span></button>
    </div>
    <audio class="recorded-intro-audio" preload="metadata" playsinline aria-hidden="true"></audio>`;
  container.append(root);
  const dialog=doc.createElement('dialog');dialog.className='recorded-intro-editor';dialog.setAttribute('aria-label','开场录音 · 作者设置');
  dialog.innerHTML=`<div class="recorded-intro-editor-top"><h2>开场录音</h2><button type="button" data-intro-close aria-label="关闭录音设置">×</button></div>
    <p class="recorded-intro-editor-note">作者设置。本机选择的替换录音和时间标记只在本页生效，不会上传；刷新恢复预设录音。</p>
    <label class="recorded-intro-file-label">本机录音<input class="recorded-intro-file" type="file" accept="audio/*,.mp3,.m4a,.wav,.aac,.ogg,.opus,.flac"></label>
    <div class="recorded-intro-file-row"><p class="recorded-intro-file-state">尚未加入录音</p><button type="button" class="recorded-intro-remove" disabled>移除</button></div>
    <form class="recorded-intro-marker-form" novalidate><div class="recorded-intro-markers">
    ${introMarkerFields.map(([key,label])=>`<label><span>${label}</span><span class="recorded-intro-marker-input"><input name="${key}" type="number" min="0" step="0.01" inputmode="decimal" placeholder="${key==='recordEnd'?'音频结尾':'秒'}" aria-label="${label}秒数"><small>秒</small></span></label>`).join('')}
    </div><p class="recorded-intro-editor-note">按录音里的语句填写。长沙停留可很短，抵达和列车出发可填同一秒。标记只控制画面，不裁剪录音；“录音结束”留空时使用文件长度，填早时画面会等录音播完。</p>
    <p class="recorded-intro-marker-message" role="status" aria-live="polite">时间标记尚未校准。</p><button class="recorded-intro-apply" type="submit">应用时间标记</button></form>`;
  doc.body.append(dialog);
  const $=selector=>root.querySelector(selector), edit=selector=>dialog.querySelector(selector);
  const audio=$('audio'), wave=[...root.querySelectorAll('.recorded-intro-wave i')];
  // Keep the playing media node mounted while the visible call moves to the
  // map's caption dock; reparenting an active <audio> can pause it on mobile.
  doc.body.append(audio);
  const playButton=$('.recorded-intro-play'), replayButton=$('.recorded-intro-replay'), previewButton=$('.recorded-intro-preview');
  const controller=new AbortController(), options={signal:controller.signal};
  let source=String(config.src||'').trim(), objectURL='', fileName='';
  let markers={...recordedIntroConfig.markers,...config.markers}, calibrated=config.calibrated===true;
  let mode='none',state='idle',active=false,destroyed=false,completed=false,frame=0,serial=0;
  let previewTime=0,previewLast=0,duckOwned=false,level=0,lastClockText='';
  let captionsEnabled=true,lastSubtitle=-2;
  let context=null,sourceNode=null,analyser=null,waveData=null;
  const listen=(target,type,fn)=>target.addEventListener(type,fn,options);
  function validated(){return validateIntroMarkers(markers,audio.duration);}
  function ready(){return Boolean(source&&calibrated&&validated().valid);}
  function currentMarkers(){return mode==='preview'?{...introPreviewMarkers}:validated().markers;}
  function currentTime(){return mode==='recorded'?audio.currentTime:mode==='preview'?previewTime:0;}
  function getState(){
    const m=currentMarkers(),time=currentTime();
    const playing=state==='playing'||state==='previewing',paused=state==='paused';
    let segment='call',from=m.recordStart,to=m.flightStart;
    if(completed){segment='complete';from=m.recordEnd;to=m.recordEnd;}
    else if(Number.isFinite(m.guangzhouArrival)&&time>=m.guangzhouArrival){segment='guangzhou';from=m.guangzhouArrival;to=m.recordEnd;}
    else if(Number.isFinite(m.trainStart)&&time>=m.trainStart){segment='train';from=m.trainStart;to=m.guangzhouArrival;}
    else if(Number.isFinite(m.changshaArrival)&&time>=m.changshaArrival){segment='changsha';from=m.changshaArrival;to=m.trainStart;}
    else if(Number.isFinite(m.flightStart)&&time>=m.flightStart){segment='flight';from=m.flightStart;to=m.changshaArrival;}
    return {mode,state,time,elapsed:Math.max(0,time-(m.recordStart||0)),duration:m.recordEnd||0,
      recordingDuration:Number.isFinite(audio.duration)?audio.duration:null,markers:m,segment,
      segmentProgress:Number.isFinite(from)&&Number.isFinite(to)?clamp((time-from)/Math.max(.00001,to-from)):0,
      progress:Number.isFinite(m.recordEnd)&&m.recordEnd>m.recordStart?clamp((time-m.recordStart)/(m.recordEnd-m.recordStart)):0,
      playing,paused,ended:completed,ready:ready(),calibrated,sourceAvailable:Boolean(source),level};
  }
  function render(){
    const value=getState();
    Object.assign(root.dataset,{state,mode,clock:mode==='recorded'?'audio.currentTime':mode==='preview'?'preview':'none',
      currentTime:String(value.time),ready:String(value.ready),calibrated:String(calibrated),paused:String(value.paused),level:level.toFixed(4),duckOwned:String(duckOwned)});
    const shown=timeText(value.elapsed);if(shown!==lastClockText){$('.recorded-intro-time').textContent=shown;lastClockText=shown;}
    const birthday=mode==='recorded'&&value.time>=value.markers.birthdayStart;
    root.dataset.birthday=String(birthday);
    $('.recorded-intro-mode').textContent=mode==='preview'?'旅程预览 · 无录音':birthday?'11.28':'通话中';
    const labels={idle:'录音待加入',waiting:'录音待加入',uncalibrated:'时间标记待校准',ready:'录音已就绪',loading:'正在载入录音',playing:'录音播放中',buffering:'正在缓冲录音',previewing:'预览中',paused:mode==='preview'?'预览已暂停':'录音已暂停',ended:mode==='preview'?'预览结束':'录音已播放完',stopped:'通话已停止',error:'录音无法播放，请检查文件'};
    $('.recorded-intro-status').textContent=labels[state]||labels.waiting;
    playButton.hidden=!(active||value.ready);playButton.disabled=state==='loading';
    playButton.textContent=value.playing||state==='buffering'?'暂停':value.paused?'继续':mode==='preview'&&completed?'再次预览':'播放录音';
    playButton.setAttribute('aria-label',playButton.textContent);
    replayButton.hidden=mode==='none'||(!active&&!completed);
    previewButton.hidden=!authorMode||value.playing||value.paused||value.ready;
    $('.recorded-intro-settings').hidden=!authorMode;
    const subtitle=mode==='recorded'?subtitleAt(value.time):{index:-1,cue:null};
    const captions=$('.call-subtitles');captions.hidden=!captionsEnabled;
    root.dataset.subtitleIndex=String(subtitle.index);
    if(subtitle.index!==lastSubtitle){
      lastSubtitle=subtitle.index;captions.querySelector('p').textContent=subtitle.cue?.text||'';
      captions.dataset.active=String(Boolean(subtitle.cue));
      if(subtitle.cue&&!reducedMotion)captions.querySelector('p').animate([{opacity:.25,transform:'translateY(2px)'},{opacity:1,transform:'translateY(0)'}],{duration:160,easing:'ease-out'});
    }
    for(let i=0;i<wave.length;i++){
      const measured=mode==='recorded'&&value.playing&&!reducedMotion?Math.max(.07,level*(.48+.52*Math.sin((i+1)*1.7)**2)):0;
      wave[i].style.transform=`scaleY(${.12+measured*.88})`;
    }
  }
  function publish(){if(destroyed)return;render();onState(getState());}
  function setState(next){state=next;publish();}
  function setDuck(){if(!duckOwned){duckOwned=true;music?.setSceneGain?.(.3,{durationMs:200});}}
  function releaseDuck(durationMs){if(!duckOwned)return;duckOwned=false;music?.setSceneGain?.(1,{durationMs});}
  function syncVoiceLevel(){
    const volume=doc.querySelector('.music-player-volume input'),mute=doc.querySelector('.music-player-mute');
    audio.volume=volume?clamp(Number(volume.value)/100):.65;
    audio.muted=mute?.getAttribute('aria-pressed')==='true';
    root.dataset.voiceVolume=String(audio.volume);root.dataset.voiceMuted=String(audio.muted);
  }
  function unlockVoice(){
    const url=new URL(source,doc.baseURI);
    if(url.protocol!=='blob:'&&url.origin!==view.location.origin)return;
    if(!context){
      const Audio=view.AudioContext||view.webkitAudioContext;
      if(Audio)try{context=new Audio();sourceNode=context.createMediaElementSource(audio);analyser=context.createAnalyser();analyser.fftSize=256;analyser.smoothingTimeConstant=.65;sourceNode.connect(analyser).connect(context.destination);waveData=new Uint8Array(analyser.fftSize);}catch{sourceNode?.disconnect();if(sourceNode&&context)sourceNode.connect(context.destination);analyser=null;}
    }
    if(context?.state==='suspended')void context.resume().catch(()=>{});
  }
  function readLevel(){
    if(!analyser||audio.paused||audio.muted){level=0;return;}
    analyser.getByteTimeDomainData(waveData);let sum=0;
    for(const value of waveData){const n=(value-128)/128;sum+=n*n;}
    level=clamp(Math.sqrt(sum/waveData.length)*5);
  }
  function emitFrame(){if(destroyed||mode==='none')return;readLevel();render();onFrame(getState());}
  function cancelFrame(){cancelAnimationFrame(frame);frame=0;previewLast=0;}
  function finish(reason){
    if(!active||completed||destroyed)return;
    completed=true;active=false;cancelFrame();level=0;
    releaseDuck(700);state='ended';publish();emitFrame();onEnd({...getState(),reason});
  }
  function tick(now){
    frame=0;if(destroyed||!active||state==='paused')return;
    if(mode==='preview'){
      if(previewLast)previewTime=Math.min(introPreviewMarkers.recordEnd,previewTime+(now-previewLast)/1000);
      previewLast=now;
      if(previewTime>=introPreviewMarkers.recordEnd){finish('preview-end');return;}
    }
    emitFrame();frame=requestAnimationFrame(tick);
  }
  function requestFrame(){if(!frame&&active&&state!=='paused')frame=requestAnimationFrame(tick);}
  function stop({closeSettings=true}={}){
    if(destroyed)return;
    ++serial;active=false;completed=false;cancelFrame();audio.pause();level=0;releaseDuck(0);root.hidden=true;state='stopped';publish();
    if(closeSettings&&dialog.open)dialog.close();
  }
  function reset(){
    if(destroyed)return;stop();mode='none';previewTime=0;
    try{audio.currentTime=0;}catch{}
    state='idle';publish();
  }
  function playRecorded(restart){
    if(destroyed)return Promise.resolve(false);
    root.hidden=false;
    if(!source||!ready()){
      ++serial;active=false;completed=false;cancelFrame();audio.pause();releaseDuck(0);
      mode='none';previewTime=0;level=0;setState(source?'uncalibrated':'waiting');return Promise.resolve(false);
    }
    ++serial;const request=serial;cancelFrame();active=false;audio.pause();releaseDuck(0);
    mode='recorded';completed=false;active=true;
    if(restart)audio.currentTime=0;
    syncVoiceLevel();unlockVoice();setDuck();setState('loading');
    let pending;try{pending=audio.play();}catch(error){pending=Promise.reject(error);}
    return Promise.resolve(pending).then(()=>{
      if(destroyed||request!==serial||!active)return false;
      if(audio.paused){releaseDuck(200);setState('paused');emitFrame();return false;}
      setState('playing');emitFrame();requestFrame();return true;
    }).catch(()=>{if(destroyed||request!==serial)return false;active=false;releaseDuck(200);setState('error');return false;});
  }
  function start(){return playRecorded(true);}
  function startPreview(){
    if(destroyed)return false;
    ++serial;active=false;audio.pause();cancelFrame();releaseDuck(0);
    mode='preview';state='previewing';active=true;completed=false;previewTime=introPreviewMarkers.recordStart;previewLast=performance.now();level=0;root.hidden=false;
    publish();emitFrame();requestFrame();return true;
  }
  function pause(){
    if(destroyed||!active||state==='paused')return;
    ++serial;
    if(mode==='preview'&&previewLast)previewTime=Math.min(introPreviewMarkers.recordEnd,previewTime+(performance.now()-previewLast)/1000);
    state='paused';cancelFrame();audio.pause();level=0;releaseDuck(200);publish();emitFrame();
  }
  function resume(){
    if(destroyed||state!=='paused')return Promise.resolve(false);
    if(mode==='recorded')return playRecorded(false);
    state='previewing';active=true;previewLast=performance.now();publish();emitFrame();requestFrame();return Promise.resolve(true);
  }
  function replay(){return mode==='preview'?startPreview():start();}
  function editorValues(){for(const [key] of introMarkerFields)edit(`[name="${key}"]`).value=markers[key]??'';}
  function sourceStatus(){
    edit('.recorded-intro-file-state').textContent=source?`${fileName||'已配置录音'}${Number.isFinite(audio.duration)?` · ${audio.duration.toFixed(2)} 秒`:''}`:'尚未加入录音';
    edit('.recorded-intro-remove').disabled=!source;
  }
  function replaceSource(next,file=null){
    stop({closeSettings:false});if(objectURL){URL.revokeObjectURL(objectURL);objectURL='';}
    source=next;fileName=file?.name||'';audio.removeAttribute('src');
    markers={recordStart:0,flightStart:null,changshaArrival:null,trainStart:null,guangzhouArrival:null,recordEnd:null};calibrated=false;mode='none';previewTime=0;
    if(file){objectURL=URL.createObjectURL(file);source=objectURL;}
    if(source)audio.src=source;audio.load();editorValues();sourceStatus();
    edit('.recorded-intro-marker-message').textContent=source?'录音已加入，请校准时间标记。':'时间标记尚未校准。';
    root.hidden=false;setState(source?'uncalibrated':'waiting');
  }
  listen(audio,'loadedmetadata',()=>{sourceStatus();if(!active&&source){state=ready()?'ready':'uncalibrated';publish();}});
  listen(audio,'timeupdate',()=>{if(active&&mode==='recorded'&&!frame)emitFrame();});
  listen(audio,'ended',()=>{if(mode==='recorded')finish('audio-ended');});
  listen(audio,'waiting',()=>{if(active&&mode==='recorded'&&!audio.paused)setState('buffering');});
  listen(audio,'playing',()=>{if(active&&mode==='recorded'&&!audio.paused){setState('playing');requestFrame();}});
  listen(audio,'pause',()=>{if(active&&mode==='recorded'&&audio.paused&&!audio.ended&&state!=='paused'){state='paused';cancelFrame();releaseDuck(200);publish();emitFrame();}});
  listen(audio,'error',()=>{if(!source||destroyed)return;active=false;cancelFrame();releaseDuck(200);setState('error');});
  listen(playButton,'click',()=>{if(state==='playing'||state==='previewing'||state==='buffering')pause();else if(state==='paused')void resume();else void replay();});
  listen(replayButton,'click',()=>void replay());listen(previewButton,'click',startPreview);
  listen($('.recorded-intro-captions'),'click',()=>{captionsEnabled=!captionsEnabled;$('.recorded-intro-captions').setAttribute('aria-pressed',String(captionsEnabled));$('.recorded-intro-captions').textContent=captionsEnabled?'字幕 开':'字幕 关';render();});
  listen($('.recorded-intro-settings'),'click',()=>{if(!dialog.open)dialog.showModal();edit('[data-intro-close]').focus({preventScroll:true});});
  listen(edit('[data-intro-close]'),'click',()=>dialog.close());
  listen(dialog,'close',()=>{if(!root.hidden&&!destroyed)$('.recorded-intro-settings').focus({preventScroll:true});});
  listen(edit('.recorded-intro-file'),'change',event=>{const file=event.target.files?.[0];if(file)replaceSource('',file);});
  listen(edit('.recorded-intro-remove'),'click',()=>{replaceSource('');edit('.recorded-intro-file').value='';});
  listen(edit('.recorded-intro-marker-form'),'input',()=>{edit('.recorded-intro-marker-message').textContent='修改后请应用时间标记。';});
  listen(edit('.recorded-intro-marker-form'),'submit',event=>{
    event.preventDefault();const draft={};for(const [key] of introMarkerFields)draft[key]=edit(`[name="${key}"]`).value;
    const result=validateIntroMarkers(draft,audio.duration),message=edit('.recorded-intro-marker-message');
    if(!source){message.textContent='请先加入本机录音。';return;}
    if(!result.valid){message.textContent=result.error;return;}
    stop();markers=Object.fromEntries(introMarkerFields.map(([key])=>[key,draft[key]===''?null:Number(draft[key])]));calibrated=true;mode='none';root.hidden=false;setState('ready');message.textContent='时间标记已应用。';dialog.close();
  });
  listen(doc,'input',event=>{if(event.target.matches?.('.music-player-volume input'))syncVoiceLevel();});
  const muteObserver=new MutationObserver(syncVoiceLevel);muteObserver.observe(doc.body,{subtree:true,attributes:true,attributeFilter:['aria-pressed']});
  listen(doc,'visibilitychange',()=>{if(doc.hidden&&active&&state!=='paused')pause();});
  syncVoiceLevel();editorValues();sourceStatus();if(source){audio.src=source;audio.load();}render();
  return {start,startPreview,pause,resume,replay,stop,reset,getState,
    destroy(){if(destroyed)return;stop();destroyed=true;controller.abort();muteObserver.disconnect();if(dialog.open)dialog.close();dialog.remove();sourceNode?.disconnect();analyser?.disconnect();if(context&&context.state!=='closed')void context.close().catch(()=>{});audio.removeAttribute('src');audio.load();audio.remove();if(objectURL)URL.revokeObjectURL(objectURL);root.remove();},
  };
}
