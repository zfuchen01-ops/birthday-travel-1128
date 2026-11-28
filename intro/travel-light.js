const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const p=clamp(x);return p*p*(3-2*p);};
const rgb=hex=>hex.match(/\w\w/g).map(x=>parseInt(x,16));
const color=(a,b,t)=>`rgb(${rgb(a).map((n,i)=>Math.round(n+(rgb(b)[i]-n)*t)).join(',')})`;
// Material lighting and sky use the vehicles' source-audio clock.
const DAY={sky:['d5edf5','e5f3ef','f5f0df'],night:0,warmth:.05,name:'day'};
const GOLD={sky:['e9e5ce','f6dfb1','f5e6cb'],night:.02,warmth:.68,name:'golden'};
const PEACH={sky:['cccedf','e9c7c2','ecd2c3'],night:.12,warmth:.72,name:'sunset'};
const DUSK={sky:['9aabd0','a0a2c5','c3b4ce'],night:.3,warmth:.25,name:'dusk'};
const NIGHT={sky:['455783','283a66','192c51'],night:.82,warmth:0,name:'night'};
const DAWN={sky:['acb4ce','c5b6ca','e9d5c4'],night:.38,warmth:.30,name:'dawn'};
const MORNING={sky:['cbdde9','ecddcf','f6e8ca'],night:.07,warmth:.4,name:'morning'};
function blend(a,b,t){const p=smooth(t);return{sky:a.sky.map((x,i)=>color(x,b.sky[i],p)),night:a.night+(b.night-a.night)*p,warmth:a.warmth+(b.warmth-a.warmth)*p,name:p<.5?a.name:b.name};}
export function travelLightAt(time,m){
  const liftOff=m.planeLiftOff??m.flightStart;
  if(time<liftOff)return blend(DAY,DAY,0);
  if(time<m.changshaArrival){const p=clamp((time-liftOff)/(m.changshaArrival-liftOff));
    return p<.35?blend(DAY,GOLD,p/.35):p<.67?blend(GOLD,PEACH,(p-.35)/.32):blend(PEACH,DUSK,(p-.67)/.33);
  }
  if(time<m.trainStart)return blend(DUSK,DUSK,0);
  if(time<m.guangzhouArrival)return blend(DUSK,NIGHT,(time-m.trainStart)/(m.guangzhouArrival-m.trainStart));
  const end=m.birthdayStart||m.recordEnd-1.5,p=clamp((time-m.guangzhouArrival)/Math.max(.1,end-m.guangzhouArrival));
  return p<.35?blend(NIGHT,DAWN,p/.35):p<.7?blend(DAWN,MORNING,(p-.35)/.35):blend(MORNING,DAY,(p-.7)/.3);
}
