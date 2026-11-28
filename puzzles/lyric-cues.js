// Local supplied recordings. Cue times are relative to the served excerpts.
// Word alignments and editorial corrections are documented in v03 evidence.
export const EXAMPLE_LYRICS={
 yesterday:[
  {start:.46,end:3.25,text:'When I was young'},
  {start:3.25,end:6.74,text:"I'd listen to the radio",boundary:true},
  {start:6.74,end:12.8,text:'Waiting for my favorite songs',boundary:true},
 ],
 heart:[
  {start:.26,end:4.5,text:'Every night in my dreams'},
  {start:4.5,end:6.68,text:'I see you'},
  {start:6.68,end:10.12,text:'I feel you',boundary:true},
  {start:10.12,end:17.7,text:'That is how I know you go on',boundary:true},
 ],
};
export const lyricAt=(cues,time)=>cues?.find(c=>time>=c.start&&time<c.end)?.text||'';
