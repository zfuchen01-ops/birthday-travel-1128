const TAU=Math.PI*2,RAD=Math.PI/180;
const clamp=(value,min=0,max=1)=>Math.min(max,Math.max(min,Number(value)||0));
const smooth=value=>{const t=clamp(value);return t*t*(3-2*t);};
const COLORS=['#48E8C1','#17BFCD','#D70AA5','#D8F52D','#F3A433','#EC7280','#21ADD4'];
const STRIPS=12;

function random(seed){let value=seed>>>0;return()=>{value=(Math.imul(value,1664525)+1013904223)>>>0;return value/4294967296;};}
function makePapers(){
  const next=random(112811),papers=[];
  // Nineteen large edge sheets leave the entire central reading column clear.
  for(let i=0;i<19;i++){
    const side=i%2?'right':'left',row=Math.floor(i/2);
    papers.push({id:i,kind:side,x:side==='left'?-.035:1.035,y:row/9,
      width:78+next()*36,height:74+next()*34,
      rotation:(next()-.5)*48,color:COLORS[(i*3+2)%COLORS.length],
      phase:1.53+(side==='right'?2.6:0)+row*.13+next()*.32,
      curl:next()*TAU,layer:i});
  }
  // A woven canopy, not falling confetti: each sheet has a fixed home position.
  for(let row=0;row<5;row++)for(let col=0;col<7;col++){
    const id=papers.length;
    papers.push({id,kind:'top',x:(col-.15+next()*.3)/6,y:row/4,
      width:63+next()*38,height:57+next()*35,
      rotation:(next()-.5)*52,color:COLORS[(row*3+col)%COLORS.length],
      phase:1.53+col/6*2.6+row*.16+next()*.32,
      curl:next()*TAU,layer:30+row*7+col});
  }
  return papers;
}
const PAPERS=makePapers();

