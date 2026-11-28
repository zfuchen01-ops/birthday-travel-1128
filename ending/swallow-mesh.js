const sub=(a,b)=>a.map((v,i)=>v-b[i]);const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];const norm=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
/** Local mesh vertices, independent articulated wings and a slender volume. */
export function drawSwallowMesh(ctx,{position,forward,size,phase,bank=0,alpha=1,project,ghost=false,paper=false}){
 const f=norm(forward),r=norm(cross(f,[0,0,1])),n=norm(cross(r,f)),c=Math.cos(bank),s=Math.sin(bank);
 const right=r.map((v,i)=>v*c+n[i]*s),up=n.map((v,i)=>v*c-r[i]*s);
 const world=p=>position.map((v,i)=>v+size*(right[i]*p[0]+f[i]*p[1]+up[i]*(p[2]||0)));
 const polys=[];
 const poly=(p,kind='body')=>{const q=p.map(world),normal=norm(cross(sub(q[1],q[0]),sub(q[2],q[0]))),light=Math.max(0,normal[0]*-.3+normal[1]*.56+normal[2]*.77);const clipped=project.clip?project.clip(q):q;if(clipped.length>=3)polys.push({q:clipped.map(project),light,kind});};
 // 8-sided tapered oval body: flank/belly/top change visibly in a bank.
 const rings=[[-24,.8],[-12,3.5],[4,4.4],[19,3.4],[29,.4]];
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<8;k++){
  const v=(j,k)=>{const [y,r]=rings[j],a=k/8*Math.PI*2;return[Math.cos(a)*r,y,Math.sin(a)*r*.8];};
  poly([v(j,k),v(j,k+1),v(j+1,k+1),v(j+1,k)]);
 }
 for(const side of [-1,1]){
  const flap=Math.sin(phase+side*.13),lag=Math.sin(phase-.55+side*.13),z=flap*19,tipZ=lag*38;
  const vertices=[[side*3,12,0],[side*23,15,z],[side*58,-9,tipZ],[side*30,-5,z*.65],[side*12,-12,1],[side*3,-8,0]];
  // A handful of smooth broad wing faces; .45-unit edge is real paper-thin depth.
  poly([vertices[0],vertices[1],vertices[3],vertices[4],vertices[5]],'wing');poly([vertices[1],vertices[2],vertices[3]],'wing');
  const lower=vertices.map(p=>[p[0],p[1],p[2]-.45]);poly([...lower].reverse(),'under');
  for(let i=0;i<vertices.length;i++)poly([vertices[i],lower[i],lower[(i+1)%vertices.length],vertices[(i+1)%vertices.length]],'edge');
  poly([[side*.8,-19,0],[side*10,-49,-2],[side*2,-33,1],[0,-26,1]],'tail');
 }
 polys.sort((a,b)=>a.q.reduce((s,p)=>s+p[2],0)/a.q.length-b.q.reduce((s,p)=>s+p[2],0)/b.q.length);
 ctx.save();ctx.globalAlpha=alpha;ctx.lineJoin='round';
 // One combined glow per bird, not a blurred offscreen layer per mesh face.
 if(!ghost&&!paper){const glow=new Path2D();for(const{q}of polys){q.forEach((p,i)=>glow[i?'lineTo':'moveTo'](p[0],p[1]));glow.closePath();}ctx.fillStyle='#c4dcff';ctx.shadowColor='#abcaff';ctx.shadowBlur=3;ctx.globalAlpha=alpha*.24;ctx.fill(glow);ctx.globalAlpha=alpha;}
 ctx.shadowBlur=0;
 for(const {q,light,kind}of polys){ctx.beginPath();q.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](p[0],p[1]));ctx.closePath();const shade=kind==='edge'?170:kind==='under'?190+35*light:216+38*light;ctx.fillStyle=ghost?'#d3e4ff':paper?`rgb(${Math.min(255,shade+9)|0},${Math.min(252,shade+7)|0},${Math.min(240,shade-4)|0})`:`rgb(${shade|0},${Math.min(255,shade+9)|0},255)`;ctx.fill();if(paper&&['wing','under','tail'].includes(kind)){ctx.strokeStyle='#7c887b66';ctx.lineWidth=.6;ctx.stroke();if(q.length>3){ctx.beginPath();ctx.moveTo(q[0][0],q[0][1]);ctx.lineTo(q[2][0],q[2][1]);ctx.strokeStyle='#b2b49c66';ctx.lineWidth=.7;ctx.stroke();}}}
 ctx.restore();return polys.length;
}
