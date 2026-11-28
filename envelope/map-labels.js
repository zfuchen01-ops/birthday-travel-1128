import {canonicalToPaper,PAPER_WIDTH,PAPER_HEIGHT} from './map-space.js';
// A: printed geography. B: projected location. C: a level, screen-space label.
// One overlay lives through the fold animation and the interactive atlas.
export const MAP_STOPS = Object.freeze([
  {key:'phone',name:'风里',english:'WIND',city:'北京',x:365.86296,y:170.09496,lat:'39°55′51″ N',lon:'116°23′11″ E',side:-1},
  {key:'record',name:'回声',english:'ECHO',city:'长沙',x:271.51812,y:562.18986,lat:'28°12′07″ N',lon:'112°58′05″ E',side:-1},
  {key:'wish',name:'花开',english:'BLOOM',city:'广州',x:281.31654,y:717.06447,lat:'23°08′49″ N',lon:'113°19′23″ E',side:1}
]);
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const NS='http://www.w3.org/2000/svg';
const svgNode=(name,attrs={})=>{const node=document.createElementNS(NS,name);for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v);return node;};

export function projectMapAnchors(projectPoint){
  return Object.fromEntries(MAP_STOPS.map(stop=>[stop.key,projectPoint(stop.x,stop.y)]));
}
export function atlasAnchors(atlas){
  const rect=atlas.getBoundingClientRect();
  return projectMapAnchors((x,y)=>{const p=canonicalToPaper(x,y);return{x:rect.left+p.x/PAPER_WIDTH*rect.width,y:rect.top+p.y/PAPER_HEIGHT*rect.height,visible:true,valid:true,occluded:false,depth:0};});
}

