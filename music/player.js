import {tracks} from './tracks.js';
import {createBirthdayIntro} from './birthday-intro.js';

/**
 * Music player README
 * -------------------
 * Include ./music/player.css once, then:
 *   const music = mountMusicPlayer(document.querySelector('#music-controls'));
 *   answerButton.addEventListener('click', () => {
 *     void music.unlockFromGesture(); // call directly in the tap handler
 *     void music.playChapter('joy');  // do not wait for a visual transition
 *   });
 *   void music.prepareBirthday();      // no playback: wait for the whistle
 *   void music.triggerBirthday();      // one genuine intro segment; final cue continues
 *   void music.restartChapter();        // explicit replay only: current chapter from 00:00
 *   music.hasSource('birthday');       // includes session-local file selections
 *   music.setClarity(.4);             // optional low-pass, 0 muffled .. 1 clear
 *   music.setSceneGain(.35, {durationMs:150}); // scene mix only; user intent stays intact
 *   music.setChapterCompleted('joy', true);
 *   music.destroy();
 *
 * Configure authorized local paths / URLs in tracks.js, or use the author's
 * collapsed “加入本地音频” panel. File choices are session-only ObjectURLs;
 * no upload, persistence, or requests occur for an empty source. Song identities
 * appear only in author settings, never in ordinary controls or error messages.
 * Ordinary playChapter returns true only after audio.play() succeeds. Birthday
 * routes to prepareBirthday instead: preparation is not permission to play;
 * missing sources, user-paused playback and failures return false. A pause is
 * respected across chapters. Playback loops until paused / switched / destroyed.
 * AudioContext is unlocked from a gesture and kept alive across chapter changes.
 * The clarity filter works for same-origin / blob audio and CORS-enabled remote
 * sources; other remote audio uses native playback. No audio depends on motion.
 */
