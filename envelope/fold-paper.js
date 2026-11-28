import {paperFold,stopPaperSound} from '../sound/paper-sound.js';
import {PAPER_WIDTH as W,PAPER_HEIGHT as H,PAPER_ASSETS,canonicalToPaper} from './map-space.js';
const clamp=n=>Math.max(0,Math.min(1,Number(n)||0));
const smooth=n=>{const t=clamp(n);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
const attr=v=>String(v).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;');
const STAGES=['A','B','C','D','E','F'];
export const FOLD_STAGE_PROGRESS=Object.freeze({A:0,B:.13,C:.37,D:.57,E:.8,F:1});
// Each hinge is expressed in the flat, already-folded coordinates left by the
// previous operation. Clipping in that space splits the ONE original sheet;
// every resulting polygon retains continuous original material UV coordinates.
const FOLDS=[
 {name:'diagonal-bottom',a:[0,510],b:[900,355],side:1,angle:180},
 {name:'large-left',a:[325,-50],b:[385,700],side:1,angle:180},
 {name:'lower-up',a:[-60,510],b:[540,440],side:1,angle:180},
 {name:'right-in',a:[670,-50],b:[590,480],side:-1,angle:180},
 {name:'short-top',a:[350,190],b:[720,330],side:-1,angle:-145},
];
const PRESENTATION=[[0,0,0],[5,-3,-1],[13,-60,-28],[7,-14,-12],[10,-20,25],[7,-9,40]];
const signed=(p,a,b)=>(b[0]-a[0])*(p.y-a[1])-(b[1]-a[1])*(p.x-a[0]);
function clip(vertices,a,b,side){
 const out=[];
 for(let i=0;i<vertices.length;i++){
  const p=vertices[i],q=vertices[(i+1)%vertices.length],d=signed(p,a,b)*side,e=signed(q,a,b)*side;
  if(d>=-1e-7)out.push({...p});
  if((d>1e-7&&e<-1e-7)||(d<-1e-7&&e>1e-7)){const t=d/(d-e);out.push({x:mix(p.x,q.x,t),y:mix(p.y,q.y,t),u:mix(p.u,q.u,t),v:mix(p.v,q.v,t)});}
 }
 return out.filter((p,i)=>!i||Math.hypot(p.x-out[i-1].x,p.y-out[i-1].y)>1e-5);
}
function area(v){return v.reduce((sum,p,i)=>{const q=v[(i+1)%v.length];return sum+p.x*q.y-q.x*p.y;},0)/2;}
function reflect(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],t=((p.x-a[0])*dx+(p.y-a[1])*dy)/(dx*dx+dy*dy);return{...p,x:2*(a[0]+t*dx)-p.x,y:2*(a[1]+t*dy)-p.y};}
function topology(){
 let panels=[{vertices:[[0,0],[W,0],[W,H],[0,H]].map(([x,y])=>({x,y,u:x,v:y})),moves:[]}];
 for(const fold of FOLDS){const next=[];for(const panel of panels)for(const side of [-fold.side,fold.side]){
  const vertices=clip(panel.vertices,fold.a,fold.b,side);if(vertices.length<3||Math.abs(area(vertices))<.02)continue;
  const moving=side===fold.side;next.push({vertices:moving?vertices.map(p=>reflect(p,fold.a,fold.b)):vertices,moves:[...panel.moves,moving]});
 }panels=next;}
 return panels.map((p,id)=>({id,moves:p.moves,uv:p.vertices.map(v=>({x:v.u,y:v.v}))}));
}
const PANELS=topology();
const MATERIAL_AREA=PANELS.reduce((sum,p)=>sum+Math.abs(area(p.uv)),0);
const JOINTS=new Map();for(const panel of PANELS)for(const v of panel.uv){const key=`${v.x.toFixed(4)},${v.y.toFixed(4)}`;if(!JOINTS.has(key))JOINTS.set(key,[]);JOINTS.get(key).push({index:panel.id,x:v.x,y:v.y});}
const SHARED_JOINTS=[...JOINTS.values()].filter(group=>group.length>1);
const boundsOf=points=>{const left=Math.min(...points.map(p=>p.x)),right=Math.max(...points.map(p=>p.x)),top=Math.min(...points.map(p=>p.y)),bottom=Math.max(...points.map(p=>p.y)),near=Math.max(...points.map(p=>p.z??p.depth??0)),far=Math.min(...points.map(p=>p.z??p.depth??0));return{left,right,top,bottom,width:right-left,height:bottom-top,centerX:(left+right)/2,centerY:(top+bottom)/2,near,far,centerZ:(near+far)/2};};
const identity=()=>new DOMMatrix();
const matrixCSS=m=>`matrix3d(${Array.from(m.toFloat64Array()).map(v=>Math.abs(v)<1e-12?0:v).join(',')})`;
function contains(point,vertices){for(let i=0;i<vertices.length;i++){const a=vertices[i],b=vertices[(i+1)%vertices.length],dx=b.x-a.x,dy=b.y-a.y,t=((point.x-a.x)*dx+(point.y-a.y)*dy)/(dx*dx+dy*dy);if(t>=0&&t<=1&&Math.hypot(point.x-a.x-t*dx,point.y-a.y-t*dy)<1e-5)return true;}let inside=false;for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){const a=vertices[i],b=vertices[j];if(((a.y>point.y)!==(b.y>point.y))&&point.x<(b.x-a.x)*(point.y-a.y)/(b.y-a.y)+a.x)inside=!inside;}return inside;}

