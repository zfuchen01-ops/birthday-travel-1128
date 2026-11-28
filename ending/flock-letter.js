import {drawSwallow2D} from './swallow-2d.js';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),pr=(t,a,b)=>clamp((t-a)/(b-a)),ease=t=>t*t*(3-2*t),mix=(a,b,p)=>a+(b-a)*p;
const random=n=>{const x=Math.sin(n*91.71+73.8)*19871.37;return x-Math.floor(x);};
const arc=(a,b,c,d,p)=>a.map((v,i)=>(1-p)**3*v+3*(1-p)**2*p*b[i]+3*(1-p)*p*p*c[i]+p**3*d[i]);
const INK='#354d50',SETTLED_AT=5820,TAKEOVER_AT=5850;
/** The returning flock owns separate ink patches until one opaque DOM takes over. */
export function mountFlockLetter(stage,delivered,{reducedMotion=false}={}){
 const canvas=document.createElement('canvas');canvas.className='ending-flock-letter';canvas.setAttribute('aria-hidden','true');stage.append(canvas);
 const g=canvas.getContext('2d'),mask=document.createElement('canvas'),ink=mask.getContext('2d');let w=0,h=0,dpr=1,pieces=[],key='',ready=false,fontsReady=false,destroyed=false,lastTime=-1,lastView=null;
 delivered.hidden=false;delivered.style.opacity='1';delivered.style.visibility='hidden';delivered.setAttribute('aria-hidden','true');
 function measure(view){
  if(destroyed)return;w=view.width;h=view.height;dpr=Math.min(2,devicePixelRatio||1);canvas.width=w*dpr;canvas.height=h*dpr;canvas.style.width=w+'px';canvas.style.height=h+'px';mask.width=w*dpr;mask.height=h*dpr;ink.setTransform(dpr,0,0,dpr,0,0);ink.fillStyle=INK;ink.textBaseline='alphabetic';ink.textAlign='center';pieces=[];
  const origin=stage.getBoundingClientRect(),lines=[...delivered.querySelectorAll('.ending-final-line')];
  lines.forEach((line,row)=>{const style=getComputedStyle(line),box=line.getBoundingClientRect(),baseline=line.querySelector('i').getBoundingClientRect().top-origin.top,text=line.querySelector('span').textContent;
    ink.font=`${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;const width=ink.measureText(text).width,cx=box.left-origin.left+box.width/2,left=cx-width/2,top=box.top-origin.top;
    ink.fillText(text,cx,baseline);const count=[4,3,5][row];
    for(let i=0;i<count;i++){const a=left+width*i/count,b=left+width*(i+1)/count,id=pieces.length,depth=id%3;
      pieces.push({id,row,x:(a+b)/2,y:top+box.height/2,left:a,top,width:b-a,height:box.height,depth,phase:random(id+4)*Math.PI*2,size:reducedMotion?8:[12.5,9,6.4][depth]+random(id+9)*2});}
  });
  // Three elongated, uneven skeins leave deliberate empty channels between
  // them. Their staging positions are independent of the final text rows.
  const occupied=[],order=[...pieces].sort((a,b)=>random(a.id+61)-random(b.id+61)),counts=[5,4,3];
  const paths=[[[.12,.65],[.12,.53],[.40,.38],[.51,.25]],[[.30,.73],[.43,.62],[.61,.58],[.73,.38]],[[.62,.46],[.80,.37],[.79,.25],[.91,.17]]];
  order.forEach((p,index)=>{const s=index<counts[0]?0:index<counts[0]+counts[1]?1:2,rank=index-(s===0?0:s===1?counts[0]:counts[0]+counts[1]),n=counts[s],curve=paths[s].map(([x,y])=>[x*w,y*h]);let best,score=-Infinity;
    for(let k=0;k<30;k++){const seed=p.id*191+k*7,u=clamp((rank+.5+(random(seed+81)-.5)*.55)/n),point=arc(...curve,u);
      point[0]+=(random(seed+82)-.5)*w*(s===1?.12:.10);point[1]+=(random(seed+83)-.5)*h*.022;
      const distance=occupied.length?Math.min(...occupied.map(q=>Math.hypot(point[0]-q.point[0],point[1]-q.point[1])/(p.size+q.size+8))):1;
      if(distance>score){score=distance;best=point;}}
    p.staging=best;occupied.push({point:best,size:p.size});p.stream=s;p.rank=rank;p.delay=s*45+rank*16+random(p.id+93)*38;
  });
  ready=true;
 }
 const fonts=Promise.all([document.fonts.load('32px NightLetterLatin','birthday to you'),document.fonts.load('27px NightLetterChineseNote','快乐生日今年看到燕子现场，～')]);
 fonts.then(()=>{fontsReady=true;if(lastView){measure(lastView);render(lastTime,lastView);}}).catch(()=>{});
 function incoming(p,time){
  const arrival=ease(pr(time,3850+p.delay,4550+p.delay*.35)),s=p.stream;
  const source=s===0?[w*(.58+random(p.id+101)*.7),-60-random(p.id+102)*160]:s===1?[w+55+random(p.id+103)*100,h*(.05+p.rank*.024)]:[w+35+random(p.id+104)*120,-40-p.rank*17];
  const bend=[source[0]-w*(.08+s*.08),h*(.06+random(p.id+105)*.28)];
  const landing=[p.staging[0]+w*(.08+random(p.id+106)*.09),p.staging[1]-h*.11];
  const point=arc(source,bend,landing,p.staging,arrival);
  const drift=(1-ease(pr(time,4650,4890)))*ease(pr(arrival,.55,1));
  point[0]+=Math.sin(time/(620+p.id*9)+p.phase)*7*drift;point[1]+=Math.cos(time/(800+p.id*7)+p.phase)*5*drift;
  return point;
 }
 function layout(time){
  const list=pieces.map(p=>{const delay=random(p.id+7)*24,morph=ease(pr(time,4650+p.row*95+delay,5520+p.row*95+delay)),incomingPoint=incoming(p,time);
    const point=arc(incomingPoint,[incomingPoint[0]+Math.sin(p.phase)*32,incomingPoint[1]-24],[p.x+Math.sin(p.phase)*11,p.y+13],[p.x,p.y],morph);
    return{p,point,morph};});
  // Relax in actual screen coordinates, before the lettering tightens. The
  // constraint weakens continuously rather than snapping the flock to a grid.
  const separation=1-ease(pr(time,4740,5200));
  if(separation>0)for(let pass=0;pass<5;pass++)for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){
    const a=list[i],b=list[j];if(a.point[0]>w+40||b.point[0]>w+40||a.point[1]<-40||b.point[1]<-40)continue;
    let dx=b.point[0]-a.point[0],dy=b.point[1]-a.point[1],distance=Math.hypot(dx,dy),minimum=(a.p.size+b.p.size+9)*(a.p.depth===b.p.depth?1.08:.89);
    if(distance>=minimum)continue;if(distance<.1){dx=Math.cos(a.p.phase);dy=Math.sin(a.p.phase);distance=1;}
    const shift=Math.min(7,(minimum-distance)*.28)*separation,ox=dx/distance*shift,oy=dy/distance*shift;a.point[0]-=ox;a.point[1]-=oy;b.point[0]+=ox;b.point[1]+=oy;
  }
  return list;
 }
 function render(time,view){
  if(destroyed)return;lastTime=time;lastView=view;const next=`${view.width}/${view.height}`;if(next!==key){key=next;measure(view);}g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
  const takeover=time>=TAKEOVER_AT&&fontsReady&&ready;
  // Source-over alpha crossfades leave a translucent hole in the ink. Both
  // surfaces are opaque; exactly one is visible in this same render frame.
  canvas.hidden=time<3850||takeover;delivered.style.visibility=takeover?'visible':'hidden';delivered.style.opacity='1';delivered.setAttribute('aria-hidden',String(!takeover));
  Object.assign(canvas.dataset,{returning:time>=3850&&time<4650?'true':'false',morph:pr(time,4650,SETTLED_AT).toFixed(4),textOpacity:takeover?'1':'0',birdCount:String(pieces.length),fontSource:'same DOM baseline and computed font',fontsReady:String(fontsReady),handoff:takeover?'opaque-dom':'canvas',time:String(time)});
  if(canvas.hidden||!ready)return;
  if(time>=SETTLED_AT){g.drawImage(mask,0,0,w,h);canvas.dataset.visibleBirds='0';return;}
  const list=layout(time);let visible=0,nearest=Infinity;
  for(const item of [...list].sort((a,b)=>b.p.depth-a.p.depth)){
    const {p,point,morph}=item,angle=(Math.sin(p.phase+time/(980+p.id*9))*.24-.14)*(1-morph),fold=ease(pr(morph,.05,.68)),alpha=1-ease(pr(morph,.3,.79));
    if(point[0]>-25&&point[0]<w+25&&point[1]>-25&&point[1]<h+25&&alpha>.1)visible++;
    drawSwallow2D(g,{x:point[0],y:point[1],angle,size:p.size,time,seed:p.id+71,fold,alpha:alpha*[1,.88,.71][p.depth],ink:INK,shade:'#8aa0a1',reducedMotion});
    const inkAlpha=ease(pr(morph,.3,.82));if(inkAlpha>0){g.save();g.globalAlpha=inkAlpha;g.translate(point[0],point[1]);g.rotate(angle);g.scale(mix(.09,1,ease(pr(morph,.22,.91))),mix(.24,1,ease(pr(morph,.26,.91))));g.drawImage(mask,p.left*dpr,p.top*dpr,p.width*dpr,p.height*dpr,-p.width/2,-p.height/2,p.width,p.height);g.restore();}
  }
  for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++)if(list[i].p.depth===list[j].p.depth)nearest=Math.min(nearest,Math.hypot(list[i].point[0]-list[j].point[0],list[i].point[1]-list[j].point[1]));
  canvas.dataset.visibleBirds=String(visible);canvas.dataset.nearestSameDepth=nearest.toFixed(2);
 }
 return{render,measure,destroy(){destroyed=true;canvas.remove();}};
}
