import {mountPaperLyrics} from '../music/paper-lyrics.js';
import {mountRadioWave} from './radio-wave.js';
import {confirmAndContinue} from './continue-button.js';
import {mountRadioPaper} from './radio-paper.js';
/**
 * A fictional birthday receiver: calendar dates control clarity, not a live broadcast.
 * Include radio.css, then mountRadioPuzzle(container, {onSolve, onContinue, getContinueLabel, onSignal, music}).
 * music is the optional mountMusicPlayer() instance. It owns actual playback;
 * this puzzle never claims that a missing source is playing and never pauses it.
 * onSignal receives {clarity, frequency, tuned} initially and as reception changes.
 * A revealed note stays available; tuning remains interactive after onSolve.
 */
export function mountRadioPuzzle(container, {onSolve, onContinue, getContinueLabel, onSignal, reducedMotion = false, music} = {}) {
  // The dial moves continuously; only the displayed date and clue use integers.
  const MIN = 14, MAX = 42, INITIAL = 21, TARGET = 28, HOLD_MS = 160;
  // Serial days continue across November/December, keeping every tick equally spaced.
  const dateParts = value => ({month:value <= 30 ? 11 : 12, day:value <= 30 ? value : value - 30});
  const dateText = value => {const date = dateParts(value);return `${date.month}.${String(date.day).padStart(2, '0')}`;};
  const root = document.createElement('div');
  root.className = `radio-puzzle${reducedMotion ? ' radio-puzzle--reduced-motion' : ''}`;
  root.dataset.tuned = 'false';
  const markedDays = new Set([14, 21, 28, 35, 42]);
  const ticks = Array.from({length:MAX - MIN + 1}, (_, i) => {
    const serial = MIN + i, date = dateParts(serial), x = 12 + i / (MAX - MIN) * 208, major = markedDays.has(serial);
    const label = serial === MIN || serial === 35 ? dateText(serial) : String(date.day).padStart(2, '0');
    return `<path d="M${x.toFixed(1)} 8v${major ? 16 : serial % 2 === 0 ? 10 : 6}"/>${major ? `<text x="${x.toFixed(1)}" y="37">${label}</text>` : ''}`;
  }).join('');
  root.innerHTML = `
    <div class="radio-machine">
      <div class="radio-nameplate"><span>风里的声音 <i>NOV / DEC</i></span><span class="radio-signal-label"><i class="radio-signal-light" aria-hidden="true"></i><span class="radio-signal-word">风声</span></span></div>
      <div class="radio-tuner-window">
        <div class="radio-readout"><span>NOV—DEC / MEMORY</span><output class="radio-frequency" aria-hidden="true">${dateText(INITIAL)}</output></div>
        <div class="radio-scale" aria-hidden="true"><svg viewBox="0 0 232 42" preserveAspectRatio="none" focusable="false">${ticks}</svg><span class="radio-needle"></span></div>
      </div>
      <div class="radio-mechanism">
        <div class="radio-speaker" aria-hidden="true"><div></div><canvas class="radio-flow-wave" aria-label="随播音从右向左移动的声音墨线"></canvas></div>
        <div class="radio-knob-bed"><span class="radio-knob-notch" aria-hidden="true"></span><div class="radio-knob" role="slider" tabindex="0" aria-label="生日电台，日期旋钮" aria-valuemin="${MIN}" aria-valuemax="${MAX}" aria-valuenow="${INITIAL}" aria-valuetext="11月21日" aria-orientation="horizontal"><span class="radio-knob-face" aria-hidden="true"><i></i></span></div><span class="radio-knob-caption" aria-hidden="true">TUNING</span></div>
      </div>
      <div class="radio-tuning-controls"><button type="button" class="radio-step" data-direction="-1" aria-label="向前调一天">−</button><span>转动，听见那一天</span><button type="button" class="radio-step" data-direction="1" aria-label="向后调一天">＋</button></div>
      <div class="radio-paper-mouth" aria-hidden="true"></div>
    </div>
    <div class="radio-broadcast-paper"></div>
    <div class="radio-paper-wrap" aria-hidden="true" inert><div class="radio-paper-clip"><form class="radio-note" novalidate><span class="radio-note-caption"></span><label class="radio-note-line"><span>愿你，</span><input class="radio-answer" type="text" maxlength="2" placeholder="____" aria-label="写下纸条上的祝愿" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done"><span>。</span></label><button class="radio-submit" type="submit" disabled>填好了</button><p class="radio-note-message" role="status" aria-live="polite"></p></form></div></div>
    <p class="radio-announcer" role="status" aria-live="polite"></p>`;
  container.append(root);
  const $ = selector => root.querySelector(selector);
  const knob = $('.radio-knob'), scale = $('.radio-scale'), frequencyOutput = $('.radio-frequency');
  const note = $('.radio-paper-wrap'), input = $('.radio-answer'), submit = $('.radio-submit');
  const noteMessage = $('.radio-note-message'), announcer = $('.radio-announcer');
  const stepButtons = [...root.querySelectorAll('.radio-step')];
  const controller = new AbortController(), listenerOptions = {signal:controller.signal};
  let day = INITIAL, position = INITIAL, tuned = false, revealed = false, solved = false, destroyed = false, suspended = false;
  let holdTimer = null, drag = null, composing = false;

  const emission=mountRadioPaper(root,{reducedMotion,onReady(){note.inert=false;note.removeAttribute('aria-hidden');if(!solved)submit.disabled=false;root.dataset.noteReady='true';}});

  const wave=mountRadioWave($('.radio-flow-wave'),{music,reducedMotion});
  const lyricPaper=mountPaperLyrics($('.radio-broadcast-paper'),{music,id:'joy',reducedMotion});
  function stopInk(){wave.suspend();lyricPaper.suspend();}
  function startInk(){wave.resume();lyricPaper.resume();}
  document.addEventListener('visibilitychange',()=>document.hidden?stopInk():startInk(),listenerOptions);
  function setMusicClarity(value) {
    if (suspended) return;
    try { music?.setClarity?.(value); } catch { /* Playback errors belong to the player. */ }
  }
  function clearHold() { clearTimeout(holdTimer); holdTimer = null; }
  function isNear() { return day === TARGET; }
  function syncDial() {
    root.style.setProperty('--radio-position', `${(position - MIN) / (MAX - MIN) * 100}%`);
    root.style.setProperty('--radio-rotation', `${-135 + (position - MIN) / (MAX - MIN) * 270}deg`);
  }
  function syncControls(notify=true) {
    const distance = Math.abs(day - TARGET);
    const clarity = Math.min(.96, Math.pow(Math.max(0, 1 - distance / 9), 1.8));
    const date = dateParts(day), displayedDate = dateText(day);
    syncDial();
    root.style.setProperty('--radio-signal', String(.14 + clarity * .86));
    root.dataset.tuned = String(tuned);
    root.dataset.near = String(isNear());
    frequencyOutput.textContent = displayedDate;
    knob.setAttribute('aria-valuenow', String(day));
    knob.setAttribute('aria-valuetext', `${date.month}月${date.day}日${tuned ? '，信号稳定' : ''}`);
    $('.radio-signal-word').textContent = tuned ? '听见了' : distance <= 4 ? '渐近' : '风声';
    stepButtons[0].disabled = day <= MIN;
    stepButtons[1].disabled = day >= MAX;
    if(!solved)submit.disabled = !revealed || root.dataset.noteReady!=='true';
    const signal = tuned ? 1 : clarity;
    if(notify){
      setMusicClarity(signal);
      try { onSignal?.({clarity:signal, frequency:Number(displayedDate), tuned}); } catch { /* The receiver can work without a scene effect. */ }
    }
  }
  function scheduleHold() {
    clearHold();
    if (!isNear() || destroyed || suspended) return;
    holdTimer = setTimeout(() => {
      holdTimer = null;
      if (destroyed || suspended || !isNear()) return;
      tuned = true;
      if (!revealed) {
        revealed = true;
        root.classList.add('radio-has-note');
        emission.play();
        announcer.textContent = '指示灯稳定了。机身送出一张纸条。';
      } else announcer.textContent = '声音又清楚了一点。';
      syncControls(false);
    }, HOLD_MS);
  }
  function setDay(next) {
    if (destroyed || suspended || !Number.isFinite(next)) return;
    const clamped = Math.max(MIN, Math.min(MAX, next)), nextDay = Math.round(clamped);
    if (clamped === position && nextDay === day) return;
    position = clamped;
    if (nextDay === day) { syncDial(); return; }
    const wasTuned = tuned;
    day = nextDay; tuned = isNear();
    clearHold();
    if (wasTuned) announcer.textContent = '日期已调整，仍可填写纸条。';
    syncControls(); scheduleHold();
  }
  function pointerAngle(event) {
    const r = knob.getBoundingClientRect();
    return Math.atan2(event.clientY - r.top - r.height / 2, event.clientX - r.left - r.width / 2) * 180 / Math.PI;
  }
  function scaleDay(event) {
    const r = scale.getBoundingClientRect(), inset = r.width * 12 / 232;
    return MIN + (event.clientX - r.left - inset) / Math.max(1, r.width - inset * 2) * (MAX - MIN);
  }
  function beginDrag(event, target, type) {
    if (destroyed || suspended || drag || event.button !== 0 || event.isPrimary === false) return;
    event.preventDefault();
    const r = knob.getBoundingClientRect();
    const radius = Math.hypot(event.clientX-r.left-r.width/2,event.clientY-r.top-r.height/2);
    // Decide once at pointerdown. Crossing the centre never changes drag modes.
    const mode = type === 'scale' ? 'scale' : radius <= Math.min(r.width,r.height)*.32 ? 'slide' : 'rotate';
    drag = {target, type:mode, pointerId:event.pointerId, angle:pointerAngle(event), raw:position,
      startX:event.clientX, from:position, span:Math.max(50,r.width)};
    root.dataset.dragMode=mode;
    target.setPointerCapture(event.pointerId);
    root.classList.add('radio-dragging');
    knob.focus({preventScroll:true});
    if (mode === 'scale') setDay(scaleDay(event));
  }
  function moveDrag(event) {
    if (!drag || event.pointerId !== drag.pointerId || destroyed || suspended) return;
    event.preventDefault();
    if (drag.type === 'scale') { setDay(scaleDay(event)); return; }
    if (drag.type === 'slide') { setDay(drag.from+(event.clientX-drag.startX)/drag.span*(MAX-MIN)); return; }
    const r = knob.getBoundingClientRect();
    if (Math.hypot(event.clientX - r.left - r.width / 2, event.clientY - r.top - r.height / 2) < 10) return;
    const nextAngle = pointerAngle(event);
    let delta = nextAngle - drag.angle;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    drag.angle = nextAngle;
    drag.raw = Math.max(MIN, Math.min(MAX, drag.raw + delta / 270 * (MAX - MIN)));
    setDay(drag.raw);
  }
  function endDrag(event) {
    if (!drag || (event && event.pointerId !== drag.pointerId)) return;
    const previous = drag; drag = null;
    root.classList.remove('radio-dragging');
    delete root.dataset.dragMode;
    if (previous.target.hasPointerCapture(previous.pointerId)) previous.target.releasePointerCapture(previous.pointerId);
  }
  for (const [target, type] of [[knob, 'knob'], [scale, 'scale']]) {
    target.addEventListener('pointerdown', event => beginDrag(event, target, type), listenerOptions);
    target.addEventListener('pointermove', moveDrag, listenerOptions);
    target.addEventListener('pointerup', endDrag, listenerOptions);
    target.addEventListener('pointercancel', endDrag, listenerOptions);
    target.addEventListener('lostpointercapture', endDrag, listenerOptions);
  }
  knob.addEventListener('keydown', event => {
    const key = event.key;
    let next;
    if (key === 'ArrowRight' || key === 'ArrowUp') next = day + 1;
    else if (key === 'ArrowLeft' || key === 'ArrowDown') next = day - 1;
    else if (key === 'PageUp') next = day + 5;
    else if (key === 'PageDown') next = day - 5;
    else if (key === 'Home') next = MIN;
    else if (key === 'End') next = MAX;
    else return;
    event.preventDefault(); setDay(next);
  }, listenerOptions);
  stepButtons.forEach(button => button.addEventListener('click', () => setDay(day + Number(button.dataset.direction)), listenerOptions));
  input.addEventListener('compositionstart', () => { composing = true; }, listenerOptions);
  input.addEventListener('compositionend', () => { composing = false; }, listenerOptions);
  input.addEventListener('input', () => {
    input.removeAttribute('aria-invalid');
    noteMessage.textContent = '';
  }, listenerOptions);
  $('.radio-note').addEventListener('submit', event => {
    event.preventDefault();
    if (destroyed || suspended || solved || composing || !revealed) return;
    if (input.value.trim() !== '快乐') {
      noteMessage.textContent = '再听一会儿。';
      input.setAttribute('aria-invalid', 'true');
      return;
    }
    solved = true; endDrag();
    root.classList.add('radio-solved');
    const restoreFocus = document.activeElement === input || document.activeElement === submit;
    input.disabled = true; submit.disabled = true;
    confirmAndContinue(submit,{label:getContinueLabel,onContinue,signal:listenerOptions.signal});
    noteMessage.textContent = '';
    announcer.textContent = '答案正确。';
    if (restoreFocus) knob.focus({preventScroll:true});
    onSolve?.();
  }, listenerOptions);
  syncControls();startInk();
  // Exactly one chapter request per mount; actual playback state lives in music.
  try { Promise.resolve(music?.playChapter?.('joy')).catch(() => {}); } catch { /* Optional player. */ }
  return {
    suspend() {
      if (destroyed || suspended) return;
      suspended = true; stopInk();clearHold(); endDrag(); emission.suspend();
    },
    resume() {
      if (destroyed) return;
      suspended = false; startInk();emission.resume(); syncControls();
      if (isNear() && !revealed) scheduleHold();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true; wave.destroy();lyricPaper.destroy();clearHold(); endDrag(); controller.abort(); emission.destroy();
      setMusicClarity(1); root.remove();
    },
  };
}
