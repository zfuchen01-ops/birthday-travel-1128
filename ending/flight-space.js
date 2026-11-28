const TAU = Math.PI * 2;
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const progress = (t, a, b) => clamp((t - a) / (b - a));
const ease = value => value * value * (3 - 2 * value);
export const FLIGHT_DURATION = 8000;
export const FLIGHT_CHOREOGRAPHY = 12000;

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
function rotate([x, y, z], rx, ry, rz) {
  let c = Math.cos(rx), s = Math.sin(rx);
  [y, z] = [y * c - z * s, y * s + z * c];
  c = Math.cos(ry); s = Math.sin(ry);
  [x, z] = [x * c + z * s, -x * s + z * c];
  c = Math.cos(rz); s = Math.sin(rz);
  return [x * c - y * s, x * s + y * c, z];
}
const random = seeded(1128);
const DUST = Array.from({length:144}, (_, i) => {
  const z = i < 108 ? -2400 + random() * 1900 : -700 + random() * 800;
  const spread = 1 + Math.abs(z) / 650;
  return {x:(random() - .5) * 680 * spread, y:(random() - .5) * 1.38 * spread,
    z, size:.28 + random() * .55, dash:i % 6 === 0, phase:random() * TAU};
});
const CLOCKS = [
  {center:[-11.83, 387.16, -550], radius:285, tilt:[.34, -.36, -.16], start:300, end:8500, alpha:.15},
  {center:[67, 555.46, -1000], radius:365, tilt:[-.35, .3, .22], start:3300, end:10900, alpha:.13},
  {center:[-440, -210, -1600], radius:520, tilt:[.53, -.5, -.36], start:1100, end:8800, alpha:.06},
];

function dustTexture(document, seed, count) {
  const canvas = document.createElement('canvas');canvas.width = 512;canvas.height = 1109;
  const ctx = canvas.getContext('2d');const random = seeded(seed);
  for (let i = 0; i < count; i++) {
    const x = random() * canvas.width, y = random() * canvas.height;
    const size = .6 + random() * 1.15;
    ctx.fillStyle = `rgba(244,248,255,${.28 + random() * .5})`;
    ctx.fillRect(x, y, size, i % 9 ? size : size * 2.2);
  }
  return canvas;
}

/**
 * Decorative depth layers share the flight's normalized choreography clock.
 * World units use a 390-wide screen: +x right, +y up, -z into the distance.
 * project(world) supplies [screenX, screenY, cameraZ, perspectiveScale].
 * Every frame is a pure function of t/view: pause, seek and replay stay identical.
 */
