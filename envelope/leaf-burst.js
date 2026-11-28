const GOLD=['#e8b837','#f2cc4e','#dca729','#efc75a','#f6d66a'];
const CORAL=['#ed6439','#e64d31','#f07842','#d9482c','#ef8750'];
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const random=(a,b)=>a+Math.random()*(b-a);
const TAU=Math.PI*2;
const fan=new Path2D('M0 .36C-.13 .20-.40 .15-.55-.08C-.66-.25-.58-.43-.43-.49C-.32-.56-.18-.55-.08-.49C-.05-.43-.025-.34 0-.31C.025-.35.05-.44.08-.51C.26-.58.44-.52.55-.37C.65-.20.55-.04.43 .06C.27 .19.10 .26 0 .36Z');
const petal=new Path2D('M-.06 .47C-.29 .39-.50 .17-.47-.10C-.46-.36-.26-.52.01-.49C.32-.53.53-.24.45 .04C.38 .29.15 .45-.06 .47Z');
const flowerPetal=new Path2D('M0 .06C-.18-.02-.29-.27-.20-.47C-.13-.64.15-.64.26-.44C.35-.24.20-.02 0 .06Z');
const SPECIES={
  ginkgo:{gravity:.50,dragY:.88,dragX:.54,rise:[.16,.23],flutter:29,flip:[1.45,1.95],sway:.55,angular:4.2,friction:15,groundDrag:2.5,wind:105,bounce:.16,impactSlide:.62,mass:1},
  kapok:{gravity:.75,dragY:.60,dragX:.38,rise:[.12,.19],flutter:11,flip:[.65,1.20],sway:.30,angular:5.8,friction:30,groundDrag:3.1,wind:65,bounce:.23,impactSlide:.45,mass:1.8},
  kapokFlower:{gravity:.94,dragY:.25,dragX:.26,rise:[.08,.14],flutter:4,flip:[.25,.55],sway:.16,angular:7.5,friction:50,groundDrag:3.8,wind:38,bounce:.12,impactSlide:.33,mass:3.1},
};

/** Persistent plant field. x/y and spreadX/Y are host-local CSS pixels; optional
 * velocityX/Y add px/s to the launch. staggerMs is the delay between particles.
 * Sensors only attach after the explicit requestMotion() call; permission prompts
 * are requested there, never automatically during loading or emission.
 */