/** anchors use viewport pixels, matching FoldPaper.projectPoint(). */
export function mountMapLabels(host,{buttons=[]}={}){
  const root=document.createElement('div');root.className='map-label-layer';
  root.setAttribute('aria-label','地图上的三个地点');root.hidden=true;
  const lines=svgNode('svg',{'class':'map-label-lines','aria-hidden':'true'});root.append(lines);
  const entries=MAP_STOPS.map(stop=>{
    const original=buttons.find(button=>button.dataset.stop===stop.key);
    const oldWrap=original?.closest('.station-wrap');
    const button=original||document.createElement('button');
    button.type='button';button.classList.add('station','map-label-button');button.dataset.stop=stop.key;
    button.innerHTML=`<span class="map-label-heading"><b>${stop.city}</b><small>${stop.name}</small></span><span class="map-label-coordinate">${stop.lat}<br>${stop.lon}</span><i class="map-label-found" aria-hidden="true"></i>`;
    const card=document.createElement('div');card.className='station-wrap map-label-wrap';card.dataset.mapStop=stop.key;
    card.append(button);oldWrap?.remove();root.append(card);
    const group=svgNode('g',{'data-anchor':stop.key});
    const leader=svgNode('path',{'class':'map-label-leader'});
    const target=svgNode('g',{'class':'map-label-target'});
    target.append(svgNode('circle',{'class':'map-label-ring map-label-ring-outer',r:10}),svgNode('circle',{'class':'map-label-ring',r:6}),svgNode('circle',{'class':'map-label-point',r:2.2}));
    const arrow=svgNode('path',{'class':'map-label-arrow',d:'M-2.2 -14L0 -17L2.2 -14'});target.append(arrow);
    group.append(leader,target);lines.append(group);
    const hit=document.createElement('button');hit.type='button';hit.className='map-anchor-hit';
    hit.dataset.mapAnchor=stop.key;hit.setAttribute('aria-label',`探索${stop.name}定位点`);
    hit.addEventListener('click',()=>{if(!hit.disabled)button.click();});root.append(hit);
    return {stop,card,button,group,leader,target,arrow,hit};
  });
  host.append(root);
  let destroyed=false,lastState=null,lastFrameTime=0;
  let hostRect=host.getBoundingClientRect();
  function update(state={}){
    if(destroyed)return;
    lastState=state;
    const {anchors={},visible=true,interactive=false,night=0,opacity=1,layout='map',retainOccluded=true}=state;
    root.hidden=!visible||opacity<=0;root.inert=!interactive;root.dataset.interactive=String(interactive);
    root.dataset.layout=layout;root.style.opacity=String(clamp(opacity,0,1));
    root.dataset.hasActive=String(Boolean(state.activeKeys?.length));
    if(!visible)return;
    const rect=hostRect,width=rect.width,height=rect.height;
    const cardWidth=layout==='stack'?Math.min(128,width*.34):Math.min(152,width*.39),cardHeight=layout==='stack'?58:64,gap=10,safeBottom=state.safeBottom||100;
    const now=performance.now(),lerp=1-Math.exp(-Math.min(.05,(now-lastFrameTime)/1000)*18);lastFrameTime=now;
    const stackTop=clamp(height*.49-(cardHeight*3+gap*2)/2,96,height-100-cardHeight*3-gap*2);
    root.style.setProperty('--map-label-width',`${cardWidth}px`);
    root.style.setProperty('--map-label-height',`${cardHeight}px`);
    root.style.setProperty('--map-label-night',String(clamp(Number(night),0,1)));
    root.dataset.night=String(Number(night)>=.5);
    lines.setAttribute('viewBox',`0 0 ${width} ${height}`);
    const present=[];
    const pb=state.paperBounds;
    const paperBox=pb?{left:pb.left-rect.left,top:pb.top-rect.top,width:pb.width,height:pb.height}:null;
    const overlap=(a,b)=>Math.max(0,Math.min(a.left+a.width,b.left+b.width)-Math.max(a.left,b.left))*Math.max(0,Math.min(a.top+a.height,b.top+b.height)-Math.max(a.top,b.top));
    for(const entry of entries){
      const anchor=anchors[entry.stop.key];
      const active=Boolean(state.activeKeys?.includes(entry.stop.key));
      entry.card.dataset.active=String(active);entry.group.dataset.active=String(active);
      const pulse=clamp(state.pulses?.[entry.stop.key]||0,0,1);
      entry.target.querySelector('.map-label-ring-outer').setAttribute('r',String(10+pulse*4));
      const shown=Boolean(anchor&&anchor.valid!==false&&(retainOccluded||anchor.visible!==false)&&Number.isFinite(anchor.x)&&Number.isFinite(anchor.y));
      entry.card.hidden=!shown;entry.group.style.display=shown?'':'none';entry.hit.hidden=!shown;
      entry.hit.disabled=!interactive||entry.button.disabled;
      entry.hit.setAttribute('aria-label',`${entry.button.getAttribute('aria-label')||entry.stop.name}定位点`);
      if(!shown)continue;
      const x=anchor.x-rect.left,y=anchor.y-rect.top;
      // Stable order avoids cards exchanging places when paper panels pass.
      let left=layout==='stack'?16:clamp(x+(entry.stop.side<0?-cardWidth-22:22),16,width-cardWidth-16);
      let top=layout==='stack'?stackTop+entries.indexOf(entry)*(cardHeight+gap):clamp(y-cardHeight/2,96,height-safeBottom-cardHeight);
      if(layout!=='stack'&&paperBox){
        const minY=96,maxY=height-safeBottom-cardHeight;
        const above=paperBox.top-cardHeight-16,below=paperBox.top+paperBox.height+16;
        const slots=[];
        for(const lx of [16,width-cardWidth-16,clamp(x-cardWidth/2,16,width-cardWidth-16)])
          for(const ty of [above,below])slots.push({left:lx,top:ty});
        for(const lx of [paperBox.left-cardWidth-14,paperBox.left+paperBox.width+14])
          for(const ty of [y-cardHeight/2,above,below])slots.push({left:lx,top:ty});
        const candidates=slots.map(slot=>({left:clamp(slot.left,16,width-cardWidth-16),top:clamp(slot.top,minY,maxY),width:cardWidth,height:cardHeight}));
        const score=box=>{
          let value=overlap(box,paperBox)*40;
          for(const other of present)value+=overlap(box,{...other,width:cardWidth,height:cardHeight})*150;
          for(const obstacle of state.avoid||[]){const r=obstacle.radius||32;value+=overlap(box,{left:obstacle.x-rect.left-r,top:obstacle.y-rect.top-r,width:r*2,height:r*2})*60;}
          value+=Math.hypot(box.left+cardWidth/2-x,box.top+cardHeight/2-y);
          // Beijing above; the two southern stops share the lower baseline.
          if(entry.stop.key==='phone'&&box.top>paperBox.top)value+=90;
          if(entry.stop.key==='record')value+=box.left*10;
          if(entry.stop.key==='wish')value+=(width-cardWidth-box.left)*10;
          return value;
        };
        candidates.sort((a,b)=>score(a)-score(b));left=candidates[0].left;top=candidates[0].top;
      }
      if(layout!=='stack')for(const obstacle of state.avoid||[]){
        const ox=obstacle.x-rect.left,oy=obstacle.y-rect.top,r=obstacle.radius||32;
        if(ox+r>left&&ox-r<left+cardWidth&&oy+r>top&&oy-r<top+cardHeight){
          const above=oy-r-cardHeight-9,below=oy+r+9;
          top=above>=96?above:Math.min(below,height-safeBottom-cardHeight);
        }
      }
      const occluded=anchor.occluded??anchor.visible===false;
      entry.card.dataset.occluded=String(occluded);entry.group.dataset.occluded=String(occluded);
      entry.card.dataset.paperSide=anchor.side||'front';
      present.push({...entry,x,y,left,top});
    }
    // Pack the labels vertically, then back-propagate at the lower screen edge.
    // This is deliberately deterministic: opening and live-map handoff have
    // identical bounds for identical projected anchors, with no tween to lag.
    if(!paperBox||layout==='stack'){
      for(let i=1;i<present.length;i++)present[i].top=Math.max(present[i].top,present[i-1].top+cardHeight+gap);
      for(let i=present.length-1;i>=0;i--){
        const bottom=i===present.length-1?height-safeBottom:present[i+1].top-gap;
        present[i].top=Math.min(present[i].top,bottom-cardHeight);
      }
    }
    for(const item of present){
      const {card,target,leader,arrow,hit,x,y}=item;
      // The leader ends at the card's actual eased position, never at its target.
      const old=entries.find(e=>e.card===card);
      const left=old.drawnLeft===undefined?item.left:old.drawnLeft+(item.left-old.drawnLeft)*lerp;
      const top=old.drawnTop===undefined?item.top:old.drawnTop+(item.top-old.drawnTop)*lerp;
      old.drawnLeft=left;old.drawnTop=top;
      card.style.transform=`translate3d(${left}px,${top}px,0)`;
      card.dataset.anchorX=x.toFixed(3);card.dataset.anchorY=y.toFixed(3);
      target.setAttribute('transform',`translate(${x} ${y})`);
      hit.style.transform=`translate3d(${x-24}px,${y-24}px,0)`;
      const right=left+cardWidth,bottom=top+cardHeight;
      let endX=clamp(x,left,right),endY=clamp(y,top+12,bottom-12);
      if(x>left&&x<right){endY=y<top+cardHeight/2?top:bottom;endX=clamp(x,left+12,right-12);}
      const dx=endX-x,dy=endY-y,length=Math.hypot(dx,dy)||1;
      // The leader starts outside the one fine target ring, never through it.
      const startX=x+dx/length*12,startY=y+dy/length*12;
      const elbowX=layout==='stack'?right+14: endX+(x<left?-10:10);
      leader.setAttribute('d',`M${startX} ${startY}L${elbowX} ${endY}L${endX} ${endY}`);
      arrow.setAttribute('transform',`rotate(${Math.atan2(dy,dx)*180/Math.PI+90})`);
    }
  }
  const observer=new ResizeObserver(()=>{hostRect=host.getBoundingClientRect();if(lastState)update(lastState);});observer.observe(host);
  return {element:root,update,destroy(){destroyed=true;observer.disconnect();root.remove();}};
}
