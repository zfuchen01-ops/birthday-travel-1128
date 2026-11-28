/** Original, locally synthesized telephone and bird cues; no media download. */
export function mountCallAudio({button, isIncoming, settingsRoot, getLevel = () => .65,onDuckLevel=()=>{}}) {
  const events = new AbortController(), nodes = new Set();
  let context = null, output = null, cycleTimer = 0, finishTimer = 0;
  let mode = 'incoming', enabled = true, ringing = false, unlocked = false, destroyed = false, available = true, serial = 0;
  let ringEpoch=0,visualEpoch=performance.now()/1000,visualFrame=0,lastRingClock=-1,lastRingTick=0;
  const ringAudio=new Audio(new URL('./music/audio/incoming-ring.wav',import.meta.url).href);
  ringAudio.preload='auto';ringAudio.loop=true;ringAudio.setAttribute('playsinline','');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  let endingActive = false, endingPaused = false, endingElapsed = -1, resumeRequest = null;
  let endingFlight=-1,lastChirpEnd=0,lastChirpFinished=0,scheduledBirds=0,ducking=false,duckTimer=0;
  let duckState='normal',duckReleaseAt=0,duckRestoredAt=0;
  const BIRD_CALL_END = 5000, DUCK_RECOVERY = 700;
  const birdCalls = [
    [80,-.8,2660,[0,.17,.41]], [430,.65,3250,[0,.12]],
    [870,-.3,2150,[0,.21]], [1320,.35,2940,[0,.16,.35]],
    [1815,-.1,2440,[0,.14]], [2300,.45,3120,[0,.18]],
    [2740,.65,2600,[0]], [3050,.78,3320,[0,.16]],
    [3950,.7,2940,[0,.14]], [4460,-.3,3100,[0]],
  ];
  const calledBirds = new Set();
  const level = () => Math.max(0, Math.min(1, Number(getLevel()) || 0));
  function audioMetrics(){
    button.dataset.endingDuck=duckState;button.dataset.lastChirpEnd=lastChirpEnd.toFixed(4);
    button.dataset.lastChirpFinished=lastChirpFinished.toFixed(4);button.dataset.duckReleaseAt=duckReleaseAt.toFixed(4);
    button.dataset.duckRestoredAt=duckRestoredAt.toFixed(4);button.dataset.endingAudioClock=(context?.currentTime||0).toFixed(4);
    button.dataset.scheduledBirds=String(scheduledBirds);button.dataset.activeBirdNodes=String([...nodes].filter(v=>v.kind==='bird').length);
  }
  function restoreDuck(){
    const owned=ducking||duckState!=='normal';
    clearTimeout(duckTimer);duckTimer=0;ducking=false;duckState='normal';
    if(owned)onDuckLevel(1,180);audioMetrics();
  }
  function maybeReleaseDuck(){
    if(!ducking||!endingActive||endingPaused||calledBirds.size<birdCalls.length||[...nodes].some(v=>v.kind==='bird'))return;
    if(!context||context.currentTime<lastChirpEnd-.005)return;
    ducking=false;duckState='recovering';duckReleaseAt=context.currentTime;
    const token=serial;onDuckLevel(1,DUCK_RECOVERY);audioMetrics();
    // This timer records completion only; stale timers never write music gain.
    duckTimer=setTimeout(()=>{if(destroyed||token!==serial)return;duckTimer=0;duckState='normal';duckRestoredAt=context.currentTime;audioMetrics();},DUCK_RECOVERY);
  }
  function render() {
    if (destroyed) return;
    const muted = level() === 0;
    button.dataset.sound = muted ? 'muted' : ringing ? 'ringing' : enabled ? 'waiting' : 'off';
    audioMetrics();
  }
  function drawIncoming(){
    visualFrame=0;if(destroyed||mode!=='incoming'||document.hidden)return;
    const wall=performance.now()/1000;
    if(context&&context.currentTime!==lastRingClock){lastRingClock=context.currentTime;lastRingTick=wall;}
    const audibleClock=ringing&&!ringAudio.paused;
    const clock=audibleClock?ringAudio.currentTime:wall-visualEpoch;
    const t=((clock%3.3)+3.3)%3.3;
    const beat=t<.34?Math.sin(Math.PI*t/.34):t>=.55&&t<.89?Math.sin(Math.PI*(t-.55)/.34):0;
    button.style.setProperty('--call-wobble',`${reduced?0:Math.sin(t*70)*7*beat}deg`);
    button.style.setProperty('--pulse-one',String(reduced?0:Math.min(1,t/1.3)));
    button.style.setProperty('--pulse-two',String(reduced?0:t<.55?1:Math.min(1,(t-.55)/1.3)));
    button.dataset.ringClock=audibleClock?'audio':'visual';button.dataset.ringPhase=t.toFixed(4);
    if(!reduced)visualFrame=requestAnimationFrame(drawIncoming);
  }
  function startVisual(){cancelAnimationFrame(visualFrame);visualEpoch=performance.now()/1000;drawIncoming();}
  function setLevel() {
    ringAudio.volume=level();
    if (output && context) output.gain.setTargetAtTime(level(), context.currentTime, .025);
    render();
  }
  function clearPlayback() {
    ringAudio.pause();ringAudio.currentTime=0;
    ++serial; clearTimeout(cycleTimer); clearTimeout(finishTimer);
    cycleTimer = finishTimer = 0; ringing = false;
    cancelAnimationFrame(visualFrame);visualFrame=0;
    for (const voice of nodes) {
      try {
        voice.gain.gain.cancelScheduledValues(context.currentTime);
        voice.gain.gain.setTargetAtTime(0, context.currentTime, .004);
        voice.osc.stop(context.currentTime + .025);
      } catch { /* An already-ended voice is harmless. */ }
    }
    nodes.clear();
    restoreDuck();
  }
  function getContext() {
    if (context) return context;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) { available = false; return null; }
    try {
      context = new Audio({latencyHint:'interactive'});
      output = context.createGain(); output.gain.value = level(); output.connect(context.destination);
      context.addEventListener('statechange', () => {
        if (destroyed) return;
        if (context.state !== 'running') { clearPlayback(); render();if(mode==='incoming')startVisual(); }
        else if (mode === 'incoming' && enabled && isIncoming() && !document.hidden && !ringing) beginRing();
      }, {signal:events.signal});
      return context;
    } catch { available = false; return null; }
  }
  function tone(frequencies, when, duration, amplitude) {
    frequencies.forEach(frequency => {
      const osc = context.createOscillator(), gain = context.createGain();
      osc.type = 'sine'; osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(amplitude / frequencies.length, when + .012);
      gain.gain.setValueAtTime(amplitude / frequencies.length, when + duration - .035);
      gain.gain.exponentialRampToValueAtTime(.0001, when + duration);
      osc.connect(gain).connect(output);
      const voice = {osc,gain}; nodes.add(voice);
      osc.addEventListener('ended', () => {nodes.delete(voice);osc.disconnect();gain.disconnect();}, {once:true});
      osc.start(when); osc.stop(when + duration + .015);
    });
  }
  function beginRing() {
    if (destroyed || ringing || !enabled || mode !== 'incoming' || !isIncoming() || document.hidden || context?.state !== 'running') return;
    unlocked = true; ringing = true; render();
    const cycle = () => {
      if (destroyed || !ringing || !isIncoming() || document.hidden) return;
      const start = context.currentTime + .015;
      ringEpoch=start;
      tone([440,480], start, .34, .18);
      tone([440,480], start + .55, .34, .18);
      cycleTimer = setTimeout(cycle, 3300);
    };
    cycle();
    startVisual();
  }
  function incoming(fromGesture = false) {
    clearPlayback(); mode = 'incoming';render();startVisual();
    if(!enabled||document.hidden||destroyed)return;
    ringAudio.volume=level();const token=serial;
    void ringAudio.play().then(()=>{if(destroyed||token!==serial){ringAudio.pause();return;}ringing=true;unlocked=true;render();startVisual();}).catch(()=>{ringing=false;render();});
  }
  function answer() {
    clearPlayback(); mode = 'connected'; render();
    const ctx = getContext(), token = serial;
    if (!ctx) return;
    const chime = () => {
      if (destroyed || token !== serial || document.hidden || ctx.state !== 'running') return;
      unlocked = true;
      const start = ctx.currentTime + .008;
      tone([784], start, .09, .17);
      tone([1046.5], start + .105, .14, .15);
      finishTimer = setTimeout(() => {if (token === serial) {clearPlayback();mode = 'idle';render();}}, 330);
    };
    if (ctx.state === 'running') chime();
    else void ctx.resume().then(chime).catch(() => {});
  }
  function chirp(when, duration, frequency, bend, pan, amplitude, seed) {
    const buffer = context.createBuffer(1, Math.ceil(duration * context.sampleRate), context.sampleRate);
    const samples = buffer.getChannelData(0);
    let phase = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / (samples.length - 1), seconds = i / context.sampleRate;
      const hz = frequency + bend * Math.sin(Math.PI * t) - 240 * t + 36 * Math.sin(seconds * 142 + seed);
      phase += 2 * Math.PI * hz / context.sampleRate;
      const envelope = Math.pow(Math.sin(Math.PI * t), 1.7);
      samples[i] = envelope * (Math.sin(phase) + .11 * Math.sin(phase * 2 + .4));
    }
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = buffer; gain.gain.value = amplitude;
    const panner = context.createStereoPanner?.();
    source.connect(gain);
    if (panner) {panner.pan.value = pan;gain.connect(panner).connect(output);}
    else gain.connect(output);
    const token=serial,scheduledEnd=when+buffer.duration;
    const voice = {osc:source,gain,kind:'bird',scheduledEnd}; nodes.add(voice);
    if(!ducking){clearTimeout(duckTimer);duckTimer=0;ducking=true;duckState='ducked';onDuckLevel(.4,200);}
    lastChirpEnd=Math.max(lastChirpEnd,scheduledEnd);scheduledBirds++;
    source.addEventListener('ended', () => {
      nodes.delete(voice);source.disconnect();gain.disconnect();panner?.disconnect();
      if(token!==serial||destroyed)return;
      lastChirpFinished=context.currentTime;audioMetrics();maybeReleaseDuck();
    }, {once:true});
    source.start(when); source.stop(scheduledEnd);
    audioMetrics();
    button.dispatchEvent(new CustomEvent('ending-audio-cue',{detail:{flightTime:endingFlight,scheduledStart:when,scheduledEnd,duration,seed,serial:token}}));
  }
  function endingFrame({elapsed, paused,playback=elapsed,flightTime,flightDuration=6400}) {
    if (destroyed || !Number.isFinite(elapsed)) return;
    const timeline=Number.isFinite(playback)?playback:elapsed;
    const flight=Number.isFinite(flightTime)?flightTime:(elapsed-11600)/7900*flightDuration;
    if (!endingActive || timeline < endingElapsed - 40) {
      clearPlayback();calledBirds.clear();endingActive = true;endingPaused = false;mode = 'ending';render();
      lastChirpEnd=lastChirpFinished=duckReleaseAt=duckRestoredAt=0;scheduledBirds=0;
    }
    if (paused && !endingPaused) clearPlayback();
    endingElapsed = timeline;endingFlight=flight;endingPaused = paused;audioMetrics();
    if (paused || document.hidden || flight < 0) return;
    if(flight>flightDuration){birdCalls.forEach((_,i)=>calledBirds.add(i));maybeReleaseDuck();return;}
    const ctx = getContext();
    if (!ctx) return;
    if (ctx.state !== 'running') {
      if (unlocked && !resumeRequest) resumeRequest = ctx.resume().catch(() => {}).finally(() => {resumeRequest = null;});
      return;
    }
    birdCalls.forEach(([at,pan,pitch,syllables], index) => {
      if (calledBirds.has(index) || flight < at) return;
      calledBirds.add(index);
      // A seek or delayed frame must not dump past calls into a single chord.
      if (flight - at > 450) return;
      const distance = at>=5350?.22:Math.max(0, Math.min(1, (at - 1760) / 2310));
      const loudness = .13 * (1 - .84 * distance);
      syllables.forEach((offset, i) => {
        const duration = .105 + ((index + i) % 3) * .035;
        // Late frames may omit a syllable, but never squeeze its natural voice
        // or push a scheduled bird beyond the first 4.5 seconds of flight.
        if (flight + 12 + (offset + duration) * 1000 > BIRD_CALL_END) return;
        chirp(ctx.currentTime + .012 + offset, duration,
          pitch + [0,280,-180][i % 3], 420 + ((index * 97 + i * 131) % 430), pan,
          loudness * (1 - i * .12), index * 3 + i);
      });
    });
    maybeReleaseDuck();audioMetrics();
  }
  function stopEnding() {
    clearPlayback();endingActive = false;endingPaused = false;endingElapsed = endingFlight = -1;calledBirds.clear();mode = 'idle';render();
  }
  document.addEventListener('pointerdown',event=>{
    if(mode==='incoming'&&isIncoming()&&!button.contains(event.target))incoming(true);
  },{signal:events.signal});
  settingsRoot?.querySelector('.music-player-mute')?.addEventListener('click', setLevel, {signal:events.signal});
  settingsRoot?.querySelector('.music-player-volume input')?.addEventListener('input', setLevel, {signal:events.signal});
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {clearPlayback();render();}
    else if (isIncoming()) incoming(false);
  }, {signal:events.signal});
  window.addEventListener('pagehide', () => {clearPlayback();render();}, {signal:events.signal});
  window.addEventListener('pageshow', () => {if (isIncoming()) incoming(false);}, {signal:events.signal});
  // Native pre-rendered ring avoids synchronous device/AudioContext setup on first paint.
  incoming(false);
  return {
    answer,
    endingFrame,
    stopEnding,
    replay() {incoming(true);},
    stop() {clearPlayback();mode = 'idle';render();},
    destroy() {
      if (destroyed) return;
      clearPlayback();destroyed = true;events.abort();
      if (context && context.state !== 'closed') void context.close().catch(() => {});
    },
  };
}
