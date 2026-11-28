// Original 20261128_022623.m4a, copied byte-for-byte. Cues are source seconds.
// The recording and its pauses are never trimmed; manual UI edits are session-only.
export const recordedIntroConfig = {
  src: new URL('./audio/birthday-call.m4a', import.meta.url).href,
  calibrated: true,
  markers: {
    recordStart: 0,
    flightStart: 4.44, // “从北京坐飞机去长沙” begins.
    planeLiftOff: 6.48, // Beijing face has opened; same uncut voice clock.
    changshaArrival: 7.78, // “然后在长沙” begins, after the first complete phrase.
    trainReveal: 7.78, // “然后在长沙” — train waits at Changsha.
    trainStart: 9.08, // “转火车” — the train starts to move.
    guangzhouArrival: 11.32, // “到广州” finishes.
    birthdayStart: 18.68,
    recordEnd: 20.757333, // Actual audio.ended always controls handoff.
  },
};

// An explicitly labelled, silent preview clock. Never used for recorded playback.
export const introPreviewMarkers = Object.freeze({
  recordStart: 0, flightStart: 4, changshaArrival: 9,
  trainReveal:9, trainStart: 9.6, guangzhouArrival: 14, birthdayStart:14.2, recordEnd: 15,
});

export const introMarkerFields = Object.freeze([
  ['recordStart', '录音开始'],
  ['flightStart', '飞往长沙'],
  ['changshaArrival', '抵达长沙'],
  ['trainStart', '列车出发'],
  ['guangzhouArrival', '抵达广州'],
  ['recordEnd', '录音结束'],
]);