export function createLeafField(host,{reducedMotion=false}={}){
  const doc=host.ownerDocument,win=doc.defaultView;
  const reduced=Boolean(reducedMotion||win.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  const layer=doc.createElement('div');layer.className='leaf-field-layer';layer.setAttribute('aria-hidden','true');
  Object.assign(layer.style,{position:'absolute',inset:'0',zIndex:'6',pointerEvents:'none',overflow:'hidden',contain:'layout paint',paddingBottom:'max(12px, env(safe-area-inset-bottom))',boxSizing:'border-box'});
  const canvas=doc.createElement('canvas');canvas.className='leaf-field-canvas';
  Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'});layer.append(canvas);
  host.insertBefore(layer,host.querySelector(':scope > .map-label-layer'));
  const ctx=canvas.getContext('2d'),controller=new AbortController(),listen={passive:true,signal:controller.signal};
  const particles=[],sprites=new Map();
  let width=1,height=1,floor=1,dpr=1,visible=true,destroyed=false,frame=0,lastTime=0,elapsed=0,frames=0,nextId=0;
  let pointerLast=null,motionEnabled=false,motionDetected=false,motionRequest=null,motionProbe=null,probeTimer=0,lastShake=-Infinity,baselineBeta=null,screenAngle=null;
  let motionEvents=0,pointerImpulses=0,bursts=0,lastDisturbed=0,averageCost=0;
  const tilt={x:0,y:0,targetX:0,targetY:0},gravityEstimate={x:0,y:0,z:0,ready:false};
  let piles=makePiles();
  layer.dataset.reduced=String(reduced);layer.dataset.motion='not-enabled';
  function makePiles(){return[{x:random(.13,.17),w:random(.055,.075),h:random(4,6)},{x:random(.48,.52),w:random(.06,.08),h:random(5,7)},{x:random(.83,.87),w:random(.055,.075),h:random(4,6)}];}
  function mound(x){let h=0;for(const pile of piles){const u=(x/width-pile.x)/pile.w;if(Math.abs(u)<1)h=Math.max(h,pile.h*(1-u*u)**1.3);}return h;}
  const ground=(p,x=p.x)=>floor-p.size*.10-p.floorOffset-mound(x)*p.stackLevel;
  const canRun=()=>visible&&!doc.hidden&&!destroyed;
  function sprite(kind,color,back){
    const key=`${kind}-${color}-${back}`;if(sprites.has(key))return sprites.get(key);
    const image=doc.createElement('canvas');image.width=image.height=112;const c=image.getContext('2d');c.translate(56,51);c.scale(77,77);c.lineCap='round';c.lineJoin='round';
    if(kind==='ginkgo'){
      c.fillStyle=color;c.fill(fan);if(back){c.globalAlpha=.18;c.fillStyle='#fff0ba';c.fill(fan);c.globalAlpha=1;}
      c.save();c.clip(fan);c.strokeStyle=back?'#bc963b80':'#ad81206e';c.lineWidth=.011;
      for(const x of [-.47,-.37,-.27,-.17,-.09,.09,.18,.28,.38,.48]){c.beginPath();c.moveTo(0,.36);c.quadraticCurveTo(x*.55,-.02,x,-.47+Math.abs(x)*.18);c.stroke();}
      c.restore();c.strokeStyle='#b28a38';c.lineWidth=.021;c.beginPath();c.moveTo(0,.34);c.quadraticCurveTo(.03,.49,-.015,.64);c.stroke();
    }else if(kind==='kapok'){
      c.fillStyle=color;c.fill(petal);c.save();c.clip(petal);c.fillStyle=back?'#f5b37450':'#ffbf7643';c.beginPath();c.ellipse(-.13,-.20,.26,.22,-.4,0,TAU);c.fill();c.strokeStyle='#a741242f';c.lineWidth=.018;c.beginPath();c.moveTo(-.05,.43);c.quadraticCurveTo(-.13,.03,.10,-.35);c.stroke();c.restore();
    }else{
      for(let i=0;i<5;i++){c.save();c.rotate(i*TAU/5);c.fillStyle=color;c.fill(flowerPetal);c.fillStyle=i%2?'#ffb66d35':'#bb3a2330';c.beginPath();c.moveTo(0,.06);c.quadraticCurveTo(.10,-.20,.24,-.43);c.quadraticCurveTo(.31,-.18,0,.06);c.fill();c.restore();}
      c.fillStyle='#783e27';c.beginPath();c.arc(0,0,.135,0,TAU);c.fill();
      c.strokeStyle='#d99d3c';c.lineWidth=.012;
      for(let i=0;i<9;i++){const a=i*TAU/9,r=.13+(i%2)*.025;c.beginPath();c.moveTo(Math.cos(a)*.03,Math.sin(a)*.03);c.lineTo(Math.cos(a)*r,Math.sin(a)*r);c.stroke();c.fillStyle='#f6c857';c.beginPath();c.arc(Math.cos(a)*r,Math.sin(a)*r,.022,0,TAU);c.fill();}
      c.fillStyle='#4e2b20';c.beginPath();c.arc(0,0,.045,0,TAU);c.fill();
    }
    sprites.set(key,image);return image;
  }
  function wake(){if(canRun()&&!reduced&&!frame&&particles.length){lastTime=0;frame=win.requestAnimationFrame(tick);}}
  function pause(){win.cancelAnimationFrame(frame);frame=0;lastTime=0;}
  function resize(){
    if(destroyed)return;
    const rect=host.getBoundingClientRect(),oldWidth=width,oldFloor=floor;
    width=Math.max(1,host.clientWidth||rect.width);height=Math.max(1,host.clientHeight||rect.height);
    const viewport=win.visualViewport,visibleBottom=(viewport?viewport.offsetTop+viewport.height:win.innerHeight)-rect.top;
    const safeBottom=parseFloat(win.getComputedStyle(layer).paddingBottom)||12;floor=Math.max(35,Math.min(height,visibleBottom)-safeBottom-5);
    dpr=Math.min(2,win.devicePixelRatio||1);canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr);
    for(const p of particles){p.x=clamp(p.x/oldWidth*width,p.size*.58,width-p.size*.58);p.targetX=p.targetX/oldWidth*width;p.vx*=width/oldWidth;if(p.grounded)p.y=ground(p);else p.y=clamp(p.y/Math.max(1,oldFloor)*floor,p.size*.55,ground(p));}
    draw();wake();
  }
  function draw(){
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,width,height);
    let sleeping=0,grounded=0,pending=0,bounces=0,speed=0,minX=width,maxX=0,minY=height,maxY=0,sumX=0,sumY=0,visibleCount=0;
    const counts={ginkgo:0,kapok:0,kapokFlower:0};
    const ordered=[...particles].sort((a,b)=>(a.grounded?a.stackLevel:2+a.front)-(b.grounded?b.stackLevel:2+b.front));
    for(const p of ordered){
      counts[p.kind]++;if(!p.started){pending++;continue;}
      visibleCount++;sleeping+=p.sleeping?1:0;grounded+=p.grounded?1:0;bounces+=p.bounces;speed=Math.max(speed,Math.hypot(p.vx,p.vy));
      minX=Math.min(minX,p.x);maxX=Math.max(maxX,p.x);minY=Math.min(minY,p.y);maxY=Math.max(maxY,p.y);sumX+=p.x;sumY+=p.y;
      const altitude=Math.max(0,ground(p)-p.y),near=clamp(1-altitude/45,0,1);
      if(near>0){ctx.fillStyle=`rgba(3,16,51,${near*(p.kind==='kapokFlower'?.18:.11)})`;ctx.beginPath();ctx.ellipse(p.x,ground(p)+p.size*.23,p.size*.40,Math.max(1,p.size*.06),0,0,TAU);ctx.fill();}
      const flip=p.grounded?p.restFlatten:Math.cos(p.flipAmplitude*Math.sin(p.age*p.flipFrequency+p.phase));
      const extent=p.size*(p.kind==='ginkgo'?1.32:p.kind==='kapok'?1.43:1.17),image=sprite(p.kind,p.color,flip<0);
      ctx.save();ctx.translate(p.x,p.y);if(p.grounded){ctx.scale(1,flip);ctx.rotate(p.angle);}else{ctx.rotate(p.angle);ctx.scale(1,Math.sign(flip||1)*Math.max(.08,Math.abs(flip)));}ctx.drawImage(image,-extent/2,-extent/2,extent,extent);ctx.restore();
    }
    Object.assign(layer.dataset,{count:String(particles.length),ginkgo:String(counts.ginkgo),kapokPetals:String(counts.kapok),kapokFlowers:String(counts.kapokFlower),pending:String(pending),visibleCount:String(visibleCount),airborne:String(visibleCount-grounded),grounded:String(grounded),sleeping:String(sleeping),settled:String(sleeping),bounces:String(bounces),frame:String(frames),elapsed:elapsed.toFixed(1),paused:String(!canRun()),floor:floor.toFixed(1),maxSpeed:speed.toFixed(2),minX:(visibleCount?minX:0).toFixed(2),maxX:maxX.toFixed(2),minY:(visibleCount?minY:0).toFixed(2),maxY:maxY.toFixed(2),centroidX:(sumX/Math.max(1,visibleCount)).toFixed(2),centroidY:(sumY/Math.max(1,visibleCount)).toFixed(2),motionEvents:String(motionEvents),pointerImpulses:String(pointerImpulses),lastDisturbed:String(lastDisturbed),bursts:String(bursts),frameCostMs:averageCost.toFixed(3),pileCenters:piles.map(p=>(p.x*width).toFixed(1)).join(',')});
  }
  function step(dt){
    const follow=1-Math.exp(-dt*4.5);tilt.x+=(tilt.targetX-tilt.x)*follow;tilt.y+=(tilt.targetY-tilt.y)*follow;
    for(const p of particles){
      if(!p.started){if(elapsed<p.releaseAt)continue;p.started=true;}
      const s=SPECIES[p.kind],g=height*s.gravity,wind=tilt.x*s.wind;
      if(p.grounded){
        const friction=s.friction*(1+(1-p.stackLevel)*.65),force=wind*(.65+p.stackLevel*.35);
        if(p.sleeping&&Math.abs(force)<=friction+1)continue;
        p.sleeping=false;p.restAge+=dt;p.vx+=force*dt;p.vx=Math.sign(p.vx)*Math.max(0,Math.abs(p.vx)-friction*dt);p.vx*=Math.exp(-s.groundDrag*dt);p.x+=p.vx*dt;p.y=ground(p);
        const desired=p.groundAngle+clamp(p.vx/160,-.18,.18);p.omega+=((desired-p.angle)*26-p.omega*9)*dt;p.angle+=p.omega*dt;
        if(Math.abs(p.vx)<.4&&Math.abs(p.angle-p.groundAngle)<.009&&Math.abs(p.omega)<.025&&p.restAge>.35){p.sleeping=true;p.vx=p.vy=p.omega=0;p.angle=p.groundAngle;}
      }else{
        p.age+=dt;const flutter=Math.sin(p.age*2.9+p.phase)*s.flutter+Math.sin(p.age*1.3+p.phase*1.7)*s.flutter*.35;
        p.vx+=(wind*.68+flutter)*dt;p.vy+=(g+tilt.y*16-Math.sin(p.age*3.2+p.phase)*g*(p.kind==='ginkgo'?.075:.025))*dt;
        p.vx*=Math.exp(-s.dragX*dt);p.vy*=Math.exp(-s.dragY*dt);p.x+=p.vx*dt;p.y+=p.vy*dt;
        const desired=p.baseAngle+Math.sin(p.age*2.1+p.phase)*s.sway+clamp(p.vx/220,-.40,.40);
        p.omega+=((desired-p.angle)*s.angular-p.omega*3.4)*dt;p.omega=clamp(p.omega,-1.6,1.6);p.angle+=p.omega*dt;
        if(p.y>=ground(p)&&p.vy>0){p.y=ground(p);p.bounces++;p.vx*=s.impactSlide;p.omega+=clamp(p.vy/800,0,.65)*(p.id%2?1:-1);
          if(p.vy<34||p.bounces>=3){p.grounded=true;p.vy=0;p.restAge=0;p.groundAngle=p.angle+random(-.28,.28);}else p.vy=-Math.min(p.kind==='kapokFlower'?55:95,p.vy*s.bounce/(p.bounces*.7+.3));
        }
        if(p.y<p.size*.6){p.y=p.size*.6;p.vy=Math.max(0,-p.vy*.1);}
      }
      const edge=p.size*.58;if(p.x<edge){p.x=edge;p.vx=Math.abs(p.vx)*.20;}else if(p.x>width-edge){p.x=width-edge;p.vx=-Math.abs(p.vx)*.20;}
    }
  }
  function tick(now){
    frame=0;if(!canRun())return;const costStart=performance.now();
    const delta=lastTime?Math.min(.04,(now-lastTime)/1000):1/60;lastTime=now;elapsed+=delta*1000;
    const steps=Math.max(1,Math.ceil(delta/(1/100)));for(let i=0;i<steps;i++)step(delta/steps);frames++;draw();
    averageCost=averageCost*.94+(performance.now()-costStart)*.06;
    const moving=particles.some(p=>!p.started||!p.sleeping)||Math.abs(tilt.targetX-tilt.x)>.015;
    if(moving)frame=win.requestAnimationFrame(tick);else{lastTime=0;draw();}
  }
  function launchVelocity(rise,g,d){let lo=0,hi=1500;for(let i=0;i<16;i++){const v=(lo+hi)/2,up=v/d-g/(d*d)*Math.log(1+d*v/g);if(up<rise)lo=v;else hi=v;}return-(lo+hi)/2;}
  function flutterTravel(amplitude,frequency,phase,drag,time){
    const a=(Math.cos(phase)-Math.cos(frequency*time+phase))/frequency;
    const b=(drag*Math.sin(frequency*time+phase)-frequency*Math.cos(frequency*time+phase)-Math.exp(-drag*time)*(drag*Math.sin(phase)-frequency*Math.cos(phase)))/(drag*drag+frequency*frequency);
    return amplitude/drag*(a-b);
  }
  function burst({x,y,kind='ginkgo',count:requestedCount,spreadX=15,spreadY=8,staggerMs=15,velocityX=0,velocityY=0}={}){
    if(destroyed||![x,y].every(Number.isFinite))return {count:0,flowerCount:0};
    kind=kind==='kapok'||kind==='kapokFlower'?kind:'ginkgo';resize();
    const defaultCount=reduced?(kind==='ginkgo'?5:6):(kind==='ginkgo'?54:kind==='kapok'?72:9);
    const count=Number.isFinite(requestedCount)?clamp(Math.round(requestedCount),1,reduced?6:80):defaultCount;
    const flowerCount=kind==='kapokFlower'?count:kind==='kapok'?Math.round(count*.15):0;
    const originX=clamp(x,15,width-15),originY=clamp(y,25,floor-15),sx=clamp(Number(spreadX)||0,0,60),sy=clamp(Number(spreadY)||0,0,35),stagger=clamp(Number(staggerMs)||0,0,35);
    layer.dataset.lastOrigin=JSON.stringify({kind,x:originX,y:originY,count});bursts++;
    for(let i=0;i<count;i++){
      const full=kind==='kapokFlower'||(kind==='kapok'&&Math.floor((i+1)*flowerCount/count)>Math.floor(i*flowerCount/count));
      const species=full?'kapokFlower':kind,s=SPECIES[species],id=nextId++,pile=piles[id%3],scatter=id%37===0;
      const targetX=clamp(width*(scatter?random(.06,.94):pile.x+(Math.random()+Math.random()-1)*pile.w),15,width-15);
      const front=id%11===3,size=(species==='ginkgo'?random(18,28):species==='kapok'?random(12,20):random(25,34))*(front?1.17:1);
      const px=originX+(Math.random()+Math.random()-1)*sx,py=originY+random(-sy,sy),rise=Math.min(height*random(...s.rise),Math.max(18,py-size));
      const vy=launchVelocity(rise,height*s.gravity,s.dragY)+clamp(Number(velocityY)||0,-120,120),drop=Math.max(0,floor-py);
      let lo=.15,hi=7;for(let k=0;k<17;k++){const t=(lo+hi)/2,travel=(vy-height*s.gravity/s.dragY)*(1-Math.exp(-s.dragY*t))/s.dragY+height*s.gravity*t/s.dragY;if(travel<drop)lo=t;else hi=t;}
      const flight=(lo+hi)/2,phase=random(0,TAU),flutterOffset=flutterTravel(s.flutter,2.9,phase,s.dragX,flight)+flutterTravel(s.flutter*.35,1.3,phase*1.7,s.dragX,flight);
      const vx=(targetX-px-flutterOffset)*s.dragX/(1-Math.exp(-s.dragX*flight))+clamp(Number(velocityX)||0,-140,140),angle=random(-Math.PI,Math.PI);
      const p={id,kind:species,x:px,y:py,targetX,vx,vy,size,front:front?1:0,color:(species==='ginkgo'?GOLD:CORAL)[id%5],phase,age:0,baseAngle:angle,angle,omega:random(-.5,.5),groundAngle:angle,restAge:0,flipAmplitude:random(...s.flip),flipFrequency:random(1.6,2.6),restFlatten:species==='kapokFlower'?random(.65,.78):species==='kapok'?random(.55,.73):random(.48,.68),stackLevel:random(.12,1),floorOffset:random(0,1.8),bounces:0,grounded:reduced,sleeping:reduced,started:reduced,releaseAt:elapsed+(reduced?0:i*stagger+random(0,stagger*.4))};
      if(reduced){p.x=targetX;p.y=ground(p);p.vx=p.vy=p.omega=0;}
      particles.push(p);
    }
    if(particles.length>180)particles.splice(0,particles.length-180);draw();wake();return {count,flowerCount};
  }
  function pointerMove(event){
    if(!canRun()||reduced||!particles.length||event.isPrimary===false)return;
    if(event.target.closest?.('button,input,select,textarea,dialog')){pointerLast=null;return;}
    const r=host.getBoundingClientRect(),point={x:event.clientX-r.left,y:event.clientY-r.top,time:event.timeStamp,id:event.pointerId};
    const previous=pointerLast;pointerLast=point;if(!previous||previous.id!==point.id)return;
    const dt=(point.time-previous.time)/1000,dx=point.x-previous.x,dy=point.y-previous.y;if(dt<=0||dt>.16||Math.hypot(dx,dy)<2)return;
    const radius=event.pointerType==='touch'?48:40,length2=dx*dx+dy*dy,candidates=[];
    for(const p of particles){
      if(!p.started||(p.grounded&&p.stackLevel<.48)||elapsed-(p.lastTouch||-999)<100)continue;
      const u=clamp(((p.x-previous.x)*dx+(p.y-previous.y)*dy)/length2,0,1),distance=Math.hypot(p.x-previous.x-u*dx,p.y-previous.y-u*dy);if(distance<radius)candidates.push({p,strength:1-distance/radius});
    }
    candidates.sort((a,b)=>b.strength-a.strength);lastDisturbed=0;
    for(const {p,strength} of candidates.slice(0,8)){
      const mass=SPECIES[p.kind].mass;p.lastTouch=elapsed;p.sleeping=false;p.vx=clamp(p.vx+clamp(dx/dt*.075,-65,65)*strength/Math.sqrt(mass),-130,130);
      const lift=Math.min(55,Math.hypot(dx,dy)/dt*.03)*strength/mass;
      if(lift>4){p.vy=Math.min(p.vy,-lift);p.grounded=false;p.bounces=0;p.baseAngle=p.angle;}
      p.omega+=clamp(dx/dt*.0008,-.65,.65)*strength/mass;lastDisturbed++;
    }
    if(lastDisturbed){pointerImpulses++;wake();}
  }
  function detectedMotion(){motionDetected=true;layer.dataset.motion='receiving';if(motionProbe){clearTimeout(probeTimer);const resolve=motionProbe;motionProbe=null;resolve(true);}}
  function orientation(event){
    if(!canRun()||reduced||!Number.isFinite(event.gamma)||!Number.isFinite(event.beta))return;
    detectedMotion();const angle=win.screen.orientation?.angle??win.orientation??0;if(baselineBeta===null||screenAngle!==angle){baselineBeta=event.beta;screenAngle=angle;}
    const a=angle*Math.PI/180,x=event.gamma,y=clamp(event.beta-baselineBeta,-35,35),side=x*Math.cos(a)+y*Math.sin(a),forward=-x*Math.sin(a)+y*Math.cos(a);
    tilt.targetX=Math.abs(side)<4?0:clamp(side/30,-1,1);tilt.targetY=Math.abs(forward)<5?0:clamp(forward/30,-1,1);motionEvents++;layer.dataset.motion='receiving';wake();
  }
  function motion(event){
    if(!canRun()||reduced)return;let a=event.acceleration;
    if(!a||![a.x,a.y,a.z].some(Number.isFinite)){
      const raw=event.accelerationIncludingGravity;if(!raw||![raw.x,raw.y,raw.z].every(Number.isFinite))return;
      detectedMotion();if(!gravityEstimate.ready){Object.assign(gravityEstimate,{x:raw.x,y:raw.y,z:raw.z,ready:true});return;}
      a={};for(const k of ['x','y','z']){gravityEstimate[k]+=(raw[k]-gravityEstimate[k])*.10;a[k]=raw[k]-gravityEstimate[k];}
    }
    detectedMotion();const x=Number(a.x)||0,y=Number(a.y)||0,z=Number(a.z)||0,strength=Math.hypot(x,y,z),now=event.timeStamp;if(strength<1.8||now-lastShake<280)return;lastShake=now;
    const angle=(win.screen.orientation?.angle??win.orientation??0)*Math.PI/180,side=clamp(x*Math.cos(angle)+y*Math.sin(angle),-5,5);lastDisturbed=0;
    for(const p of particles){if(!p.started||p.stackLevel<.4||(p.id+motionEvents)%4)continue;const mass=SPECIES[p.kind].mass;p.sleeping=false;p.vx=clamp(p.vx+side*5/mass,-100,100);p.vy=Math.min(p.vy,-Math.min(40,strength*4)/mass);p.grounded=false;p.bounces=0;p.baseAngle=p.angle;lastDisturbed++;}
    motionEvents++;layer.dataset.motion='receiving';wake();
  }
  async function requestMotion(){
    if(destroyed||reduced)return false;
    if(motionDetected)return true;
    if(motionRequest)return motionRequest;
    const orientationAPI=win.DeviceOrientationEvent,motionAPI=win.DeviceMotionEvent;
    if(!orientationAPI&&!motionAPI){layer.dataset.motion='unsupported';return false;}
    motionRequest=(async()=>{
      try{
        // Called only by the explicit motion button. Initiate permission requests
        // in that user gesture, never while loading or answering the telephone.
        const requests=[];
        if(typeof orientationAPI?.requestPermission==='function')requests.push(orientationAPI.requestPermission());
        if(typeof motionAPI?.requestPermission==='function')requests.push(motionAPI.requestPermission());
        if((await Promise.all(requests)).some(value=>value!=='granted')){layer.dataset.motion='denied';return false;}
        if(destroyed)return false;
        if(!motionEnabled){
          if(orientationAPI)win.addEventListener('deviceorientation',orientation,listen);
          if(motionAPI)win.addEventListener('devicemotion',motion,listen);
          motionEnabled=true;
        }
        layer.dataset.motion='listening';
        // A desktop can expose these APIs without having a sensor. An actual
        // valid reading is required before the UI claims motion is enabled.
        return await new Promise(resolve=>{motionProbe=resolve;probeTimer=setTimeout(()=>{motionProbe=null;layer.dataset.motion='unavailable';resolve(false);},1500);});
      }catch{layer.dataset.motion='denied';return false;}
    })();
    try{return await motionRequest;}finally{motionRequest=null;}
  }
  host.addEventListener('pointermove',pointerMove,listen);host.addEventListener('pointerdown',event=>{const r=host.getBoundingClientRect();pointerLast={x:event.clientX-r.left,y:event.clientY-r.top,time:event.timeStamp,id:event.pointerId};},listen);
  for(const name of ['pointerleave','pointercancel'])host.addEventListener(name,()=>{pointerLast=null;},listen);
  host.addEventListener('pointerup',event=>{if(event.pointerType!=='mouse')pointerLast=null;},listen);
  win.addEventListener('resize',resize,listen);win.visualViewport?.addEventListener('resize',resize,listen);
  doc.addEventListener('visibilitychange',()=>{pause();draw();if(!doc.hidden)wake();},listen);
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  return{
    burst,requestMotion,
    setVisible(value){if(destroyed)return;visible=Boolean(value);layer.hidden=!visible;pointerLast=null;pause();draw();if(visible){resize();wake();}},
    reset(){if(destroyed)return;pause();particles.length=0;elapsed=0;frames=0;nextId=0;bursts=0;pointerImpulses=0;motionEvents=0;lastDisturbed=0;baselineBeta=null;screenAngle=null;lastShake=-Infinity;gravityEstimate.ready=false;pointerLast=null;piles=makePiles();Object.assign(tilt,{x:0,y:0,targetX:0,targetY:0});delete layer.dataset.lastOrigin;draw();},
    destroy(){if(destroyed)return;destroyed=true;pause();clearTimeout(probeTimer);if(motionProbe){motionProbe(false);motionProbe=null;}controller.abort();observer.disconnect();particles.length=0;sprites.clear();layer.remove();},
  };
}
