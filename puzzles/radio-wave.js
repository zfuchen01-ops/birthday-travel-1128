/** Immutable time-stamped samples: a particular crest travels left for four seconds. */
export function mountRadioWave(canvas,{music,reducedMotion=false}={}){
 const g=canvas.getContext('2d');let w=100,h=48,dpr=1,frame=0,stopped=false,dead=false,last=-1,samples=[],serial=0;
 const ro=new ResizeObserver(()=>{w=canvas.clientWidth;h=canvas.clientHeight;dpr=Math.min(devicePixelRatio||1,2);canvas.width=w*dpr;canvas.height=h*dpr;});ro.observe(canvas);
 function tick(){frame=0;if(stopped||dead)return;const s=music?.readWave?.('joy')||{currentTime:0,paused:true,amplitude:0};const t=s.currentTime;
  if(t<last-.1){samples=[];last=-1;}
  if(!s.paused&&t-last>=.035){samples.push({time:t,value:s.amplitude,id:serial++});last=t;}
  while(samples.length&&samples[0].time<t-4.2)samples.shift();
  g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);g.strokeStyle='#38576522';g.lineWidth=.5;g.beginPath();g.moveTo(0,h/2);g.lineTo(w,h/2);g.stroke();
  g.strokeStyle='#315360';g.lineWidth=1.5;g.lineJoin='round';g.lineCap='round';g.beginPath();
  for(let i=0;i<samples.length;i++){const a=samples[i],x=w-(t-a.time)/4*w,y=h/2-a.value*h*(reducedMotion?.18:.38);if(!i)g.moveTo(x,y);else{const prev=samples[i-1],px=w-(t-prev.time)/4*w,py=h/2-prev.value*h*(reducedMotion?.18:.38);g.quadraticCurveTo(px,py,(px+x)/2,(py+y)/2);}}
  g.stroke();canvas.dataset.clock=t.toFixed(4);canvas.dataset.samples=String(samples.length);canvas.dataset.history=JSON.stringify(samples.filter((_,i)=>i%8===0).map(a=>[a.id,+a.time.toFixed(3),+a.value.toFixed(3),+(w-(t-a.time)/4*w).toFixed(2)]));canvas.dataset.frozen=String(s.paused);
  frame=requestAnimationFrame(tick);
 }
 tick();return{suspend(){stopped=true;cancelAnimationFrame(frame);},resume(){stopped=false;if(!dead){cancelAnimationFrame(frame);tick();}},destroy(){dead=true;cancelAnimationFrame(frame);ro.disconnect();}};
}
