const DIRECTIONS = ['北', '东', '南', '西'];
const OFFSETS = [[-1, 0], [0, 1], [1, 0], [0, -1]];
const TILES = [
  { row: 0, col: 0, ports: [2, 1], turns: 1 },
  { row: 0, col: 1, ports: [3, 1], turns: 1 },
  { row: 0, col: 2, ports: [3, 2], turns: 2 },
  { row: 1, col: 0, ports: [3, 0], turns: 3 },
  { row: 1, col: 2, ports: [0, 1], turns: 1 },
];
const POINTS = [[32, 0], [64, 32], [32, 64], [0, 32]];

/** Mount a self-contained rotary connection puzzle. Load phone.css separately. */
export function mountPhonePuzzle(container, { onSolve, reducedMotion = false } = {}) {
  const document = container.ownerDocument;
  const root = document.createElement('div');
  root.className = 'phone-puzzle';
  root.dataset.reducedMotion = String(reducedMotion);
  root.dataset.state = 'open';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', '电话线路接线板');
  root.innerHTML = `
    <div class="phone-puzzle__heading" aria-hidden="true">
      <span>PATCH / 01</span><span class="phone-puzzle__status">OPEN CIRCUIT</span>
    </div>
    <div class="phone-puzzle__board">
      <span class="phone-puzzle__terminal phone-puzzle__terminal--in" aria-hidden="true"><i></i></span>
      <div class="phone-puzzle__grid"></div>
      <span class="phone-puzzle__terminal phone-puzzle__terminal--out" aria-hidden="true"><i></i></span>
    </div>
    <div class="phone-puzzle__footer" aria-hidden="true"><span>IN →</span><span>↻ 90°</span><span>→ OUT</span></div>
    <span class="phone-puzzle__announcement" role="status" aria-live="polite" aria-atomic="true"></span>
  `;

  const grid = root.querySelector('.phone-puzzle__grid');
  const status = root.querySelector('.phone-puzzle__status');
  const announcement = root.querySelector('.phone-puzzle__announcement');
  const tiles = TILES.map(tile => ({ ...tile }));
  const elements = [];
  const cleanup = [];
  let destroyed = false;
  let solved = false;
  let callbackTimer = null;

  function trace() {
    const connected = new Set();
    let row = 1;
    let col = 0;
    let incoming = 3;
    while (true) {
      const index = tiles.findIndex(tile => tile.row === row && tile.col === col);
      if (index < 0 || connected.has(index)) return { connected, complete: false };
      const tile = tiles[index];
      const ports = tile.ports.map(port => (port + tile.turns) % 4);
      if (!ports.includes(incoming)) return { connected, complete: false };
      connected.add(index);
      const outgoing = ports.find(port => port !== incoming);
      if (row === 1 && col === 2 && outgoing === 1) {
        return { connected, complete: connected.size === tiles.length };
      }
      row += OFFSETS[outgoing][0];
      col += OFFSETS[outgoing][1];
      incoming = (outgoing + 2) % 4;
    }
  }

  function update(announce = false) {
    const { connected, complete } = trace();
    elements.forEach(({ button, circuit }, index) => {
      const tile = tiles[index];
      const ports = tile.ports.map(port => (port + tile.turns) % 4);
      const isConnected = connected.has(index);
      button.dataset.connected = String(isConnected);
      button.dataset.rotation = String(tile.turns % 4);
      button.setAttribute('aria-label', `${tile.row + 1}行${tile.col + 1}列线路，${ports.map(port => DIRECTIONS[port]).join('接')}${isConnected ? '，信号已到达' : ''}。按下顺时针旋转`);
      circuit.style.transform = `rotate(${tile.turns * 90}deg)`;
    });
    root.dataset.connectedCount = String(connected.size);
    if (complete && !solved) {
      solved = true;
      root.dataset.state = 'connected';
      status.textContent = 'CONNECTED';
      elements.forEach(({ button }) => { button.disabled = true; });
      announcement.textContent = '线路已接通。';
      callbackTimer = setTimeout(() => {
        callbackTimer = null;
        if (!destroyed && typeof onSolve === 'function') onSolve();
      }, 300);
    } else if (announce) {
      announcement.textContent = `信号通过 ${connected.size} 段线路，继续连接出口。`;
    }
  }

  tiles.forEach((tile, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'phone-puzzle__tile';
    button.style.gridRow = String(tile.row + 1);
    button.style.gridColumn = String(tile.col + 1);
    const start = POINTS[tile.ports[0]];
    const end = POINTS[tile.ports[1]];
    const path = `M ${start.join(' ')} L 32 32 L ${end.join(' ')}`;
    button.innerHTML = `
      <svg class="phone-puzzle__drawing" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
        <circle class="phone-puzzle__dial" cx="32" cy="32" r="25" />
        <g class="phone-puzzle__circuit">
          <path class="phone-puzzle__wire" d="${path}" />
          <path class="phone-puzzle__signal" d="${path}" />
          <circle class="phone-puzzle__pin" cx="32" cy="32" r="4" />
        </g>
      </svg>
    `;
    const rotate = () => {
      if (destroyed || solved) return;
      tile.turns += 1;
      update(true);
    };
    button.addEventListener('click', rotate);
    cleanup.push(() => button.removeEventListener('click', rotate));
    elements.push({ button, circuit: button.querySelector('.phone-puzzle__circuit') });
    grid.append(button);
  });

  const plate = document.createElement('div');
  plate.className = 'phone-puzzle__plate';
  plate.setAttribute('aria-hidden', 'true');
  plate.innerHTML = '<span>LINE</span><b>01</b>';
  grid.append(plate);
  container.replaceChildren(root);
  update();

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (callbackTimer !== null) clearTimeout(callbackTimer);
      cleanup.forEach(remove => remove());
      root.remove();
    },
  };
}
