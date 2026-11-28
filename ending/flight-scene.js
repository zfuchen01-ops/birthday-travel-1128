import {drawSwallow2D} from './swallow-2d.js';
export const FLIGHT_DURATION=6400;
export const FLOCK_IDS=Array.from({length:12},(_,i)=>i);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),pr=(t,a,b)=>clamp((t-a)/(b-a)),ease=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
const rand=n=>{const v=Math.sin(n*127.1+311.7)*43758.5453;return v-Math.floor(v);};
const V={add:(a,b)=>a.map((v,i)=>v+b[i]),sub:(a,b)=>a.map((v,i)=>v-b[i]),mul:(a,k)=>a.map(v=>v*k),dot:(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit:a=>{const n=Math.hypot(...a)||1;return a.map(v=>v/n);},mix:(a,b,t)=>a.map((v,i)=>mix(v,b[i],t))};
function spline(keys,t){let i=0;if(t<=keys[0][0])return keys[0][1];if(t>=keys.at(-1)[0])return keys.at(-1)[1];while(keys[i+1][0]<t)i++;const[a,x]=keys[i],[b,y]=keys[i+1],p=keys[Math.max(0,i-1)],n=keys[Math.min(keys.length-1,i+2)],u=(t-a)/(b-a),dt=b-a;return x.map((v,k)=>{const m=i?(y[k]-p[1][k])/(b-p[0]):0,z=i===keys.length-2?0:(n[1][k]-v)/(n[0]-a);return(2*u**3-3*u*u+1)*v+(u**3-2*u*u+u)*dt*m+(-2*u**3+3*u*u)*y[k]+(u**3-u*u)*dt*z;});}
// World-space travel and camera are independent. No inverse-projecting the flock.
// The world route continues beyond the viewport; its last visible silhouette exits at ~3.6 s.
function route(t){const tt=Math.min(t,2.66),q=pr(t,2.66,4.00),move=q*q*(2-q);return[105*Math.sin(tt*1.066)+760*move,34*Math.sin(tt*.866)+450*move,tt*273+85*move];}
const LANES=[[-68,34,-.09,26],[64,25,.07,19],[-47,-50,.12,18],[-135,115,-.37,24],[135,-80,.32,23],[-105,-132,.47,24],[175,110,.68,22],[-170,48,.87,21],[55,171,-.53,22],[110,-153,1.05,21],[-45,90,-.9,20]];
function birdPosition(id,t){if(id===0){const flight=V.add(route(t-.07),[-100+115*ease(pr(t,.39,1.7)),52,-100]);if(t>=.39)return flight;const guide=(at,depth,x,y)=>{const c=cameraAt(at,false);return V.add(V.add(c.eye,V.mul(c.forward,depth)),V.add(V.mul(c.right,x*depth/335),V.mul(c.up,y*depth/335)));};return spline([[0,[-28,72,-8]],[.08,guide(.08,145,132,79)],[.18,guide(.18,42,0,84)],[.27,guide(.27,100,-264,74)],[.39,flight]],t);}
 const [x,y,lag]=LANES[id-1],phase=id*2.399,delay=lag*.38*(1-ease(pr(t,2.3,3.35))),r=route(t-delay);
 return V.add(r,[x+Math.sin(t*(.9+rand(id)*.7)+phase)*23,y+Math.cos(t*(1.1+rand(id+8)*.5)+phase)*17,Math.sin(t*.9+phase)*35]);}
function cameraAt(t,reduced){const tt=Math.min(t,2.66),r=route(tt),entry=ease(pr(tt,0,.39)),into=ease(pr(tt,.39,1.54)),out=ease(pr(tt,1.54,2.66));let offset=V.mix([0,0,-335],[-130,34,-320],entry);offset=V.mix(offset,[38,-18,-250],into);offset=V.mix(offset,[305,185,-460],out);if(reduced)offset=V.mix([0,30,-430],[190,140,-490],ease(pr(tt,0,2.66)));const eye=V.add(r,offset),target=V.add(r,V.mix([0,0,0],V.mix([50,3,100],[-22,0,45],out),entry)),forward=V.unit(V.sub(target,eye)),right=V.unit(V.cross([0,1,0],forward)),up=V.cross(forward,right);return{eye,target,forward,right,up,roll:reduced?0:Math.sin(into*Math.PI)*.045-out*.05};}
const DUST=Array.from({length:54},(_,i)=>[(rand(i+41)-.5)*1700,(rand(i+54)-.5)*1400,150+rand(i+71)*2350]);
export function createFlightScene(container){
 const frontCanvas=document.createElement('canvas'),backCanvas=document.createElement('canvas');frontCanvas.className='ending-flight-canvas';backCanvas.className='ending-flight-back';for(const[c,z]of[[backCanvas,1],[frontCanvas,5]]){c.setAttribute('aria-hidden','true');Object.assign(c.style,{position:'absolute',inset:0,pointerEvents:'none',zIndex:z});container.append(c);}const front=frontCanvas.getContext('2d'),back=backCanvas.getContext('2d');let key='',w=390,h=844,ratio=1,destroyed=false;
 function render(time,view){if(destroyed)return null;const next=`${view.width}/${view.height}`;if(next!==key){key=next;w=view.width;h=view.height;ratio=w/390;const dpr=Math.min(2,devicePixelRatio||1);for(const[c,g]of[[frontCanvas,front],[backCanvas,back]]){c.width=w*dpr;c.height=h*dpr;c.style.width=w+'px';c.style.height=h+'px';g.setTransform(dpr,0,0,dpr,0,0);}}front.clearRect(0,0,w,h);back.clearRect(0,0,w,h);frontCanvas.hidden=backCanvas.hidden=time<0;if(time<0)return null;
 const t=Math.max(0,time)/1000,reduced=Boolean(view.reducedMotion),cam=cameraAt(t,reduced),co=Math.cos(cam.roll),si=Math.sin(cam.roll);
 const camera=p=>{const a=V.sub(p,cam.eye);return[V.dot(a,cam.right),V.dot(a,cam.up),V.dot(a,cam.forward)];};
 const project=p=>{const a=camera(p),s=335/Math.max(8,a[2]),x=a[0]*s,y=-a[1]*s;return[w*.51+(x*co-y*si)*ratio,h*.52+(x*si+y*co)*ratio,650-a[2],s];};
 const letterPosition=route(t),ep=project(letterPosition),mailDepth=camera(letterPosition)[2];
 const envelopeRotation=([x,y,z])=>{const bank=.035*Math.sin(t*2.1)*ease(pr(t,0,.7)),c=Math.cos(bank),s=Math.sin(bank);return[x*c-y*s,x*s+y*c,z];};
 // Fixed landmarks, not clocks or flower bursts. Distinct depths give parallax.
 if(t<3.85)for(let i=0;i<DUST.length;i++){const p=project(DUST[i]);if(p[2]>=642||p[0]<-8||p[0]>w+8||p[1]<-8||p[1]>h+8)continue;back.save();back.globalAlpha=.10*(1-ease(pr(t,3.5,3.85)));back.strokeStyle='#f4f8ff';back.lineWidth=Math.max(.5,Math.min(1.1,p[3]));back.beginPath();back.moveTo(p[0],p[1]);const tail=project(V.add(DUST[i],[0,0,18]));back.lineTo(mix(p[0],tail[0],.6),mix(p[1],tail[1],.6)+1);back.stroke();back.restore();}
 const rows=[];
 if(t<=3.85)for(const id of FLOCK_IDS){const world=birdPosition(id,t),p=project(world),depth=camera(world)[2];if(depth<=12)continue;const direction=V.unit(V.sub(birdPosition(id,t+.016),birdPosition(id,Math.max(0,t-.016)))),ahead=project(V.add(world,V.mul(direction,24))),angle=Math.atan2(ahead[1]-p[1],ahead[0]-p[0])+Math.PI/2;
 const toEye=V.unit(V.sub(cam.eye,world)),side=Math.abs(V.dot(toEye,V.unit(V.cross([0,1,0],direction)))),backView=V.dot(toEye,[0,1,0]);const pose={side:clamp(side*.9),sideSign:Math.sign(V.dot(toEye,V.unit(V.cross([0,1,0],direction))))||1,back:ease(pr(backView,-.05,.5))};
 const size=(id===0?32:LANES[id-1][3])*p[3]*ratio*(reduced&&id===0?.55:1);rows.push({id,world,p,depth,size,angle,pose,companion:id<3});}
 // Small view-space corrections only for near-equal depth silhouettes. Keep depth
 // unchanged so foreground crossing and actual occlusion are never flattened.
 for(let pass=0;pass<3;pass++)for(let i=0;i<rows.length;i++)for(let j=i+1;j<rows.length;j++){const a=rows[i],b=rows[j];if((t<.39&&(a.id===0||b.id===0))||Math.abs(a.depth-b.depth)>110)continue;const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],d=Math.hypot(dx,dy)||1,min=(a.size+b.size)*.85+8;if(d<min){const q=Math.min(4,(min-d)*.22);a.p[0]-=dx/d*q;a.p[1]-=dy/d*q;b.p[0]+=dx/d*q;b.p[1]+=dy/d*q;}}
 let visible=0;for(const r of rows.sort((a,b)=>b.depth-a.depth)){if(r.p[0]+r.size<0||r.p[0]-r.size>w||r.p[1]+r.size<0||r.p[1]-r.size>h)continue;visible++;const g=r.depth>mailDepth?back:front;
 // Only the leader has two short historical silhouettes; never extra flock birds.
 if(r.id===0&&t>.39&&t<1.4&&!reduced)for(let k=2;k>=1;k--){const old=project(birdPosition(0,t-k*.045));drawSwallow2D(g,{x:old[0],y:old[1],size:r.size*.98,angle:r.angle,time:time-k*45,seed:r.id+71,pose:r.pose,alpha:.055*(3-k),ink:'#fffdf4'});}
 const result=drawSwallow2D(g,{x:r.p[0],y:r.p[1],size:r.size,angle:r.angle,time,seed:r.id+71,pose:r.pose,ink:r.depth>650?'#e7edf5':'#fffdf4',shade:'#6e8397',alpha:1,reducedMotion:reduced});r.span=result.span;r.glide=result.glide;r.flap=result.flap;}
 const leader=rows.find(r=>r.id===0);Object.assign(frontCanvas.dataset,{flightDuration:String(FLIGHT_DURATION),flightProgress:(time/FLIGHT_DURATION).toFixed(5),wingTime:String(time),realBirds:'12',visibleBirds:String(visible),meshBirds:'0',renderStyle:'view-dependent-hand-drawn-2d',cameraEye:JSON.stringify(cam.eye),cameraTarget:JSON.stringify(cam.target),letterScreen:JSON.stringify(ep),projectedBirds:JSON.stringify(rows.map(r=>({id:r.id,x:r.p[0],y:r.p[1],depth:r.depth,span:r.span||r.size*2,pose:r.pose,glide:r.glide,flap:r.flap}))),exitMode:'world-arc-upper-right',subjectOpacity:'1'});
 return{project,letterPosition,envelopeRotation,light:project([0,500,800]),leader:{x:leader?.p[0]||0,y:leader?.p[1]||0,scale:leader?.p[3]||0},envelope:{x:ep[0],y:ep[1],scale:ep[3],opacity:1}};
 }
 return{render,destroy(){destroyed=true;frontCanvas.remove();backCanvas.remove();}};
}
