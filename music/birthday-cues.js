/** Source-time pickup boundaries. UI derives the click count from this table.
 * Pitch-envelope/onset/tail analysis: qa/results-v03/whistle-spectrum.png.
 * User listened to rapid-actual.webm on 2026-11-28 and confirmed 每声完整.
 * 3.36 is ONLY the completion marker, never an audio stop.
 */
export const birthdayPrelude={
 sourceHash:'9c8eb606c1552d7f5f515d45221c07056df2c7e7cb9fd2a485c54afb90402160',
 review:'user-listening-confirmed-2026-11-28',sampleRate:44100,
 pcm:new URL('./audio/birthday-prelude.wav',import.meta.url).href,
 cues:[
  {id:'pickup-1',start:0,end:.572,handoff:false},
  {id:'pickup-2',start:.572,end:.776,handoff:false},
  {id:'pickup-3',start:.776,end:1.212,handoff:false},
  {id:'pickup-4-and-song',start:1.212,end:3.36,handoff:true},
 ],
};