/**
 * Landscape sheet, 900×660, five sequential shared-edge folds (A→F).
 * update({foldProgress:0..1,stage:'A'..'F',night,pose}); zero is a flat map.
 * projectPoint uses new paper coordinates. projectMapPoint accepts the existing
 * canonical 600×900 map coordinates and applies the same uniform reprojection.
 * pose.width means unfolded width. Actual folded footprint is centred at x/y.
 * fit only scales DOWN if the physical sheet exceeds the viewport; fit:false
 * allows a camera/flight owner to move it intentionally beyond the viewport.
 */
export function mountFoldPaper(host,options={}){
 const doc=host.ownerDocument;
 if(!doc.querySelector('link[data-fold-paper-styles]')){const link=doc.createElement('link');link.rel='stylesheet';link.href=new URL('./fold-paper.css',import.meta.url).href;link.dataset.foldPaperStyles='';doc.head.append(link);}
 const root=doc.createElement('div');root.className=`fold-paper${options.className?' '+options.className:''}`;root.setAttribute('aria-hidden','true');
 root.innerHTML='<svg class="fp-contact-shadow" aria-hidden="true"><path/></svg><div class="fp-pose"><div class="fp-sheet"></div></div>';host.append(root);
 const sheet=root.querySelector('.fp-sheet'),shadow=root.querySelector('.fp-contact-shadow'),shadowPath=shadow.querySelector('path');
 const front=options.frontImage===false?null:options.frontImage||PAPER_ASSETS.front;
 const night=options.nightImage===false?null:options.nightImage||PAPER_ASSETS.night;
 const back=options.backImage===false?null:options.backImage||PAPER_ASSETS.back;
 const image=(src,extra='')=>src?`<img class="fp-print ${extra}" src="${attr(src)}" alt="" draggable="false">`:'';
 const pieces=PANELS.map(panel=>{
  const node=doc.createElement('div');node.className='fp-piece';node.dataset.paperPanel=panel.id;node.dataset.hinges=panel.moves.map(Number).join('');
  const frontClip=`polygon(${panel.uv.map(p=>`${p.x}px ${p.y}px`).join(',')})`,backClip=`polygon(${panel.uv.map(p=>`${W-p.x}px ${p.y}px`).join(',')})`;
  node.innerHTML=`<div class="fp-face fp-front" style="clip-path:${frontClip}">${image(front)}${image(night,'fp-night-print')}${options.frontHTML?`<div class="fp-front-content">${options.frontHTML}</div>`:''}<div class="fp-shade"></div></div><div class="fp-face fp-back" style="clip-path:${backClip}">${image(back)}${options.sealHTML?`<div class="fp-back-content">${options.sealHTML}</div>`:''}${options.sealImage?`<img class="fp-seal-image" src="${attr(options.sealImage)}" alt="">`:''}<div class="fp-back-shade"></div></div>`;
  sheet.append(node);return{...panel,node,front:node.querySelector('.fp-front'),back:node.querySelector('.fp-back')};
 });
 const rect=host.getBoundingClientRect(),perspective=Number(options.perspective)||1500;
 const state={fit:options.fit!==false,foldProgress:0,foldSide:0,foldSouth:0,foldNorth:0,night:0,stage:'A',fitScale:1,pose:{x:rect.width/2,y:rect.height/2,z:0,width:Math.min(rect.width*.84,900),rotateX:0,rotateY:0,rotateZ:0,scale:1,stretchY:1,opacity:1,...options.pose}};
 root.style.perspective=`${perspective}px`;
 let destroyed=false,matrices=[],faces=[],hostRect=rect,viewport={width:rect.width,height:rect.height},modelBounds=null,screenBounds=null;
 let layoutDirty=true,lastGeometry='',revision=0;
 const pointPanels=new Map();
 const resizeObserver=new ResizeObserver(()=>{layoutDirty=true;if(matrices.length)requestAnimationFrame(()=>{if(!destroyed)commit();});});resizeObserver.observe(root);
 function projection(p){const q=perspective/Math.max(100,perspective-p.z);return{x:viewport.width/2+(p.x-viewport.width/2)*q,y:viewport.height/2+(p.y-viewport.height/2)*q,depth:p.z,q};}
 function commit(){
  if(layoutDirty){hostRect=root.getBoundingClientRect();viewport={width:hostRect.width,height:hostRect.height};layoutDirty=false;lastGeometry='';}
  root.style.opacity=state.pose.opacity;root.style.setProperty('--fp-night',state.night);
  const geometry=[state.foldProgress,state.fit,...Object.values(state.pose)].join('|');
  if(geometry===lastGeometry)return;lastGeometry=geometry;revision++;
  const progress=state.foldProgress*5,k=Math.min(4,Math.floor(progress)),fraction=smooth(progress-k),turn=PRESENTATION[k].map((v,i)=>mix(v,PRESENTATION[k+1][i],fraction));
  const amounts=FOLDS.map((_,i)=>smooth(progress-i));
  const hinges=FOLDS.map((f,i)=>{const a=amounts[i],direction=options.foldDirections?.[i]??1,z=.035*(i+1)*f.side*Math.sign(f.angle*direction);return identity().translate(f.a[0],f.a[1],z).rotateAxisAngle(f.b[0]-f.a[0],f.b[1]-f.a[1],0,f.angle*a*(options.foldDirections?.[i]??1)).translate(-f.a[0],-f.a[1],-z);});
  const models=pieces.map(piece=>{let m=identity();for(let i=0;i<FOLDS.length;i++)if(piece.moves[i])m=hinges[i].multiply(m);return m;});
  const p=state.pose,viewTurn=identity().rotateAxisAngle(1,0,0,p.rotateX+turn[0]).rotateAxisAngle(0,1,0,p.rotateY+turn[1]).rotateAxisAngle(0,0,1,p.rotateZ+turn[2]);
  const oriented=models.map(m=>viewTurn.multiply(m));
  const points=pieces.flatMap((piece,i)=>piece.uv.map(v=>oriented[i].transformPoint({x:v.x,y:v.y,z:0,w:1})));
  modelBounds=boundsOf(points);
  const rawSize=p.width/W*p.scale,fit=state.fit!==false,margin=Number(options.fitPadding)||16;
  let fitScale=1;
  const compose=size=>identity().translate(p.x,p.y,p.z).scale(size,size*p.stretchY,size).translate(-modelBounds.centerX,-modelBounds.centerY,-modelBounds.centerZ);
  const sizeAt=scale=>{const base=compose(rawSize*scale);return{base,points:points.map(point=>projection(base.transformPoint(point)))};};
  // Only shrink: this preserves the change in physical paper size while folding.
  if(fit){for(let iteration=0;iteration<3;iteration++){const at=sizeAt(fitScale),b=boundsOf(at.points),availableX=Math.max(20,Math.min(p.x-margin,viewport.width-p.x-margin)*2),availableY=Math.max(20,Math.min(p.y-margin,viewport.height-p.y-margin)*2);fitScale*=Math.min(1,(p.x-margin)/Math.max(1,p.x-b.left),(viewport.width-margin-p.x)/Math.max(1,b.right-p.x),(p.y-margin)/Math.max(1,p.y-b.top),(viewport.height-margin-p.y)/Math.max(1,b.bottom-p.y));}}
  state.fitScale=fitScale;const base=compose(rawSize*fitScale);matrices=oriented.map(m=>base.multiply(m));
  faces=pieces.map((piece,index)=>{const vertices=piece.uv.map(v=>projection(matrices[index].transformPoint({x:v.x,y:v.y,z:0,w:1})));const signedArea=area(vertices);return{index,vertices,frontFacing:signedArea>0,area:Math.abs(signedArea)};});
  screenBounds=boundsOf(faces.flatMap(face=>face.vertices));
  root.style.opacity=p.opacity;root.style.setProperty('--fp-night',state.night);
  const allProgress=amounts.reduce((a,b)=>a+b,0);
  for(let i=0;i<pieces.length;i++){
   const piece=pieces[i];piece.node.style.transform=matrixCSS(matrices[i]);
   const normal=matrices[i].transformPoint({x:0,y:0,z:1,w:0}),length=Math.hypot(normal.x,normal.y,normal.z)||1;
   const light=Math.abs(normal.z)/length,shade=Math.min(.13,(1-light)*.12);
   piece.front.style.setProperty('--fp-shade',shade);piece.back.style.setProperty('--fp-shade',.015+shade*.75);
   // A very narrow soft highlight is the visible radius of the crease, rather
   // than a fabric wave or an independent animation on each polygon.
   piece.node.style.setProperty('--fp-crease',String(Math.min(.11,amounts.some(v=>v>0&&v<1)?.11:allProgress*.012)));
  }
  shadow.setAttribute('viewBox',`0 0 ${viewport.width} ${viewport.height}`);shadowPath.setAttribute('d',faces.map(face=>{const v=area(face.vertices)<0?[...face.vertices].reverse():face.vertices;return'M'+v.map(p=>`${p.x.toFixed(3)},${(p.y+3).toFixed(3)}`).join('L')+'Z';}).join(''));
  shadow.style.opacity=String(options.shadow===false?0:.09+Math.min(.04,allProgress*.009));
  const stageIndex=Math.min(5,Math.ceil(progress-.0001));state.stage=STAGES[stageIndex];
  let maxJointGap=0;for(const joint of SHARED_JOINTS){const at=joint.map(v=>matrices[v.index].transformPoint({x:v.x,y:v.y,z:0,w:1}));for(let i=1;i<at.length;i++)maxJointGap=Math.max(maxJointGap,Math.hypot(at[i].x-at[0].x,at[i].y-at[0].y,at[i].z-at[0].z));}
  Object.assign(root.dataset,{materialArea:String(MATERIAL_AREA),maxJointGap:maxJointGap.toFixed(4),foldProgress:state.foldProgress.toFixed(5),stage:state.stage,panels:String(pieces.length),hinges:'5',fitScale:fitScale.toFixed(5),foldSide:state.foldSide.toFixed(4),foldSouth:state.foldSouth.toFixed(4),foldNorth:state.foldNorth.toFixed(4),bounds:JSON.stringify(screenBounds),modelBounds:JSON.stringify(modelBounds)});
 }
 function depthAt(p,a,b,c){const d=(b.y-c.y)*(a.x-c.x)+(c.x-b.x)*(a.y-c.y);if(Math.abs(d)<1e-7)return null;const u=((b.y-c.y)*(p.x-c.x)+(c.x-b.x)*(p.y-c.y))/d,v=((c.y-a.y)*(p.x-c.x)+(a.x-c.x)*(p.y-c.y))/d,w=1-u-v;if(Math.min(u,v,w)<-.00001)return null;return(u*a.depth*a.q+v*b.depth*b.q+w*c.depth*c.q)/(u*a.q+v*b.q+w*c.q);}
 function projectPoint(x,y,{side='front',occlusion=true}={}){
  if(destroyed||!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>W||y<0||y>H)return{x:0,y:0,depth:0,visible:false,valid:false};
  const physical={x:side==='back'?W-x:x,y},cacheKey=`${physical.x},${physical.y}`;
  let candidates=pointPanels.get(cacheKey);
  if(!candidates){candidates=pieces.filter(piece=>contains(physical,piece.uv));if(pointPanels.size<4096)pointPanels.set(cacheKey,candidates);}
  // Fold-edge points may lie on the boundary of two clipped polygons.
  if(!candidates.length){let nearest=null,distance=Infinity;for(const piece of pieces)for(const v of piece.uv){const d=Math.hypot(v.x-physical.x,v.y-physical.y);if(d<distance){distance=d;nearest=piece;}}if(nearest&&distance<.01)candidates.push(nearest);}
  if(!candidates.length)return{x:0,y:0,depth:0,visible:false,valid:false};
  const piece=candidates[0],index=piece.id,point=projection(matrices[index].transformPoint({x:physical.x,y:physical.y,z:side==='back'?-.018:.018,w:1}));
  const facing=side==='back'?!faces[index].frontFacing:faces[index].frontFacing;let covered=false;
  if(facing&&occlusion)for(const face of faces){if(face.index===index||face.area<.05)continue;for(let j=1;j<face.vertices.length-1;j++){const depth=depthAt(point,face.vertices[0],face.vertices[j],face.vertices[j+1]);if(depth!==null&&depth>point.depth+.004){covered=true;break;}}if(covered)break;}
  const sx=hostRect.width/Math.max(1,viewport.width),sy=hostRect.height/Math.max(1,viewport.height);
  return{x:hostRect.left+point.x*sx,y:hostRect.top+point.y*sy,depth:point.depth,visible:facing&&!covered&&state.pose.opacity>.01,valid:true,occluded:!facing||covered,facing,side,panel:index,physicalX:physical.x,physicalY:physical.y};
 }
 function setPose(next={},render=true){for(const key of Object.keys(state.pose))if(Number.isFinite(next[key]))state.pose[key]=next[key];state.pose.width=Math.max(.1,state.pose.width);state.pose.scale=Math.max(.001,state.pose.scale);state.pose.stretchY=Math.max(.001,state.pose.stretchY);state.pose.opacity=clamp(state.pose.opacity);if(render&&!destroyed)commit();}
 function update(next={}){
  if(destroyed)return;if('fit'in next)state.fit=Boolean(next.fit);if('night'in next)state.night=clamp(next.night);
  for(const key of ['foldSide','foldSouth','foldNorth'])if(key in next)state[key]=clamp(next[key]);
  if('foldProgress'in next)state.foldProgress=clamp(next.foldProgress);
  else if('stage'in next&&STAGES.includes(next.stage))state.foldProgress=FOLD_STAGE_PROGRESS[next.stage];
  else if(['foldSide','foldSouth','foldNorth'].some(key=>key in next))state.foldProgress=(state.foldSide+state.foldSouth+state.foldNorth)/3;
  if(next.pose)setPose(next.pose,false);paperFold(root,state.foldProgress);commit();
 }
 update(options);const ready=Promise.all([...root.querySelectorAll('img')].map(image=>image.decode().catch(()=>{})));
 return{element:root,ready,update,setPose,projectPoint,projectMapPoint:(x,y,options={})=>{const p=canonicalToPaper(x,y);if(options.side==='auto'){const front=projectPoint(p.x,p.y,{...options,side:'front'});return front.facing?front:projectPoint(W-p.x,p.y,{...options,side:'back'});}return projectPoint(p.x,p.y,options);},dimensions:{width:W,height:H,aspect:W/H},
  get revision(){return revision;},get state(){return{...state,pose:{...state.pose}};},get bounds(){return screenBounds?{...screenBounds,left:screenBounds.left+hostRect.left,right:screenBounds.right+hostRect.left,top:screenBounds.top+hostRect.top,bottom:screenBounds.bottom+hostRect.top}:null;},get modelBounds(){return modelBounds?{...modelBounds}:null;},
  destroy(){if(destroyed)return;stopPaperSound(root);destroyed=true;resizeObserver.disconnect();pointPanels.clear();root.remove();}};
}
