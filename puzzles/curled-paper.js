const clamp = (n, a = 0, b = 1) => Math.min(b, Math.max(a, Number(n) || 0));
const smooth = n => {const v = clamp(n);return v * v * (3 - 2 * v);};
const RAD = Math.PI / 180;
const COLUMNS = 12, ROWS = 28, SIDE = 14;

function normalize(v) {
  const length = Math.hypot(...v) || 1;
  return v.map(n => n / length);
}
function normal(a, b, c) {
  const u = [b.x-a.x,b.y-a.y,b.z-a.z], v = [c.x-a.x,c.y-a.y,c.z-a.z];
  return normalize([u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]);
}
function expandedTriangle(points, amount) {
  const [a,b,c]=points;
  const winding=Math.sign((b.sx-a.sx)*(c.sy-a.sy)-(b.sy-a.sy)*(c.sx-a.sx))||1;
  const normals=points.map((point,index)=>{
    const next=points[(index+1)%3],dx=next.sx-point.sx,dy=next.sy-point.sy;
    const length=Math.hypot(dx,dy)||1;
    return [winding*dy/length,-winding*dx/length];
  });
  return points.map((point,index)=>{
    const before=normals[(index+2)%3],after=normals[index];
    const denominator=Math.max(.001,1+before[0]*after[0]+before[1]*after[1]);
    const dx=(before[0]+after[0])*amount/denominator;
    const dy=(before[1]+after[1])*amount/denominator;
    const limit=Math.min(1,8/(Math.hypot(dx,dy)||1));
    return [point.sx+dx*limit,point.sy+dy*limit];
  });
}
function path(ctx, points) {
  ctx.beginPath();ctx.moveTo(points[0][0],points[0][1]);
  for(let i=1;i<points.length;i++)ctx.lineTo(points[i][0],points[i][1]);
  ctx.closePath();
}

/**
 * One continuous, top-anchored paper surface. The host is the flat paper's box.
 * A 12 × 28 projected grid samples ONE Chinese print; back faces carry no text.
 * No RAF or easing delay lives here: render follows the interaction immediately.
 */
