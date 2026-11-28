// Source-audio seconds; pauses are left empty. This is the original call,
// not additional narration. Keep cue text separate from the animation model.
export const introSubtitles = [
  {start:.74,end:2.5,text:'我去，这招聘组。',review:true},
  {start:3.16,end:4.44,text:'你知道吗，现在必须'},
  {start:4.44,end:7.32,text:'从北京坐飞机去长沙。'},
  {start:7.78,end:8.82,text:'然后在长沙，'},
  {start:8.86,end:10.48,text:'再转火车，'},
  {start:10.66,end:12.2,text:'到广州去面试。'},
  {start:13.6,end:15.52,text:'我靠，我今天是几号了？',review:true},
  {start:15.64,end:17.4,text:'26号面试。'},
  {start:18.68,end:20.757333,text:'诶，你是不是快生日了？'},
];

export function subtitleAt(time,cues=introSubtitles){
  const index=cues.findIndex(cue=>time>=cue.start&&time<cue.end);
  return {index,cue:cues[index]||null};
}
