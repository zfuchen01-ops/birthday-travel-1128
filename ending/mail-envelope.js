/** A real layered pocket: map stays between the backing and opaque front. */
export function mountMailEnvelope(host){
 const back=document.createElement('canvas'),front=document.createElement('canvas');
 for(const [c,z] of [[back,2],[front,4]]){c.className='mail-envelope-layer';c.setAttribute('aria-hidden','true');Object.assign(c.style,{position:'absolute',inset:'0',pointerEvents:'none',zIndex:String(z)});host.append(c);}
 const contexts=[back.getContext('2d'),front.getContext('2d')];let key='',width=0,height=0;
 function render({visible=false,w,h,center=[0,0,0],project,turn=0,rotate=p=>p,view}){
  if(key!==`${view.width}/${view.height}`){key=`${view.width}/${view.height}`;width=view.width;height=view.height;const dpr=Math.min(2,devicePixelRatio||1);[back,front].forEach((c,i)=>{c.width=width*dpr;c.height=height*dpr;c.style.width=width+'px';c.style.height=height+'px';contexts[i].setTransform(dpr,0,0,dpr,0,0);});}
  contexts.forEach(c=>c.clearRect(0,0,width,height));back.hidden=front.hidden=!visible;if(!visible)return;
  const at=(x,y,z=0)=>project(rotate([x,y,z]).map((v,i)=>v+center[i]));
  function polygon(ctx,pts,color,stroke='#89948c'){
   const p=pts.map(v=>at(...v));ctx.beginPath();p.forEach((v,i)=>ctx[i?'lineTo':'moveTo'](v[0],v[1]));ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.strokeStyle=stroke;ctx.lineWidth=.55;ctx.stroke();return p;
  }
  const [bc,fc]=contexts,L=-w/2,R=w/2,T=h/2,B=-h/2;
  polygon(bc,[[L,T,0],[R,T,0],[R,B,0],[L,B,0]],'#eee8d7');
  polygon(bc,[[L+2,T-2,.2],[R-2,T-2,.2],[R-4,B+3,.2],[L+4,B+3,.2]],'#cfd9d3','#aebbb2');
  // The flap turns about the shared top seam; it is never a swapped picture.
  const angle=turn*Math.PI,tipY=T+Math.cos(angle)*h*.65,tipZ=Math.sin(angle)*h*.65+1.2;
  const flapCtx=turn<.5?bc:fc;
  if(turn<.5)polygon(flapCtx,[[L,T,1],[R,T,1],[0,tipY,tipZ]],'#faf6e9');
  // Front is a pocket, leaving a narrow dark mouth above its edge.
  polygon(fc,[[L,T-4,2],[0,T-h*.13,2],[R,T-4,2],[R,B,2],[L,B,2]],'#faf5e5');
  polygon(fc,[[L,T-4,2.1],[0,-h*.12,2.1],[L,B,2.1]],'#f0ead9','#d4d0bd');
  polygon(fc,[[R,T-4,2.1],[0,-h*.12,2.1],[R,B,2.1]],'#eee9d9','#d4d0bd');
  polygon(fc,[[L,B,2.3],[0,h*.02,2.3],[R,B,2.3]],'#f7f0df','#d4d0bd');
  if(turn>=.5)polygon(flapCtx,[[L,T,3],[R,T,3],[0,tipY,tipZ+3]],'#fff9ea','#aeb5a4');
  // Printed marks inherit the SAME projective plane as pocket, birds and clocks.
  const a=at(-w*.33,-h*.06,3.4),b=at(w*.33,-h*.06,3.4),d=at(-w*.33,-h*.28,3.4);
  const vx=[(b[0]-a[0])/(w*.66),(b[1]-a[1])/(w*.66)],vy=[(d[0]-a[0])/(h*.22),(d[1]-a[1])/(h*.22)];
  fc.save();fc.transform(vx[0],vx[1],vy[0],vy[1],a[0],a[1]);fc.fillStyle='#557177';fc.font=`${w*.058}px "PingFang SC",sans-serif`;fc.fillText('风里 · 回声 · 花开',0,h*.17);fc.restore();
  front.dataset.print='风里 · 回声 · 花开';
  front.dataset.sealed=String(turn>=.999);front.dataset.corners=JSON.stringify([[L,T],[R,T],[R,B],[L,B]].map(p=>at(...p,2)));
 }
 return{render,destroy(){back.remove();front.remove();}};
}