export function createFlightSpace(container) {
  const far = document.createElement('canvas'), near = document.createElement('canvas');
  far.className = 'ending-space-far'; near.className = 'ending-space-near';
  for (const [canvas, z] of [[far, 1], [near, 5]]) {
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {position:'absolute', inset:'0', width:'100%', height:'100%', pointerEvents:'none', zIndex:String(z)});
    container.append(canvas);
  }
  const back = far.getContext('2d', {alpha:true}), front = near.getContext('2d', {alpha:true});
  // Hundreds of sub-pixel distant specks cost two texture draws, not 840 paths.
  const dustLayers = [
    {texture:dustTexture(container.ownerDocument, 7128, 520), center:[-55, 30, -1600], width:1850, alpha:.35},
    {texture:dustTexture(container.ownerDocument, 8128, 320), center:[105, -70, -2450], width:2450, alpha:.28},
  ];
  let width = 0, height = 0, ratio = 1, worldHeight = 844, lastSize = '', destroyed = false;

  function render(t, view, project) {
    if (destroyed) return;
    const size = `${view.width}/${view.height}/${Math.min(devicePixelRatio || 1, 2)}`;
    if (size !== lastSize) {
      width = view.width; height = view.height; ratio = width / 390; worldHeight = height / ratio;
      const dpr = Math.min(devicePixelRatio || 1, 2);
      for (const canvas of [far, near]) {
        canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
        canvas.style.width = `${width}px`; canvas.style.height = `${height}px`;
      }
      back.setTransform(dpr, 0, 0, dpr, 0, 0); front.setTransform(dpr, 0, 0, dpr, 0, 0);
      lastSize = size;
    }
    back.clearRect(0, 0, width, height); front.clearRect(0, 0, width, height);
    far.hidden = near.hidden = t < 0 || t >= 12000;
    if (far.hidden || typeof project !== 'function') return {particles:0, foreground:0, clocks:0};
    const reduced = Boolean(view.reducedMotion);
    const u=clamp(t/FLIGHT_CHOREOGRAPHY);
    const fade = ease(progress(u, 0, 1200/FLIGHT_DURATION)) * (1 - ease(progress(u, 5500/FLIGHT_DURATION, 1)));
    const climax=ease(progress(u,2700/FLIGHT_DURATION,3220/FLIGHT_DURATION))*(1-ease(progress(u,3220/FLIGHT_DURATION,3750/FLIGHT_DURATION)));
    let drawn = 0, foreground = 0, clocks = 0, starFlowers=0;
    const inView = (p, margin = 22) => p.every(Number.isFinite) && p[2] < 500 && p[0] > -margin && p[0] < width + margin && p[1] > -margin && p[1] < height + margin;
    const peripheral = p => p[0] < width * .2 || p[0] > width * .8 || p[1] < height * .19 || p[1] > height * .81;
    const pickLayer = p => {
      if (!reduced && p[2] > 0 && peripheral(p) && foreground < 12) {foreground++; return front;}
      return back;
    };
    const line = (ctx, a, b, alpha, lineWidth = .6) => {
      ctx.globalAlpha = alpha; ctx.lineWidth = lineWidth; ctx.beginPath();ctx.moveTo(a[0], a[1]);ctx.lineTo(b[0], b[1]);ctx.stroke();
    };

    for (const layer of dustLayers) {
      const center = project(layer.center);
      const horizontal = project([layer.center[0] + layer.width / 2, layer.center[1], layer.center[2]]);
      const vertical = project([layer.center[0], layer.center[1] - layer.width / 390 * worldHeight / 2, layer.center[2]]);
      if (center[2] >= 500) continue;
      const texture = layer.texture;
      back.save();back.globalAlpha = fade * layer.alpha;
      back.transform((horizontal[0]-center[0])*2/texture.width,(horizontal[1]-center[1])*2/texture.width,
        (vertical[0]-center[0])*2/texture.height,(vertical[1]-center[1])*2/texture.height,
        center[0]-(horizontal[0]-center[0])-(vertical[0]-center[0]),center[1]-(horizontal[1]-center[1])-(vertical[1]-center[1]));
      back.drawImage(texture, 0, 0);back.restore();
    }

    // Depth-spaced points stay in world space; camera travel causes the parallax.
    DUST.forEach((dust, index) => {
      if (reduced && index % 3) return;
      const drift = reduced ? 0 : Math.sin(t / 2400 + dust.phase) * 3;
      const world = [dust.x + drift, dust.y * worldHeight, dust.z];
      const p = project(world);
      if (!inView(p)) return;
      const ctx = pickLayer(p);
      const alpha = fade * clamp(.16 + p[3] * .19, .16, .65);
      const r = clamp(dust.size * p[3] * ratio, .35, 1.7);
      ctx.fillStyle = '#fffef3'; ctx.strokeStyle = '#fffef3';
      if (dust.dash && !reduced) {
        const tail = project([world[0], world[1], world[2] - 26]);
        const distance = Math.hypot(p[0] - tail[0], p[1] - tail[1]);
        const scale = distance > 10 ? 10 / distance : 1;
        line(ctx, p, [p[0] + (tail[0] - p[0]) * scale, p[1] + (tail[1] - p[1]) * scale], alpha * .75, Math.max(.5, r * .72));
      }
      ctx.globalAlpha = alpha;ctx.beginPath();ctx.arc(p[0], p[1], r, 0, TAU);ctx.fill();drawn++;
    });

    // Offset, tilted clock faces; no numerals, glow discs or tunnel rings.
    for (const clock of CLOCKS) {
      const alpha = fade * (clock.alpha+climax*.065) * ease(progress(t, clock.start, clock.start + 1300)) * (1 - ease(progress(t, clock.end - 1400, clock.end)));
      if (alpha < .002) continue;
      const travel = reduced ? 0 : ease(progress(t, clock.start, clock.end));
      const radius = clock.radius * (1 + .15 * travel);
      const tilt = [clock.tilt[0] + travel * .2, clock.tilt[1] - travel * .13, clock.tilt[2] + travel * .12];
      const point = (angle, r = radius) => {
        const q = rotate([Math.cos(angle) * r, Math.sin(angle) * r, 0], ...tilt);
        return project(q.map((v, i) => v + clock.center[i]));
      };
      back.strokeStyle = '#eef4ff';back.lineWidth = .55 * ratio;back.globalAlpha = alpha;
      back.beginPath();let started = false;
      for (let i = 0; i <= 96; i++) {
        const p = point(i / 96 * TAU);
        if (!p.every(Number.isFinite) || p[2] > 500) {started = false;continue;}
        if (!started) {back.moveTo(p[0], p[1]);started = true;} else back.lineTo(p[0], p[1]);
      }
      back.stroke();
      for (let i = 0; i < 48; i++) {
        const angle = i / 48 * TAU;
        const outer = point(angle), inner = point(angle, radius * (i % 4 ? .974 : .94));
        if (outer[2] < 500 && inner[2] < 500) line(back, outer, inner, alpha * (i % 4 ? .66 : 1), .55 * ratio);
      }
      const center = project(clock.center);
      for (const [angle, length] of [[.42 + travel * .33, .69], [2.55 - travel * .2, .41]]) {
        const end = point(angle, radius * length);
        if (center[2] < 500 && end[2] < 500) line(back, center, end, alpha * .68, .6 * ratio);
      }
      clocks++;
    }

    // One short yellow-white flowering among the clock faces, then it is gone.
    // Its world positions use the same camera projection as the birds and letter.
    if(climax>.002){
      const expansion=ease(progress(u,2700/FLIGHT_DURATION,3750/FLIGHT_DURATION));
      for(let i=0;i<24;i++){
        const angle=i/24*TAU+.22*Math.sin(i*1.7),radius=(14+83*expansion)*(.58+(i%5)*.105);
        const p=project([Math.cos(angle)*radius,505+Math.sin(angle)*radius,-590+(i%4-1.5)*32]);
        if(!inView(p))continue;
        const size=(i%3?2.6:4.3)*p[3]*ratio*(.65+.35*climax);
        back.save();back.translate(p[0],p[1]);back.rotate(angle*.28);
        back.globalAlpha=climax*(i%3?.57:.76);back.fillStyle=i%3?'#fffef6':'#ffe484';
        back.shadowColor=i%3?'#eef8ff':'#ffe7a1';back.shadowBlur=3*ratio;
        back.beginPath();back.moveTo(0,-size*1.6);back.quadraticCurveTo(size*.18,-size*.18,size,0);
        back.quadraticCurveTo(size*.18,size*.18,0,size*1.6);back.quadraticCurveTo(-size*.18,size*.18,-size,0);
        back.quadraticCurveTo(-size*.18,-size*.18,0,-size*1.6);back.fill();back.restore();starFlowers++;
      }
    }

    back.globalAlpha = front.globalAlpha = 1;
    far.dataset.particles = String(drawn);near.dataset.particles = String(foreground);
    far.dataset.clocks = String(clocks);far.dataset.time = String(Math.round(t));
    far.dataset.dustTexels = '840';
    far.dataset.flightProgress=u.toFixed(5);far.dataset.climax=climax.toFixed(5);far.dataset.starFlowers=String(starFlowers);
    return {particles:drawn, foreground, clocks,starFlowers};
  }
  return {render, destroy(){if(destroyed)return;destroyed=true;far.remove();near.remove();}};
}