export function mountCurledPaper(host, options = {}) {
  const doc=host.ownerDocument;
  const cleanPrint=options.printStyle==='clean';
  const canvas=doc.createElement('canvas');canvas.className='curled-paper-canvas';
  canvas.setAttribute('aria-hidden','true');
  Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',userSelect:'none',left:`-${SIDE}px`,zIndex:'2'});
  host.append(canvas);
  const ctx=canvas.getContext('2d',{alpha:true});
  const texture=doc.createElement('canvas'),ink=texture.getContext('2d',{alpha:false});
  let width=0,height=0,dpr=1,up=56,destroyed=false;
  let last={progress:0,grabX:.82,reducedMotion:Boolean(options.reducedMotion),settling:0};

  function printTexture() {
    texture.width=Math.ceil(width*dpr);texture.height=Math.ceil(height*dpr);
    ink.setTransform(dpr,0,0,dpr,0,0);
    ink.fillStyle=options.background||(cleanPrint?'#26D7B3':'#F6E5AF');ink.fillRect(0,0,width,height);
    if(cleanPrint){
      ink.setLineDash([]);ink.strokeStyle='rgba(184,202,212,.45)';ink.lineWidth=.45;
      ink.strokeRect(.5,.5,width-1,height-1);
      ink.textAlign='center';ink.textBaseline='middle';
      ink.fillStyle=options.color||'#123D4A';
      ink.font=`600 ${Math.min(24,height*.29)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ink.fillText(String(options.title||''),width/2,height*.43,width-32);
      ink.fillStyle=options.artistColor||options.color||'#123D4A';
      ink.font=`400 ${Math.min(11,height*.135)}px "PingFang SC","Microsoft YaHei",sans-serif`;
      ink.fillText(String(options.artist||''),width/2,height*.72,width-32);
      return;
    }
    // Very faint fibres are part of the one printed texture, not mesh outlines.
    ink.strokeStyle='rgba(140,110,55,.035)';ink.lineWidth=.6;
    for(let i=0;i<23;i++){
      const x=(i*47.31)%width,y=(i*31.17)%height;
      ink.beginPath();ink.moveTo(x,y);ink.lineTo(Math.min(width,x+9+(i%5)*3),y+.5);ink.stroke();
    }
    ink.strokeStyle='rgba(151,111,55,.32)';ink.lineWidth=.65;ink.strokeRect(.5,.5,width-1,height-1);
    ink.strokeStyle='rgba(169,109,67,.22)';ink.setLineDash([2.2,2.8]);ink.strokeRect(7,7,width-14,height-14);ink.setLineDash([]);
    ink.fillStyle=options.color||'#D94A31';ink.fillRect(width/2-11,height*.205,22,2);
    ink.textAlign='center';ink.textBaseline='middle';
    ink.font=`500 ${Math.min(21,height*.267)}px "STKaiti","KaiTi","PingFang SC","Microsoft YaHei",sans-serif`;
    ink.fillText(String(options.title||''),width/2,height*.465,width-30);
    ink.font=`${Math.max(8,Math.min(9.5,height*.108))}px Georgia,"Times New Roman",serif`;
    ink.fillStyle='#866B49';ink.fillText(String(options.artist||''),width/2,height*.735,width-26);
  }

  function resize() {
    if(destroyed)return false;
    const w=host.clientWidth,h=host.clientHeight;
    // Dialog contents may be mounted before showModal(); never make a 0px print.
    if(w<2||h<2)return false;
    const ratio=Math.min(doc.defaultView?.devicePixelRatio||1,2);
    if(w===width&&h===height&&ratio===dpr)return true;
    width=w;height=h;dpr=ratio;up=Math.ceil(height*.64);
    const canvasW=width+SIDE*2,canvasH=height+up+12;
    canvas.width=Math.ceil(canvasW*dpr);canvas.height=Math.ceil(canvasH*dpr);
    canvas.style.top=`-${up}px`;canvas.style.width=`${canvasW}px`;canvas.style.height=`${canvasH}px`;
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.imageSmoothingEnabled=true;
    printTexture();return true;
  }

  function surface(progress,grabX,settling) {
    // A short finger movement should visibly lift the edge immediately.
    progress=1-Math.pow(1-progress,1.4);
    const grid=[],focal=1000,step=height/ROWS;
    for(let col=0;col<=COLUMNS;col++) {
      const u=col/COLUMNS;
      const proximity=Math.exp(-Math.pow((u-grabX)/.31,2));
      const local=clamp(progress+Math.sin(Math.PI*progress)*.095*(proximity-.38));
      const front=1-(.16+.84*smooth(local/.8));
      const base=108*smooth((local-.30)/.70);
      const lip=150*(1-Math.exp(-local/.045))*Math.pow(1-local,.55)+31*local;
      let y=0,z=0;
      const column=[];
      for(let row=0;row<=ROWS;row++) {
        const v=row/ROWS;
        if(row) {
          const s=(row-.5)/ROWS;
          const rolled=Math.pow(clamp((s-front)/(1-front)),2);
          const corner=112*Math.pow(smooth((u-.76)/.24),1.4)*smooth((s-.865)/.135)*(1-smooth(progress/.085));
          const rebound=clamp(settling,-1,1)*1.2*Math.sin(Math.PI*s)*(.35+.65*progress);
          const angle=(base+lip*rolled+corner+rebound)*RAD;
          y+=Math.cos(angle)*step;z+=Math.sin(angle)*step;
        }
        const lateral=(u-grabX)*Math.sin(Math.PI*progress)*v*v*2.2;
        const x=u*width+lateral,scale=focal/(focal-z);
        column.push({x,y,z,u:u*width,v:v*height,
          sx:SIDE+width/2+(x-width/2)*scale,sy:up+y*scale});
      }
      grid.push(column);
    }
    return grid;
  }

  function mapTriangle(points) {
    const [a,b,c]=points;
    const det=a.u*(b.v-c.v)+b.u*(c.v-a.v)+c.u*(a.v-b.v);
    if(Math.abs(det)<.00001)return;
    const A=(a.sx*(b.v-c.v)+b.sx*(c.v-a.v)+c.sx*(a.v-b.v))/det;
    const C=(a.sx*(c.u-b.u)+b.sx*(a.u-c.u)+c.sx*(b.u-a.u))/det;
    const E=(a.sx*(b.u*c.v-c.u*b.v)+b.sx*(c.u*a.v-a.u*c.v)+c.sx*(a.u*b.v-b.u*a.v))/det;
    const B=(a.sy*(b.v-c.v)+b.sy*(c.v-a.v)+c.sy*(a.v-b.v))/det;
    const D=(a.sy*(c.u-b.u)+b.sy*(a.u-c.u)+c.sy*(b.u-a.u))/det;
    const F=(a.sy*(b.u*c.v-c.u*b.v)+b.sy*(c.u*a.v-a.u*c.v)+c.sy*(a.u*b.v-b.u*a.v))/det;
    ctx.transform(A,B,C,D,E,F);ctx.drawImage(texture,0,0,width,height);
  }

  function render(next = {}) {
    if(destroyed)return;
    last={...last,...next,progress:clamp(next.progress??last.progress),grabX:clamp(next.grabX??last.grabX)};
    if(!resize())return;
    const p=last.progress;
    const grid=surface(p,last.grabX,typeof last.settling==='number'?last.settling:0);
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width+SIDE*2,height+up+12);
    const triangles=[];
    for(let col=0;col<COLUMNS;col++)for(let row=0;row<ROWS;row++) {
      const a=grid[col][row],b=grid[col+1][row],c=grid[col+1][row+1],d=grid[col][row+1];
      for(const points of [[a,b,c],[a,c,d]]) {
        const [q,r,s]=points;
        const area=(r.sx-q.sx)*(s.sy-q.sy)-(r.sy-q.sy)*(s.sx-q.sx);
        if(Math.abs(area)<.0002)continue;
        const n=normal(q,r,s);
        triangles.push({points,front:area>0,depth:(q.z+r.z+s.z)/3,shade:Math.abs(n[2])});
      }
    }
    triangles.sort((a,b)=>a.depth-b.depth);
    const minY=Math.min(...grid.flat().map(point=>point.sy));
    const maxY=Math.max(...grid.flat().map(point=>point.sy));
    // One continuous material gradient avoids per-triangle stripes on white backs.
    const backMaterial=ctx.createLinearGradient(0,minY,0,Math.max(minY+1,maxY));
    backMaterial.addColorStop(0,cleanPrint?(options.backColor||'#FFFFFF'):'#FFFDF4');
    backMaterial.addColorStop(.62,cleanPrint?'#FAFCFD':'#FBFAF1');
    backMaterial.addColorStop(1,cleanPrint?'#F3F8FA':'#F5F4EB');
    // A fine, local cast shadow stays on the underlying card, not on the sky above.
    ctx.save();ctx.beginPath();ctx.rect(SIDE,up,width,height+8);ctx.clip();
    const boundary=[...grid.map(column=>column[0]),...grid[COLUMNS].slice(1),...grid.slice(0,-1).reverse().map(column=>column[ROWS]),...grid[0].slice(1,-1).reverse()];
    path(ctx,boundary.map(point=>[point.sx+.045*point.z,point.sy+.11*point.z+1]));
    ctx.fillStyle=cleanPrint?`rgba(24,77,108,${.035*(1-p)})`:`rgba(42,44,40,${.045*(1-p)})`;
    ctx.shadowColor=cleanPrint?`rgba(24,77,108,${.09*(1-p*.8)})`:`rgba(38,44,45,${.15*(1-p*.8)})`;
    ctx.shadowBlur=2+p*6;ctx.shadowOffsetY=1+p*2;ctx.fill();ctx.restore();
    // Union the unexpanded projected faces before hiding their internal seams.
    // Consistent winding keeps overlapping folds filled without allowing the
    // expanded triangles' acute corners to protrude beyond the real silhouette.
    ctx.save();ctx.beginPath();
    for(const triangle of triangles){
      const [a,b,c]=triangle.front?triangle.points:[triangle.points[0],triangle.points[2],triangle.points[1]];
      ctx.moveTo(a.sx,a.sy);ctx.lineTo(b.sx,b.sy);ctx.lineTo(c.sx,c.sy);ctx.closePath();
    }
    ctx.clip('nonzero');
    let frontFaces=0,backFaces=0;
    for(const triangle of triangles) {
      const expanded=expandedTriangle(triangle.points,triangle.front?.45:.9);
      ctx.save();path(ctx,expanded);ctx.clip();
      if(triangle.front) {mapTriangle(triangle.points);frontFaces++;}
      else {ctx.fillStyle=backMaterial;ctx.fillRect(0,0,width+SIDE*2,height+up+12);backFaces++;}
      ctx.restore();
      // The shade follows the surface normal; there are no drawn internal seams.
      const alpha=triangle.front?(1-triangle.shade)*(cleanPrint?.065:.115):0;
      if(alpha>.002){ctx.save();path(ctx,expanded);ctx.fillStyle=`rgba(${cleanPrint?'25,89,135':triangle.front?'100,78,44':'104,119,127'},${alpha})`;ctx.fill();ctx.restore();}
    }
    ctx.restore();
    // Only the four physical edges are outlined. No diagonal or strip lines.
    ctx.save();ctx.strokeStyle=cleanPrint?'rgba(184,202,212,.45)':'rgba(141,144,127,.38)';ctx.lineWidth=cleanPrint?.45:.55;
    path(ctx,boundary.map(point=>[point.sx,point.sy]));ctx.stroke();ctx.restore();
    const all=grid.flat();
    canvas.dataset.progress=p.toFixed(4);canvas.dataset.grabX=last.grabX.toFixed(3);
    canvas.dataset.frontFaces=String(frontFaces);canvas.dataset.backFaces=String(backFaces);
    canvas.dataset.meshColumns=String(COLUMNS);canvas.dataset.meshRows=String(ROWS);
    canvas.dataset.minY=Math.min(...all.map(point=>point.sy-up)).toFixed(2);
    canvas.dataset.maxY=Math.max(...all.map(point=>point.sy-up)).toFixed(2);
    canvas.dataset.maxUpwardExtent=String(up);
  }
  const observer=new ResizeObserver(()=>render());observer.observe(host);
  render();
  doc.fonts?.ready.then(()=>{if(!destroyed&&width>0){printTexture();render();}});
  return {render,resize(){if(resize())render();},get maxUpwardExtent(){return up;},
    destroy(){if(destroyed)return;destroyed=true;observer.disconnect();canvas.remove();texture.width=texture.height=0;}};
}
