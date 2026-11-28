import {LYRIC_CUES,LYRIC_META,cueAt} from './lyric-data.js';
const clamp=v=>Math.max(0,Math.min(1,v));
/** A reading frame is derived only from the active audio clock, never wall time. */
export function lyricFrame(snapshot={},options={}){
 const id=options.id||snapshot.lyricId||snapshot.id||'',time=options.time??snapshot.lyricTime??snapshot.currentTime??0;
 const cues=options.cues||LYRIC_CUES[id]||[],meta=LYRIC_META[id]||{};
 const cue=options.cues?cues.find(c=>time>=c.start&&time<c.end):cueAt(id,time);
 const gap=meta.unconfirmed?.some(([start,end])=>time>=start&&time<end);
 const instrumental=meta.instrumental?.some(([start,end])=>time>=start&&time<end);
 let state=cue?'singing':gap||!cues.length?'missing':instrumental?'instrumental':time<(cues[0]?.start??0)?'prelude':'gap';
 let text=cue?.text||(state==='missing'?'歌词待校对':'♪');
 if(snapshot.error){state='error';text='声音暂不可用';}
 else if(snapshot.waiting){state='loading';if(!cue)text='声音载入中…';}
 else if(snapshot.paused)state='paused';
 return{id,time,cue,state,text,progress:cue?clamp((time-cue.start)/(cue.end-cue.start)):0,source:options.source||snapshot.lyricSource||snapshot.source||meta.file||''};
}
export function markLyricFrame(root,frame){
 root.dataset.track=frame.id;root.dataset.mediaTime=frame.time.toFixed(3);root.dataset.source=frame.source;
 root.dataset.lyricState=frame.state;root.dataset.cueStart=frame.cue?String(frame.cue.start):'';root.dataset.cueEnd=frame.cue?String(frame.cue.end):'';
 root.dataset.cue=frame.cue?`${frame.cue.start}/${frame.cue.text}`:'';
}