/** Decorative, continuous colour/white paper surfaces. It owns no click targets. */
export function mountPaperField(host,{reducedMotion=false}={}){
  const doc=host.ownerDocument,view=doc.defaultView;
  const canvas=doc.createElement('canvas');canvas.className='paper-field-canvas';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',userSelect:'none'});
  host.append(canvas);
  const ctx=canvas.getContext('2d',{alpha:true});
  const responses=[{value:0,energy:0},{value:0,energy:0}];
  let width=0,height=0,dpr=1,elapsed=0,last=0,frame=0,frames=0,lastPaint=-Infinity;
  let suspended=false,destroyed=false,celebration=-Infinity,celebratedStatic=false;
  canvas.dataset.paperCount=String(PAPERS.length);canvas.dataset.whiteFaces='0';
  canvas.dataset.wave='0';canvas.dataset.celebrating='false';canvas.dataset.paused='false';
  canvas.dataset.elapsed='0';canvas.dataset.frame='0';

  function measure(){
    if(destroyed)return false;
    const w=host.clientWidth,h=host.clientHeight;
    if(w<2||h<2)return false;
    const ratio=Math.min(view?.devicePixelRatio||1,2);
    if(w!==width||h!==height||ratio!==dpr){
      width=w;height=h;dpr=ratio;
      canvas.width=Math.ceil(width*dpr);canvas.height=Math.ceil(height*dpr);
      ctx.setTransform(dpr,0,0,dpr,0,0);
    }
    return true;
  }
  function location(paper){
    const scale=clamp(width/390,.78,1.25);
    const topHeight=126*clamp(scale,.9,1.1);
    let y=paper.kind==='top'?-8+paper.y*(topHeight-22):162+paper.y*(Math.min(710,height-65)-162);
    // The upper-right toolbar has a quiet strip; its canopy begins below it.
    if(paper.kind==='top'&&paper.x>.46)y=Math.max(103*scale,y);
    return {x:paper.x*width,y,
      width:paper.width*scale,height:paper.height*scale,topHeight};
  }
  function celebrationAt(paper,position){
    const strength=92*(.72+.28*Math.sin(paper.curl)**2);
    if(reducedMotion)return celebratedStatic?strength:0;
    const delay=Math.min(235,Math.hypot(position.x-width*.5,position.y-390)*.48);
    const time=elapsed-celebration-delay;
    if(time<0||time>1050)return 0;
    return strength*smooth(time/210)*(1-smooth((time-430)/620));
  }
  function paperSurface(paper){
    const position=location(paper),time=reducedMotion?0:elapsed;
    const wave=(1+Math.sin(paper.phase+time/2600))/2;
    let tilt=10+158*Math.pow(wave,2.5);
    let echo=0;
    for(let i=0;i<responses.length;i++){
      const proximity=Math.exp(-Math.pow((position.y-[270,430][i])/105,2));
      echo+=proximity*(responses[i].value*7+responses[i].energy*19);
    }
    tilt+=echo;
    // Turn toward a broad white back instead of overshooting into an edge-on ribbon.
    const pulse=(reducedMotion&&paper.id%3!==0)?0:celebrationAt(paper,position)/104;
    tilt+=(154+7*Math.sin(paper.curl)-tilt)*pulse;
    const curl=43+18*Math.sin(paper.curl+time/1900);
    const twist=5*Math.sin(paper.curl*.8+time/2300);
    const angle=(paper.rotation+(reducedMotion?0:3*Math.sin(paper.curl+time/3500)))*RAD;
    const c=Math.cos(angle),s=Math.sin(angle),columns=[];
    for(const side of [-1,1]){
      const points=[];let y=-position.height/2,z=0;
      for(let row=0;row<=STRIPS;row++){
        const v=row/STRIPS;
        if(row){
          const middle=(row-.5)/STRIPS;
          const bend=(tilt+curl*(middle-.45)+side*twist*middle*middle)*RAD;
          y+=Math.cos(bend)*position.height/STRIPS;
          z+=Math.sin(bend)*position.height/STRIPS;
        }
        points.push({x:side*position.width/2+side*Math.sin(Math.PI*v)*.8,y,z});
      }
      columns.push(points);
    }
    const cy=(columns[0][0].y+columns[0][STRIPS].y+columns[1][0].y+columns[1][STRIPS].y)/4;
    const cz=(columns[0][0].z+columns[0][STRIPS].z+columns[1][0].z+columns[1][STRIPS].z)/4;
    const projected=columns.map(column=>column.map(point=>{
      const y=point.y-cy,z=point.z-cz,scale=620/(620-z);
      return {x:position.x+(point.x*c-y*s)*scale,y:position.y+(point.x*s+y*c)*scale,z};
    }));
    let dx=0,dy=0;
    let all=projected.flat();
    if(paper.kind==='top'&&paper.x>.46){
      const top=Math.min(...all.map(p=>p.y)),bottom=Math.max(...all.map(p=>p.y));
      // Smaller distant sheets leave the whole toolbar clear, without clipping paper.
      const fit=Math.min(1,48*clamp(width/390,.9,1.1)/Math.max(1,bottom-top));
      projected.forEach(column=>column.forEach(point=>{point.x=position.x+(point.x-position.x)*fit;point.y=position.y+(point.y-position.y)*fit;}));
      all=projected.flat();
    }
    const left=Math.min(...all.map(p=>p.x)),right=Math.max(...all.map(p=>p.x)),bottom=Math.max(...all.map(p=>p.y));
    const edge=Math.min(32,width*.085);
    // Keep edges physical and curved; don't cut a rectangular hole through paper.
    if(paper.kind==='left'&&right>edge)dx=edge-right;
    if(paper.kind==='right'&&left<width-edge)dx=width-edge-left;
    if(paper.kind==='top'&&bottom>position.topHeight)dy=position.topHeight-bottom;
    projected.forEach(column=>column.forEach(point=>{point.x+=dx;point.y+=dy;}));
    return projected;
  }
  function polygon(points){
    ctx.beginPath();ctx.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++)ctx.lineTo(points[i].x,points[i].y);
    ctx.closePath();
  }
  function paintPaper(paper){
    const grid=paperSurface(paper),faces=[];
    let frontArea=0,backArea=0;
    for(let row=0;row<STRIPS;row++){
      const points=[grid[0][row],grid[1][row],grid[1][row+1],grid[0][row+1]];
      const area=points.reduce((sum,p,i)=>{const q=points[(i+1)%4];return sum+p.x*q.y-q.x*p.y;},0);
      const front=area>0;
      if(front)frontArea+=Math.abs(area);else backArea+=Math.abs(area);
      faces.push({points,front,depth:points.reduce((sum,p)=>sum+p.z,0)/4});
    }
    faces.sort((a,b)=>a.depth-b.depth);
    for(const face of faces){
      // Flat opaque fills plus shared vertices keep the surface free of strip lines.
      ctx.fillStyle=face.front?paper.color:'#FFFDF7';
      polygon(face.points);ctx.fill();
      ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.65;ctx.stroke();
    }
    const perimeter=[grid[0][0],...grid[1],...grid[0].slice(1).reverse()];
    polygon(perimeter);ctx.strokeStyle='rgba(80,123,125,.29)';ctx.lineWidth=.48;ctx.stroke();
    return backArea>frontArea;
  }
  function draw(){
    if(destroyed||!measure())return;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    let white=0;
    for(const paper of PAPERS)if(paintPaper(paper))white++;
    canvas.dataset.whiteFaces=String(white);canvas.dataset.paperCount=String(PAPERS.length);
    canvas.dataset.wave=((elapsed%16336)/16336).toFixed(4);
    canvas.dataset.celebrating=String(!reducedMotion&&elapsed-celebration<1300);
    canvas.dataset.elapsed=String(Math.round(elapsed));canvas.dataset.frame=String(++frames);
    lastPaint=elapsed;
  }
  function mayRun(){return!destroyed&&!suspended&&!doc.hidden&&width>0&&height>0;}
  function requestFrame(){
    canvas.dataset.paused=String(suspended||doc.hidden);
    if(!reducedMotion&&mayRun()&&!frame)frame=requestAnimationFrame(tick);
  }
  function tick(now){
    frame=0;if(!mayRun()){last=0;return;}
    const delta=last?Math.min(50,now-last):0;last=now;elapsed+=delta;
    responses.forEach(response=>response.energy*=Math.exp(-delta/460));
    if(elapsed-lastPaint>=32)draw();requestFrame();
  }
  function stop(){cancelAnimationFrame(frame);frame=0;last=0;canvas.dataset.paused='true';}
  function visibility(){if(doc.hidden)stop();else if(!suspended){draw();requestFrame();}}
  const observer=new ResizeObserver(()=>{if(measure()&&!suspended){draw();requestFrame();}});
  observer.observe(host);doc.addEventListener('visibilitychange',visibility);
  draw();requestFrame();
  return {
    respond(index,value){
      if(destroyed||!responses[index])return;
      const response=responses[index],next=clamp(value),delta=Math.abs(next-response.value);
      if(delta<.0001)return;
      response.value=next;response.energy=clamp(response.energy+delta*.85);
      if(reducedMotion&&!suspended)draw();else requestFrame();
    },
    celebrate(){
      if(destroyed)return;
      if(reducedMotion){celebratedStatic=true;if(!suspended)draw();}
      else if(elapsed-celebration>=1300){celebration=elapsed;if(!suspended)draw();requestFrame();}
    },
    suspend(){if(destroyed)return;suspended=true;stop();},
    resume(){if(destroyed)return;suspended=false;last=0;draw();requestFrame();},
    destroy(){if(destroyed)return;destroyed=true;stop();observer.disconnect();doc.removeEventListener('visibilitychange',visibility);canvas.remove();canvas.width=canvas.height=0;},
  };
}
