import {MAP_STOPS} from '../envelope/map-labels.js';

const NS='http://www.w3.org/2000/svg';
const DEFAULT_MARKERS=Object.freeze({recordStart:0,flightStart:4,changshaArrival:9,trainReveal:9,trainStart:9.6,guangzhouArrival:14,recordEnd:15});
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const point=(x,y)=>({x,y});
const stops=['phone','record','wish'].map(key=>MAP_STOPS.find(stop=>stop.key===key));
// Controls are offsets in the same 600 × 900 printed map, not viewport positions.
const flightCurve=[stops[0],point(stops[0].x+44,stops[0].y+124),point(stops[1].x-50,stops[1].y-126),stops[1]];
const trainCurve=[stops[1],point(stops[1].x-35,stops[1].y+56),point(stops[2].x+32,stops[2].y-52),stops[2]];
function cubic(curve,t){const u=1-t;return point(u*u*u*curve[0].x+3*u*u*t*curve[1].x+3*u*t*t*curve[2].x+t*t*t*curve[3].x,u*u*u*curve[0].y+3*u*u*t*curve[1].y+3*u*t*t*curve[2].y+t*t*t*curve[3].y);}
function markerTimes(values={}){
  const out={};for(const [key,fallback] of Object.entries(DEFAULT_MARKERS))out[key]=Number.isFinite(Number(values[key]))?Number(values[key]):fallback;
  out.flightStart=Math.max(out.recordStart,out.flightStart);out.changshaArrival=Math.max(out.flightStart+.001,out.changshaArrival);
  out.trainStart=Math.max(out.changshaArrival,out.trainStart);out.guangzhouArrival=Math.max(out.trainStart+.001,out.guangzhouArrival);out.recordEnd=Math.max(out.guangzhouArrival,out.recordEnd);
  out.trainReveal=clamp(out.trainReveal,out.changshaArrival,out.trainStart);
  out.planeLiftOff=clamp(Number.isFinite(values.planeLiftOff)?values.planeLiftOff:out.flightStart,out.flightStart,out.changshaArrival-.1);
  return out;
}
const progress=(time,start,end)=>clamp((time-start)/(end-start));
const svg=(tag,attrs={})=>{const node=document.createElementNS(NS,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;};
const dPath=points=>points.map((p,i)=>`${i?'L':'M'}${p.localX.toFixed(3)} ${p.localY.toFixed(3)}`).join('');

/**
 * No internal clock, RAF, CSS animation or mutable travel state.
 * time and marker values are seconds. projectPoint(x,y) consumes original map
 * coordinates and returns viewport pixels, as FoldPaper.projectPoint does.
 * Returned planePoint/trainPoint retain viewport x/y plus host-local coordinates.
 * Call update with the atlas projector after unfolding or on viewport changes.
 */
export function mountJourneyRoutes(host){
  let hostBox=host.getBoundingClientRect();const observer=new ResizeObserver(()=>{hostBox=host.getBoundingClientRect();});observer.observe(host);
  const doc=host.ownerDocument;
  if(!doc.querySelector('link[data-journey-routes-styles]')){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('./journey-routes.css',import.meta.url).href;link.dataset.journeyRoutesStyles='';doc.head.append(link);}
  const element=doc.createElement('div');element.className='journey-routes';element.setAttribute('aria-hidden','true');element.hidden=true;
  const drawing=svg('svg',{'class':'journey-drawing','preserveAspectRatio':'none'});
  drawing.innerHTML='<path class="journey-flight-trail"/><g class="journey-track"><path class="journey-track-ties"/><path class="journey-track-rail journey-track-left"/><path class="journey-track-rail journey-track-right"/></g><g class="journey-plane-shadow"><ellipse rx="13" ry="3"/></g><g class="journey-plane"><path class="journey-plane-paper" d="M23 0L-19-13L-11 1L-17 12Z"/><path class="journey-plane-fold" d="M23 0L-11 1L-17 12L-3 7Z"/><path class="journey-plane-wing" d="M23 0L-19-13L-5-2Z"/><path class="journey-plane-seam" d="M23 0L-11 1L-3 7"/></g><g class="journey-train-shadow"><ellipse rx="16" ry="3"/></g><g class="journey-train"><path class="journey-train-paper" d="M-18-9L9-9L18-3L18 7L-18 7Z"/><path class="journey-train-roof" d="M-18-9L-13-13L8-13L13-9Z"/><path class="journey-train-nose" d="M9-9L18-3L18 7L11 7Z"/><path class="journey-train-stripe" d="M-18 2H17V5H-18Z"/><path class="journey-train-window" d="M-13-6H-7V-1H-13ZM-3-6H3V-1H-3ZM8-6L14-3V-1H8Z"/><path class="journey-train-seam" d="M-18-9H9L18-3M5-9V7"/><circle class="journey-train-wheel" cx="-11" cy="8" r="3"/><circle class="journey-train-wheel" cx="11" cy="8" r="3"/></g>';
  element.append(drawing);host.insertBefore(element,host.querySelector(':scope > .map-label-layer'));
  const $=selector=>drawing.querySelector(selector),trail=$('.journey-flight-trail'),track=$('.journey-track'),ties=$('.journey-track-ties'),leftRail=$('.journey-track-left'),rightRail=$('.journey-track-right'),plane=$('.journey-plane'),planeShadow=$('.journey-plane-shadow'),train=$('.journey-train'),trainShadow=$('.journey-train-shadow');
  let destroyed=false,lastState={time:0,markers:DEFAULT_MARKERS,projectPoint:null,visible:false,night:0};
  let result={leg:'waiting',activeKeys:['phone'],arrived:['phone'],planeProgress:0,trainProgress:0,planePoint:null,trainPoint:null};
  function update(next={}){
    if(destroyed)return result;
    lastState={...lastState,...next};const {projectPoint,visible,night}=lastState,markers=markerTimes(lastState.markers),time=Number.isFinite(Number(lastState.time))?Number(lastState.time):0;
    const planeRaw=progress(time,markers.planeLiftOff,markers.changshaArrival),trainRaw=progress(time,markers.trainStart,markers.guangzhouArrival);
    // First 22% gives the unfolding sheet time to expose Beijing, while the
    // plane already lifts and moves; it never waits behind a hidden paper face.
    const planeProgress=planeRaw<.22?.06*smooth(planeRaw/.22):.06+.94*smooth((planeRaw-.22)/.78),trainProgress=smooth(trainRaw);
    const leg=time<markers.flightStart?'waiting':time<markers.changshaArrival?'flight':time<markers.trainStart?'changsha':time<markers.guangzhouArrival?'train':'arrived';
    const activeKeys=leg==='flight'?['phone','record']:leg==='train'?['record','wish']:leg==='waiting'?['phone']:leg==='changsha'?['record']:['wish'];
    const arrived=['phone',...(time>=markers.changshaArrival?['record']:[]),...(time>=markers.guangzhouArrival?['wish']:[])];
    result={leg,activeKeys,arrived,planeProgress,trainProgress,planePoint:null,trainPoint:null};
    element.hidden=!visible||typeof projectPoint!=='function';element.dataset.time=time.toFixed(4);element.dataset.leg=leg;element.dataset.planeProgress=planeProgress.toFixed(6);element.dataset.trainProgress=trainProgress.toFixed(6);element.dataset.activeKeys=activeKeys.join(',');element.dataset.arrived=arrived.join(',');element.dataset.night=String(clamp(Number(night)||0));
    const n=clamp(Number(night)||0),routeColor=[193,104,77].map((value,i)=>Math.round(mix(value,[245,223,69][i],n)));
    element.style.setProperty('--journey-route',`rgb(${routeColor.join(',')})`);
    if(typeof projectPoint!=='function')return result;
    const width=hostBox.width,height=hostBox.height,sx=1,sy=1;
    drawing.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const project=p=>{const projected=projectPoint(p.x,p.y,{occlusion:false});if(!projected||projected.valid===false||!Number.isFinite(projected.x)||!Number.isFinite(projected.y))return null;return{...projected,mapX:p.x,mapY:p.y,localX:(projected.x-hostBox.left)*sx,localY:(projected.y-hostBox.top)*sy};};
    function at(curve,t){return project(cubic(curve,clamp(t)));}
    function tangent(curve,t){const a=at(curve,Math.max(0,t-.003)),b=at(curve,Math.min(1,t+.003));if(!a||!b)return{x:1,y:0,angle:0};const dx=b.localX-a.localX,dy=b.localY-a.localY,length=Math.hypot(dx,dy)||1;return{x:dx/length,y:dy/length,angle:Math.atan2(dy,dx)*180/Math.PI};}
    function sample(curve,p,count){if(p<=0)return[];const points=[];for(let i=0;i<=Math.floor(p*count);i++){const projected=at(curve,i/count);if(!projected)return[];points.push(projected);}if(p*count%1)points.push(at(curve,p));return points;}
    const flightPoints=sample(flightCurve,planeProgress,80),trainPoints=sample(trainCurve,trainProgress,40);
    trail.setAttribute('d',dPath(flightPoints));trail.style.opacity=String(planeRaw>=1?.36:.78);trail.dataset.samples=String(flightPoints.length);
    const railLeft=[],railRight=[];
    trainPoints.forEach((p,i)=>{const a=trainPoints[Math.max(0,i-1)],b=trainPoints[Math.min(trainPoints.length-1,i+1)],length=Math.hypot(b.localX-a.localX,b.localY-a.localY)||1,dir={x:(b.localX-a.localX)/length,y:(b.localY-a.localY)/length};railLeft.push({...p,localX:p.localX-dir.y*1.55,localY:p.localY+dir.x*1.55});railRight.push({...p,localX:p.localX+dir.y*1.55,localY:p.localY-dir.x*1.55});});
    leftRail.setAttribute('d',dPath(railLeft));rightRail.setAttribute('d',dPath(railRight));
    const sleeperPaths=[];for(let i=1;i<=11;i++){const t=i/12;if(t>trainProgress)break;const p=at(trainCurve,t),dir=tangent(trainCurve,t);if(!p)continue;sleeperPaths.push(`M${(p.localX-dir.y*4).toFixed(3)} ${(p.localY+dir.x*4).toFixed(3)}L${(p.localX+dir.y*4).toFixed(3)} ${(p.localY-dir.x*4).toFixed(3)}`);}
    ties.setAttribute('d',sleeperPaths.join(''));ties.dataset.count=String(sleeperPaths.length);track.style.opacity=String(trainRaw>=1?.38:.72);
    const planePoint=at(flightCurve,planeProgress),trainPoint=at(trainCurve,trainProgress),flightSeconds=time-markers.planeLiftOff,trainSeconds=time-markers.trainStart;
    result.planePoint=planePoint;result.trainPoint=trainPoint;
    if(planePoint){const dir=tangent(flightCurve,planeProgress),lift=9*Math.sin(Math.PI*planeRaw),bank=1.8*Math.sin(flightSeconds*4)*Math.sin(Math.PI*planeRaw),opacity=time>=markers.flightStart?smooth((flightSeconds-.18)/.22)*(1-smooth((time-markers.changshaArrival)/.55)):0;
      const x=planePoint.localX,y=planePoint.localY-lift,angle=dir.angle+bank;plane.setAttribute('transform',`translate(${x} ${y}) rotate(${angle}) scale(1.12)`);plane.style.opacity=String(opacity);planeShadow.setAttribute('transform',`translate(${planePoint.localX+2} ${planePoint.localY+5}) rotate(${dir.angle}) scale(${1.15-lift*.025})`);planeShadow.style.opacity=String(opacity*.22);Object.assign(planePoint,{renderX:x,renderY:y,angle});element.dataset.planeX=x.toFixed(3);element.dataset.planeY=y.toFixed(3);element.dataset.planeOpacity=opacity.toFixed(4);
    }else{plane.style.opacity=planeShadow.style.opacity='0';}
    if(trainPoint){const dir=tangent(trainCurve,trainProgress),sway=1.25*Math.sin(trainSeconds*11)*Math.sin(Math.PI*trainRaw),opacity=time>=markers.trainReveal?smooth((time-markers.trainReveal)/.22)*(1-smooth((time-markers.guangzhouArrival)/.65)):0,angle=dir.angle+sway;
      train.setAttribute('transform',`translate(${trainPoint.localX} ${trainPoint.localY}) rotate(${angle}) scale(.84)`);train.style.opacity=String(opacity);trainShadow.setAttribute('transform',`translate(${trainPoint.localX+1} ${trainPoint.localY+4}) rotate(${dir.angle})`);trainShadow.style.opacity=String(opacity*.16);Object.assign(trainPoint,{renderX:trainPoint.localX,renderY:trainPoint.localY,angle});element.dataset.trainX=trainPoint.localX.toFixed(3);element.dataset.trainY=trainPoint.localY.toFixed(3);element.dataset.trainOpacity=opacity.toFixed(4);
    }else{train.style.opacity=trainShadow.style.opacity='0';}
    return result;
  }
  return{element,update,
    setVisible(value){lastState.visible=Boolean(value);element.hidden=!lastState.visible||typeof lastState.projectPoint!=='function';},
    reset(){lastState={...lastState,time:0,visible:false};return update(lastState);},
    destroy(){if(destroyed)return;destroyed=true;observer.disconnect();element.remove();}
  };
}
