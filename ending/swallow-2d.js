// One illustrated silhouette for the near fly-by, travelling flock and returning ink birds.
// Depth belongs to the paths and camera, never to polygonal wing/body surfaces.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const noise=n=>{const v=Math.sin(n*127.17+42.6)*43758.54;return v-Math.floor(v);};
const smooth=t=>t*t*(3-2*t);
let fibre;const patterns=new WeakMap();
function paperTexture(){
  if(fibre)return fibre;
  fibre=document.createElement('canvas');fibre.width=fibre.height=96;const c=fibre.getContext('2d');
  for(let i=0;i<180;i++){const x=noise(i+4)*96,y=noise(i+600)*96;c.strokeStyle=i%3?'#27404b0b':'#fffdf416';c.lineWidth=.45;c.beginPath();c.moveTo(x,y);c.lineTo(x+.6+noise(i+80)*2,y-.3);c.stroke();}
  return fibre;
}
export function drawSwallow2D(g,{x=0,y=0,size=12,angle=0,time=0,seed=0,ink='#fffbed',shade='#627885',fold=0,alpha=1,pose={},reducedMotion=false}={}){
  if(alpha<=0||size<=0)return{glide:0,flap:0,span:0};
  const phase=noise(seed+1)*Math.PI*2,beat=360+noise(seed+18)*250;
  const cycle=(time+noise(seed+39)*4500)%(2600+noise(seed+29)*1700);
  const glide=smooth(clamp((cycle-1200)/240))*(1-smooth(clamp((cycle-2070)/300)));
  const motion=(reducedMotion?.30:1)*(1-.91*glide),root=Math.sin(time/beat*Math.PI*2+phase)*motion;
  const tip=Math.sin(time/beat*Math.PI*2+phase-.66)*motion,tail=Math.sin(time/beat*Math.PI*2+phase-1.18)*.026*(1-.5*glide);
  const spread=(.82+.17*root)*(1-.93*fold),tipY=.22+.42*tip,shoulder=-.12+.065*root;
  const side=clamp(pose.side||0),backView=clamp(pose.back||0),sideSign=pose.sideSign||1;
  const bank=.055*Math.sin(time/(940+noise(seed+58)*500)+phase)*(1-fold),tailFork=.16*(1-.78*fold);
  g.save();g.globalAlpha=alpha;g.translate(x,y);g.rotate(angle+bank);g.scale(size,size);
  // Interpolate drawn anatomical landmarks, not a flattened/rotated sprite:
  // side view has a visible beak/chest, offset wing roots and overlapping wings;
  // dorsal view has swept shoulders; ventral view retains the open belly.
  const contour=new Path2D(),headX=side*.13*sideSign,headY=-.38-side*.10,bodyWidth=.058+side*.022;
  const wing=(sign,reverse=false)=>{
    const far=sign===sideSign,span=spread*(1-side*(far?.67:.12)),rootY=shoulder+(far?-1:1)*side*.10-backView*.055;
    const tip=tipY*(1-side*.32)-(far?.31:.16)*side-backView*.12;
    if(!reverse){contour.bezierCurveTo(sign*.29,rootY-.14,sign*span*.68,tip-.16,sign*span,tip);contour.bezierCurveTo(sign*span*.66,tip+.015,sign*.27,.19,sign*bodyWidth,.16);}
    else{contour.bezierCurveTo(sign*.27,.19,sign*span*.66,tip+.015,sign*span,tip);contour.bezierCurveTo(sign*span*.68,tip-.16,sign*.29,rootY-.14,sign*.08,rootY);}
  };
  contour.moveTo(headX,headY);contour.bezierCurveTo(headX+.044,-.36-side*.08,.065+side*.025,-.23,.08,shoulder);wing(1);
  contour.bezierCurveTo(bodyWidth,.25,.055+tail,.38,tailFork+tail+side*.09,.72);contour.quadraticCurveTo(.045+tail,.57,tail+side*.03,.405);
  contour.quadraticCurveTo(-.045+tail,.57,-tailFork+tail+side*.03,.72);contour.bezierCurveTo(-.055+tail,.38,-bodyWidth,.25,-bodyWidth,.16);wing(-1,true);
  contour.bezierCurveTo(-.065,-.23,headX-.044,-.36-side*.08,headX,headY);contour.closePath();g.fillStyle=ink;g.fill(contour);
  // A quiet ink edge and a curved under-wing wash; no facets, joints or specular lighting.
  g.save();g.clip(contour);g.fillStyle=shade;g.globalAlpha=alpha*(.035+backView*.035);g.beginPath();g.moveTo(-.035,-.28);g.bezierCurveTo(.095,.02,.09,.35,tailFork+tail,.72);g.quadraticCurveTo(.03,.58,.015,.37);g.quadraticCurveTo(-.015,.12,-.035,-.28);g.fill();
  if(size>=9){g.globalAlpha=alpha;g.scale(1/size,1/size);if(!patterns.has(g))patterns.set(g,g.createPattern(paperTexture(),'repeat'));g.fillStyle=patterns.get(g);g.fillRect(-size,-size,size*2,size*2);}
  g.restore();g.globalAlpha=alpha*.13;g.strokeStyle=shade;g.lineWidth=Math.min(.012,.45/size);g.stroke(contour);g.restore();
  return{glide,flap:root,span:spread*size*(2-side*.79),pose:side>.6?'side':backView>.5?'back':'belly'};
}