export function mountMusicPlayer(container) {
  if (!container?.append) throw new TypeError('Music player needs a container.');
  const root = document.createElement('div');
  root.className = 'music-player';
  root.dataset.state = 'idle';
  root.innerHTML = `
    <button type="button" class="music-player-toggle" aria-label="声音设置" aria-haspopup="dialog" aria-expanded="false"><i class="music-player-lamp" aria-hidden="true"></i><span>声音</span></button>
    <dialog class="music-player-panel" aria-label="声音设置">
      <div class="music-player-top"><h2>声音</h2><button type="button" class="music-player-close" aria-label="关闭声音设置">×</button></div>
      <p class="music-player-chapter">夜路里的声音</p>
      <p class="music-player-status" role="status" aria-live="polite">等待接听</p>
      <div class="music-player-actions"><button type="button" class="music-player-action music-player-play" disabled>播放</button><button type="button" class="music-player-action music-player-mute" aria-pressed="false">静音</button><button type="button" class="music-player-action music-player-restart" disabled>从头重听</button></div>
      <label class="music-player-volume"><span>音量</span><input type="range" min="0" max="100" value="65" aria-label="音量"><output>65</output></label>
      <div class="music-player-error" hidden><p role="alert"></p><button type="button" aria-label="关闭播放错误提示">×</button></div>
      <details class="music-player-settings"><summary>加入本地音频 · 作者设置</summary><p class="music-player-settings-note">这里只用于准备音频，会显示歌名。文件仅在当前页面使用，不会上传；刷新后需要重新选择。</p><div class="music-player-slots"></div></details>
    </dialog>`;
  container.append(root);
  const $ = selector => root.querySelector(selector);
  const dialog = $('.music-player-panel'), toggle = $('.music-player-toggle');
  const status = $('.music-player-status'), playButton = $('.music-player-play'), restartButton = $('.music-player-restart');
  const muteButton = $('.music-player-mute'), volumeInput = $('.music-player-volume input');
  const errorBox = $('.music-player-error');
  const cleanups = [], decks = new Map();
  let currentId = null, context = null, destroyed = false, gestureSeen = false, sceneGain = 1;
  let userPaused = false, muted = false, volume = .65, clarity = 1;
  let serial = 0, frame = 0, message = '', state = 'idle';
  let sceneFrame=0,sceneTransition=null;
  const FADE_MS = 500;
  let intro=null;
  let yellowOwned=false,yellowStatus='idle',handoffGeneration=0,handoffPromise=null,lyricOwner=null,handoffTimer=0;
  function snapshot(id=currentId){
    if(id==='everyday'&&yellowOwned)id='yellow';
    const d=decks.get(id),a=d?.audio,lyricDeck=decks.get(id===currentId?(lyricOwner||id):id);
    return{id,lyricId:id===currentId?(lyricOwner||id):id,currentTime:a?.currentTime||0,duration:Number.isFinite(a?.duration)?a.duration:0,
      source:d?.boundSource||d?.config.src||'',lyricSource:lyricDeck?.boundSource||lyricDeck?.config.src||'',error:Boolean(a?.error||(id===currentId&&state==='error')),ended:Boolean(a?.ended),lyricTime:decks.get(id===currentId?(lyricOwner||id):id)?.audio?.currentTime||0,playing:Boolean(a&&!a.paused&&!a.ended&&a.readyState>=3&&!a.seeking&&!userPaused),paused:Boolean(userPaused||!a||a.paused),userPaused,
      muted,volume,level:muted?0:volume,waiting:Boolean(a&&!a.paused&&a.readyState<3),yellowOwned,yellowStatus};
  }
  function readWave(id=currentId){
    const d=decks.get(id),s=snapshot(id);let amplitude=0;
    if(s.playing&&!s.muted&&s.volume>0&&d?.analyser){
      d.wave ||= new Float32Array(d.analyser.fftSize);d.analyser.getFloatTimeDomainData(d.wave);
      let energy=0,peak=0;for(const value of d.wave){energy+=value*value;if(Math.abs(value)>Math.abs(peak))peak=value;}
      amplitude=Math.sign(peak)*Math.min(1,Math.sqrt(energy/d.wave.length)*7);
    }
    return{...s,amplitude};
  }
  function cancelPendingHandoff(){
    handoffGeneration++;clearTimeout(handoffTimer);handoffPromise=null;lyricOwner=null;
    if(yellowOwned){yellowStatus='complete';root.dataset.handoff='complete';}
    if(!yellowOwned&&yellowStatus!=='idle'&&yellowStatus!=='error'){const d=decks.get('yellow');d?.audio?.pause();yellowStatus='ready';}
  }
  async function prepareYellow(){
    const d=decks.get('yellow');if(!d||destroyed)return false;
    try{bindAudio(d);await prepareSeekableBirthday(d);if(!yellowOwned&&d.audio.currentTime<.01)d.audio.currentTime=d.config.entry||0;return true;}catch{return false;}
  }
  function handoffToYellow(){
    if(yellowOwned)return Promise.resolve(true);if(handoffPromise)return handoffPromise;
    if(currentId!=='everyday'||userPaused||destroyed)return Promise.resolve(false);
    const token=++handoffGeneration;yellowStatus='preparing';root.dataset.handoff=yellowStatus;
    handoffPromise=(async()=>{
      const ok=await prepareYellow();if(token!==handoffGeneration||destroyed||currentId!=='everyday'||userPaused)return false;
      if(!ok){yellowStatus='error';root.dataset.handoff=yellowStatus;return false;}
      const next=decks.get('yellow'),previous=decks.get('everyday');next.factor=0;applyLevel(next);
      try{await next.audio.play();}catch{yellowStatus='error';root.dataset.handoff=yellowStatus;return false;}
      if(token!==handoffGeneration||destroyed||currentId!=='everyday'||userPaused){next.audio.pause();return false;}
      yellowOwned=true;yellowStatus='fading';currentId='yellow';lyricOwner='everyday';next.confirmed=true;state='playing';
      root.dataset.handoffCount=String(Number(root.dataset.handoffCount||0)+1);root.dataset.handoff='fading';
      fadeTo(next,1);fadeTo(previous,0,true);render();
      handoffTimer=setTimeout(()=>{if(token!==handoffGeneration||destroyed)return;lyricOwner=null;yellowStatus='complete';root.dataset.handoff='complete';render();},FADE_MS/2);
      return true;
    })().finally(()=>{if(token===handoffGeneration)handoffPromise=null;});return handoffPromise;
  }
  function introOwned(){return currentId==='birthday'&&intro?.ownsPlayback();}
  function readLevel(id=currentId){
    const deck=decks.get(id),values=Array(7).fill(0);
    const playing=Boolean(deck&&id===currentId&&audiblePlaying(deck)&&deck.audio.readyState>=3&&!deck.audio.seeking&&!muted&&volume>0&&!userPaused&&context?.state==='running');
    if(playing&&deck.analyser){
      deck.analyser.getByteFrequencyData(deck.spectrum);
      const bounds=[1,3,6,11,19,33,57,104];
      for(let k=0;k<7;k++){let sum=0;for(let j=bounds[k];j<bounds[k+1];j++)sum+=Math.pow(deck.spectrum[j]/255,2);values[k]=Math.sqrt(sum/(bounds[k+1]-bounds[k]));}
    }
    return{playing,values,volume:muted?0:volume,currentTime:deck?.audio?.currentTime||0};
  }

  function listen(target, type, callback) {
    target.addEventListener(type, callback);
    cleanups.push(() => target.removeEventListener(type, callback));
  }
  function sourceFor(deck) { return deck.objectUrl || deck.config.src.trim(); }
  function hasSource(deck) { return Boolean(deck && sourceFor(deck)); }
  function audiblePlaying(deck) { return Boolean(deck?.confirmed && deck.audio && !deck.audio.paused && !deck.audio.ended); }
  function render() {
    if (destroyed) return;
    const deck = decks.get(currentId), playing = introOwned()?intro.isPlaying():audiblePlaying(deck);
    root.dataset.state = state;root.dataset.currentTrack=currentId||'';root.dataset.lyricTrack=lyricOwner||currentId||'';root.dataset.userPaused=String(userPaused);
    $('.music-player-chapter').textContent = deck ? `${deck.config.label}${deck.completed ? ' · 已找回' : ''}` : '夜路里的声音';
    const labels = {idle:'等待接听',missing:'尚未加入音频',ready:'轻触播放，开启声音',loading:'正在载入声音…',playing:muted || volume === 0 ? '正在播放 · 已静音' : '正在播放',paused:'已暂停',error:'声音暂时无法播放'};
    status.textContent = introOwned()&&!intro.snapshot().done&&!playing ? (intro.snapshot().mode==='error'?intro.snapshot().error:userPaused?'已暂停':'点哨子，接着听前奏') : labels[state] || labels.idle;
    playButton.textContent = playing || (state === 'loading' && !userPaused) ? '暂停' : state === 'error' ? '重试播放' : '播放';
    playButton.disabled = !hasSource(deck);
    restartButton.disabled = !hasSource(deck);
    playButton.setAttribute('aria-label', playButton.textContent);
    muteButton.textContent = muted ? '取消静音' : '静音';
    muteButton.setAttribute('aria-pressed', String(muted));
    errorBox.hidden = !message;
    errorBox.querySelector('p').textContent = message;
    for (const item of decks.values()) {
      item.slotState.textContent = item.fileName ? `已选择：${item.fileName}` : item.config.src.trim() ? '已配置音频路径' : '尚未加入音频';
      item.remove.disabled = !item.objectUrl;
    }
  }
  function applyLevel(deck) {
    if (!deck.audio) return;
    deck.audio.muted = muted;
    const level = Math.max(0, Math.min(1, deck.factor * (muted?0:volume) * sceneGain));
    if (deck.gain) {
      deck.audio.volume = 1;
      deck.gain.gain.setValueAtTime(level, context.currentTime);
    } else deck.audio.volume = level;
  }
  function applySceneGain(value){
    sceneGain=value;root.dataset.sceneGain=String(value);decks.forEach(applyLevel);
  }
  function tickSceneGain(now){
    sceneFrame=0;
    if(destroyed||!sceneTransition)return;
    const fade=sceneTransition,t=Math.min(1,Math.max(0,(now-fade.start)/fade.duration));
    applySceneGain(fade.from+(fade.to-fade.from)*t*t*(3-2*t));
    if(t<1)sceneFrame=requestAnimationFrame(tickSceneGain);
    else{sceneTransition=null;root.dataset.sceneGainState='steady';}
  }
  function setSceneGain(value=1,{durationMs=0}={}){
    if(destroyed||!Number.isFinite(value))return;
    const target=Math.max(0,Math.min(1,value));
    cancelAnimationFrame(sceneFrame);sceneFrame=0;sceneTransition=null;
    root.dataset.sceneGainTarget=String(target);
    if(Number.isFinite(durationMs)&&durationMs>0&&Math.abs(target-sceneGain)>.00001){
      sceneTransition={from:sceneGain,to:target,start:performance.now(),duration:durationMs};
      root.dataset.sceneGainState='ramping';sceneFrame=requestAnimationFrame(tickSceneGain);
    }else{applySceneGain(target);root.dataset.sceneGainState='steady';}
  }
  function tick(now) {
    frame = 0;
    if (destroyed) return;
    let moving = false;
    for (const deck of decks.values()) {
      const fade = deck.fade;
      if (!fade) continue;
      const t = Math.min(1, (now - fade.start) / FADE_MS);
      deck.factor = fade.from + (fade.to - fade.from) * (t * t * (3 - 2 * t));
      applyLevel(deck);
      if (t < 1) moving = true;
      else {
        deck.fade = null;
        if (fade.pauseAfter && deck.audio) { deck.confirmed = false; deck.audio.pause(); }
      }
    }
    if (moving) frame = requestAnimationFrame(tick);
  }
  function fadeTo(deck, to, pauseAfter = false) {
    if (!deck.audio) return;
    deck.fade = {from:deck.factor, to, start:performance.now(), pauseAfter};
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function fadeOthers(id) {
    for (const deck of decks.values()) if (deck.id !== id) fadeTo(deck, 0, true);
  }
  function updateFilter(deck) {
    if (!deck.filter || !context) return;
    const frequency = 500 * Math.pow(40, clarity);
    deck.filter.frequency.setTargetAtTime(frequency, context.currentTime, .12);
  }
  function canUseGraph(deck) {
    const url = new URL(sourceFor(deck), document.baseURI);
    return url.protocol === 'blob:' || url.origin === location.origin || deck.config.crossOrigin === 'anonymous';
  }
  function attachGraph(deck) {
    if (!context || deck.sourceNode || !deck.audio || !canUseGraph(deck)) return;
    try {
      deck.sourceNode = context.createMediaElementSource(deck.audio);
      deck.filter = context.createBiquadFilter();
      deck.filter.type = 'lowpass';
      deck.filter.Q.value = .5;
      deck.gain = context.createGain();
      deck.analyser=context.createAnalyser();deck.analyser.fftSize=512;deck.analyser.smoothingTimeConstant=.45;
      deck.spectrum=new Uint8Array(deck.analyser.frequencyBinCount);
      deck.sourceNode.connect(deck.filter).connect(deck.gain).connect(deck.analyser).connect(context.destination);
      updateFilter(deck);
      applyLevel(deck);
    } catch {
      // If graph creation fails, leave an unbound element using native playback.
      if (deck.sourceNode) {
        deck.sourceNode.disconnect();
        deck.sourceNode.connect(context.destination);
        deck.filter?.disconnect(); deck.gain?.disconnect();
        deck.filter = null; deck.gain = null;
      }
    }
  }
  function releaseAudio(deck) {
    deck.fade = null;
    deck.loadController?.abort();deck.loadController=null;deck.readyPromise=null;
    if(deck.mediaUrl){URL.revokeObjectURL(deck.mediaUrl);deck.mediaUrl=null;}
    deck.confirmed = false;
    deck.audioCleanup?.(); deck.audioCleanup = null;
    if (deck.audio) {
      deck.audio.pause(); deck.audio.removeAttribute('src'); deck.audio.load(); deck.audio.remove();
    }
    deck.sourceNode?.disconnect(); deck.filter?.disconnect(); deck.gain?.disconnect();deck.analyser?.disconnect();deck.analyser=null;deck.spectrum=null;
    deck.audio = null; deck.sourceNode = null; deck.filter = null; deck.gain = null;
    deck.boundSource = ''; deck.factor = 0; deck.pending = null;
  }
  function bindAudio(deck) {
    const src = sourceFor(deck);
    if (!src) return;
    if (deck.audio && deck.boundSource === src) { attachGraph(deck); return; }
    releaseAudio(deck);
    const audio = document.createElement('audio');
    audio.preload = 'none'; audio.loop = true;
    audio.setAttribute('playsinline', ''); audio.setAttribute('aria-hidden', 'true');
    if (!deck.objectUrl && deck.config.crossOrigin === 'anonymous') audio.crossOrigin = 'anonymous';
    if(!['birthday','yellow'].includes(deck.id))audio.src = src;
    audio.dataset.source=src;audio.dataset.chapter=deck.id;
    deck.audio = audio; deck.boundSource = src;
    root.append(audio);
    const events = [];
    const on = (type, fn) => { audio.addEventListener(type, fn); events.push([type, fn]); };
    on('pause', () => {
      if (deck.audio !== audio || deck.id !== currentId || destroyed) return;
      deck.confirmed = false;
      if (state === 'playing' || state === 'loading') { state = userPaused ? 'paused' : 'ready'; render(); }
    });
    on('waiting', () => { if (deck.id === currentId && deck.confirmed && !userPaused) { state = 'loading'; render(); } });
    on('playing', () => { if (deck.id === currentId && deck.confirmed && !userPaused) { state = 'playing'; render(); } });
    on('error', () => {
      if (deck.audio !== audio || deck.id !== currentId || destroyed || userPaused) return;
      deck.confirmed = false; state = 'error';
      message = '音频没有载入。请检查文件或路径，再试一次。';
      fadeOthers(null); render();
    });
    deck.audioCleanup = () => events.forEach(([type, fn]) => audio.removeEventListener(type, fn));
    attachGraph(deck); applyLevel(deck);
  }
  function prepareSeekableBirthday(deck){
    if(deck.readyPromise)return deck.readyPromise;
    const audio=deck.audio,abort=new AbortController();deck.loadController=abort;
    // The development HTTP server has no Range support. A compressed Blob
    // retains the full original bytes while making exact source seeks possible.
    const promise=fetch(sourceFor(deck),{signal:abort.signal}).then(r=>{if(!r.ok)throw Error('原曲没有载入，请重试。');return r.blob();}).then(blob=>new Promise((resolve,reject)=>{
      if(destroyed||deck.audio!==audio||abort.signal.aborted){reject(new DOMException('Cancelled','AbortError'));return;}
      deck.mediaUrl=URL.createObjectURL(blob);
      const clear=()=>{audio.removeEventListener('loadedmetadata',ready);audio.removeEventListener('error',fail);abort.signal.removeEventListener('abort',cancel);};
      const ready=()=>{clear();resolve(true);};const fail=()=>{clear();reject(Error('原曲格式暂时无法播放。'));};const cancel=()=>{clear();reject(new DOMException('Cancelled','AbortError'));};
      audio.addEventListener('loadedmetadata',ready);audio.addEventListener('error',fail);abort.signal.addEventListener('abort',cancel,{once:true});
      audio.preload='auto';audio.src=deck.mediaUrl+'#'+sourceFor(deck).split('/').pop();audio.load();
    })).catch(error=>{if(deck.readyPromise===promise)deck.readyPromise=null;throw error;});
    deck.readyPromise=promise;return promise;
  }
  function startCurrent() {
    if (destroyed) return Promise.resolve(false);
    if(currentId==='birthday')return Promise.resolve(false);
    const deck = decks.get(currentId);
    if (!deck) return Promise.resolve(false);
    if (!hasSource(deck)) {
      ++serial; state = 'missing'; message = ''; fadeOthers(null); render();
      return Promise.resolve(false);
    }
    if (userPaused) { state = 'paused'; render(); return Promise.resolve(false); }
    if (!gestureSeen) { state = 'ready'; render(); return Promise.resolve(false); }
    if (deck.pending && deck.pendingSerial === serial) return deck.pending;
    if (audiblePlaying(deck)) {
      state = 'playing'; fadeOthers(deck.id); fadeTo(deck, 1); render();
      return Promise.resolve(true);
    }
    const request = ++serial;
    try { bindAudio(deck); }
    catch { state = 'error'; message = '音频路径无法使用，请重新选择文件或检查路径。'; fadeOthers(null); render(); return Promise.resolve(false); }
    const audio = deck.audio;
    state = 'loading'; message = ''; render();
    let started;
    try { started = audio.play(); }
    catch (error) { started = Promise.reject(error); }
    const pending = Promise.resolve(started).then(() => {
      if (destroyed || request !== serial || currentId !== deck.id || deck.audio !== audio || userPaused) {
        if (deck.audio === audio && currentId !== deck.id) fadeTo(deck, 0, true);
        return false;
      }
      if (audio.paused) { state = 'ready'; render(); return false; }
      deck.confirmed = true; state = 'playing'; message = '';
      fadeOthers(deck.id); fadeTo(deck, 1); render();
      return true;
    }).catch(error => {
      if (destroyed || request !== serial || currentId !== deck.id || deck.audio !== audio || userPaused) return false;
      deck.confirmed = false; state = 'error';
      message = error?.name === 'NotAllowedError' ? '声音还没有开启，轻触“重试播放”即可。' : '这份音频暂时无法播放，请检查文件格式或连接。';
      fadeOthers(null); render();
      return false;
    }).finally(() => { if (deck.pending === pending) deck.pending = null; });
    deck.pending = pending;
    deck.pendingSerial = request;
    return pending;
  }
  function unlockFromGesture({start=true}={}) {
    if (destroyed) return Promise.resolve(false);
    gestureSeen = true;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    let resumed = Promise.resolve(true);
    try {
      if (!context && AudioContextClass) context = new AudioContextClass();
      // resume is invoked synchronously inside the caller's gesture, before any await.
      if (context && context.state !== 'running') resumed = context.resume().then(() => context.state === 'running').catch(() => false);
      for (const deck of decks.values()) attachGraph(deck);
    } catch { resumed = Promise.resolve(false); }
    if (start && currentId && !userPaused && !introOwned()) void startCurrent();
    return resumed;
  }
  function playChapter(id) {
    if(id==='everyday'&&yellowOwned)id='yellow';
    if(id!==currentId)cancelPendingHandoff();
    if (destroyed || !decks.has(id)) return Promise.resolve(false);
    if(id==='birthday')return prepareBirthday();
    if(currentId==='birthday')intro?.suspend();
    if (currentId !== id) { ++serial; currentId = id; message = ''; }
    return startCurrent();
  }
  function restartChapter(id = currentId) {
    if(id==='everyday'&&yellowOwned)id='yellow';cancelPendingHandoff();
    if (destroyed || !decks.has(id)) return Promise.resolve(false);
    if(id==='birthday'){prepareBirthday();intro.restart();render();return Promise.resolve(true);}
    ++serial; currentId = id; userPaused = false; message = '';
    const deck = decks.get(id);
    // Seeking is reserved for this explicit action. Normal chapter updates,
    // volume/filter changes and pause/resume keep the existing source position.
    if (deck.audio) {
      try { deck.audio.currentTime = 0; }
      catch { releaseAudio(deck); }
    }
    return startCurrent();
  }
  function pause() {
    cancelPendingHandoff();
    ++serial; userPaused = true;intro?.pause();
    for (const deck of decks.values()) {
      deck.fade = null; deck.factor = 0; deck.confirmed = false;
      deck.audio?.pause(); applyLevel(deck);
    }
    state = hasSource(decks.get(currentId)) ? 'paused' : currentId ? 'missing' : 'idle';
    render();
  }
  function closePanel() {
    if (typeof dialog.close === 'function') dialog.close(); else dialog.removeAttribute('open');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.focus({preventScroll:true});
  }

  for (const [id, config] of Object.entries(tracks)) {
    const slot = document.createElement('div'); slot.className = 'music-player-slot';
    slot.innerHTML = '<strong class="music-player-slot-name"></strong><span class="music-player-slot-state"></span><div class="music-player-file-row"><input class="music-player-file" type="file" accept="audio/*"><button class="music-player-remove" type="button" disabled>移除</button></div>';
    slot.querySelector('strong').textContent = `${config.artist} · ${config.title}`;
    const input = slot.querySelector('input'), remove = slot.querySelector('button');
    input.setAttribute('aria-label', `为${config.artist}《${config.title}》加入本地音频`);
    remove.setAttribute('aria-label', `移除${config.label}的本地音频`);
    // Source credits stay in the author's collapsed settings, beside the track.
    if (config.credit || config.officialSources?.length) {
      const sourceNote = document.createElement('div');
      sourceNote.className = 'music-player-source';
      const addSourceLink = (label, url) => {
        const link = document.createElement('a');
        link.textContent = label; link.href = url;
        link.target = '_blank'; link.rel = 'noopener noreferrer';
        sourceNote.append(link);
      };
      if (config.credit) {
        const description = document.createElement('p');
        description.textContent = `内置音轨来源署名：${config.credit.creator}。${config.credit.changes}`;
        sourceNote.append(description);
        addSourceLink(config.credit.sourceLabel, config.credit.sourceUrl);
        addSourceLink(config.credit.license, config.credit.licenseUrl);
      }
      for (const source of config.officialSources || []) addSourceLink(source.label, source.url);
      slot.append(sourceNote);
    }
    $('.music-player-slots').append(slot);
    const deck = {id, config, slotState:slot.querySelector('.music-player-slot-state'), remove, input, audio:null, sourceNode:null, filter:null, gain:null, audioCleanup:null, objectUrl:'', fileName:'', boundSource:'', factor:0, fade:null, confirmed:false, pending:null, completed:false};
    decks.set(id, deck);
    listen(input, 'change', () => {
      const file = input.files?.[0];
      if (!file) return;
      if (file.type && !file.type.startsWith('audio/') && !/\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|webm|mp4)$/i.test(file.name)) {
        input.value = ''; message = '请选择可以播放的音频文件。'; render(); return;
      }
      if (id === currentId) ++serial;
      if(id==='birthday')intro?.sourceChanged();
      releaseAudio(deck);
      if (deck.objectUrl) URL.revokeObjectURL(deck.objectUrl);
      deck.objectUrl = URL.createObjectURL(file); deck.fileName = file.name;
      message = ''; void unlockFromGesture();
      if(id===currentId&&id==='birthday'){void prepareBirthday();}else if (id === currentId) void startCurrent(); else render();
    });
    listen(remove, 'click', () => {
      if (id === currentId) ++serial;
      if(id==='birthday')intro?.sourceChanged();
      releaseAudio(deck);
      if (deck.objectUrl) URL.revokeObjectURL(deck.objectUrl);
      deck.objectUrl = ''; deck.fileName = ''; input.value = ''; message = '';
      if(id===currentId&&id==='birthday'){void prepareBirthday();}else if (id === currentId) void startCurrent(); else render();
    });
  }
  function prepareBirthday(){
    if(destroyed)return Promise.resolve(false);
    cancelPendingHandoff();++serial;currentId='birthday';message='';
    const deck=decks.get('birthday');
    for(const other of decks.values())if(other!==deck){other.fade=null;other.factor=0;other.confirmed=false;other.audio?.pause();applyLevel(other);}
    bindAudio(deck);void prepareSeekableBirthday(deck).catch(()=>{});
    if(!intro)intro=createBirthdayIntro({
      unlock:()=>unlockFromGesture({start:false}),
      environment:()=>({context,audio:deck.audio,input:deck.filter,ready:()=>prepareSeekableBirthday(deck),paused:()=>userPaused,
        compatible:!deck.objectUrl&&deck.config.src.includes('birthday-original.m4a'),
        setFullLevel(){deck.fade=null;deck.factor=1;deck.confirmed=true;applyLevel(deck);}}),
      onChange(s){root.dataset.introMode=s.mode;root.dataset.introPosition=s.position.toFixed(6);root.dataset.introIndex=String(s.index);root.dataset.introQueued=String(s.queued);root.dataset.introDone=String(s.done);state=s.mode==='error'?'error':s.mode==='paused'?'paused':['playing','continuous'].includes(s.mode)?'playing':s.mode==='loading'?'loading':'ready';render();},
    });
    intro.enter();state=userPaused?'paused':'ready';render();return Promise.resolve(true);
  }
  listen(toggle, 'click', () => {
    if (dialog.open) { closePanel(); return; }
    if (typeof dialog.showModal === 'function') dialog.showModal(); else dialog.setAttribute('open', '');
    toggle.setAttribute('aria-expanded', 'true'); $('.music-player-close').focus({preventScroll:true});
  });
  listen($('.music-player-close'), 'click', closePanel);
  listen(dialog, 'close', () => toggle.setAttribute('aria-expanded', 'false'));
  listen(dialog, 'click', event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) closePanel();
  });
  listen(playButton, 'click', () => {
    if ((introOwned()?intro.isPlaying():audiblePlaying(decks.get(currentId))) || (state === 'loading' && !userPaused)) { pause(); return; }
    userPaused = false; void unlockFromGesture({start:false});
    if(currentId==='birthday'){if(!introOwned()){void prepareBirthday();if(!intro.snapshot().done)void intro.trigger();}else void intro.trigger();}
    else void startCurrent();
  });
  listen(restartButton, 'click', () => { void unlockFromGesture(); void restartChapter(); });
  listen(muteButton, 'click', () => { muted = !muted; decks.forEach(applyLevel); render(); });
  listen(volumeInput, 'input', () => {
    volume = Number(volumeInput.value) / 100;
    $('.music-player-volume output').textContent = volumeInput.value;
    decks.forEach(applyLevel); render();
  });
  listen(errorBox.querySelector('button'), 'click', () => { message = ''; render(); });
  render();
  root.dataset.sceneGain='1';root.dataset.sceneGainTarget='1';root.dataset.sceneGainState='steady';
  return {
    unlockFromGesture,
    prepareBirthday,
    triggerBirthday:()=>intro?.trigger(),
    skipBirthdayIntro:()=>intro?.continuous(),
    suspendBirthday:()=>intro?.suspend(),
    subscribeBirthday:fn=>intro?.subscribe(fn)||(()=>{}),
    birthdayState:()=>intro?.snapshot(),
    readLevel,readWave,snapshot,prepareYellow,handoffToYellow,cancelPendingHandoff,
    playChapter,
    restartChapter,
    hasSource: id => !destroyed && hasSource(decks.get(id)),
    setSceneGain,
    setClarity(value) {
      if (destroyed || !Number.isFinite(value)) return;
      clarity = Math.max(0, Math.min(1, value)); decks.forEach(updateFilter);
    },
    setChapterCompleted(id, completed) {
      const deck = decks.get(id);
      if (destroyed || !deck) return;
      deck.completed = Boolean(completed); render();
    },
    destroy() {
      if (destroyed) return;
      cancelPendingHandoff();intro?.destroy();destroyed = true; ++serial;
      cancelAnimationFrame(frame);
      cancelAnimationFrame(sceneFrame);sceneFrame=0;sceneTransition=null;
      if (dialog.open && typeof dialog.close === 'function') dialog.close();
      cleanups.splice(0).forEach(cleanup => cleanup());
      for (const deck of decks.values()) {
        releaseAudio(deck);
        if (deck.objectUrl) URL.revokeObjectURL(deck.objectUrl);
      }
      if (context && context.state !== 'closed') void context.close().catch(() => {});
      root.remove();
    },
  };
}
