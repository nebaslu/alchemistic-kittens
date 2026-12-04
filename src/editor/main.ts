import type { IngredientId, StationKind } from '../game/types';
import type { OrderDef, StationPlacement, WorldDef } from '../game/data/worlds';
import { INGREDIENT_IDS, INGREDIENTS } from '../game/data/ingredients';
import { RECIPES } from '../game/data/recipes';
import { WORLDS } from '../game/data/worlds';

interface Draft {
  id: string;
  name: string;
  maxActiveOrders: number;
  pool: OrderDef[];
  layout: StationPlacement[];
}

const W = 960;
const H = 640;
const T = 64;
const STORE_KEY = 'ak-editor-draft';

const PAL_ITEMS: { kind: StationKind; ingredient?: IngredientId; label: string; img: string }[] = [
  ...INGREDIENT_IDS.map((ing) => ({
    kind: 'ingredient' as StationKind,
    ingredient: ing,
    label: INGREDIENTS[ing].name,
    img: `assets/ing-${ing}.png`,
  })),
  { kind: 'mortar', label: 'Mortero', img: 'assets/station-mortar.png' },
  { kind: 'cauldron', label: 'Caldero', img: 'assets/cauldron.png' },
  { kind: 'counter', label: 'Expendedor', img: 'assets/station-counter.png' },
  { kind: 'wandRack', label: 'Varita', img: 'assets/station-wand.png' },
];

const STATION_IMG = (kind: StationKind): string =>
  kind === 'ingredient' ? 'assets/station-ingredient.png' : `assets/station-${kind}.png`;

const IMAGES = new Map<string, HTMLImageElement>();

function loadImages(urls: string[]): Promise<void> {
  return Promise.all(
    urls.map(
      (u) =>
        new Promise<void>((res) => {
          const img = new Image();
          img.onload = () => {
            IMAGES.set(u, img);
            res();
          };
          img.onerror = () => res();
          img.src = u;
        }),
    ),
  ).then(() => undefined);
}

const canvas = document.getElementById('board') as HTMLCanvasElement;
const ctx = canvas.getContext('2d')!;

let draft: Draft = {
  id: 'mi-nivel',
  name: 'Mi pantalla',
  maxActiveOrders: 1,
  pool: [{ recipeId: 'ronroneo', timeLimit: 70 }],
  layout: [],
};
let selected = -1;
let placing: (typeof PAL_ITEMS)[number] | null = null;
let dragging = false;
const poolState = new Map<string, { on: boolean; time: number }>();

function toast(msg: string): void {
  const el = document.getElementById('toast')!;
  el.textContent = msg;
  el.classList.add('show');
  window.setTimeout(() => el.classList.remove('show'), 1600);
}

function clone<T>(v: T): T {
  return JSON.parse(JSON.stringify(v)) as T;
}

function defaultLabel(kind: StationKind, ingredient?: IngredientId): string {
  if (kind === 'ingredient' && ingredient) return INGREDIENTS[ingredient].name;
  switch (kind) {
    case 'mortar':
      return 'Mortero (muele)';
    case 'cauldron':
      return 'Caldero';
    case 'counter':
      return 'Expendedor';
    case 'wandRack':
      return 'Varita';
    default:
      return kind;
  }
}

function tile(key: string, x: number, y: number): void {
  const img = IMAGES.get(`assets/${key}.png`);
  if (img) ctx.drawImage(img, x, y);
}

function drawRoom(): void {
  ctx.fillStyle = '#14101f';
  ctx.fillRect(0, 0, W, H);
  const cols = Math.max(1, Math.round((W - 64) / T));
  const rows = Math.max(1, Math.round((H - 128) / T));
  const floorBottom = 96 + rows * T;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = 32 + col * T;
      const y = 96 + row * T;
      const deco = (row * 73 + col * 151) % 23;
      const base = (row + col) % 2 === 0 ? 'floor' : 'floor-b';
      tile(deco === 0 ? 'floor-rune' : deco === 1 ? 'floor-crack' : base, x, y);
    }
  }
  const topCols = Math.ceil(W / T);
  for (let col = 0; col < topCols; col++) {
    tile('wall-top', col * T, 32);
    tile('wall-face', col * T, 64);
    tile('wall-face', col * T, floorBottom);
  }
  const sideRows = Math.ceil((floorBottom - 64) / T);
  for (let row = 0; row < sideRows; row++) {
    tile('wall-face', 0, 64 + row * T);
    tile('wall-face', W - 32, 64 + row * T);
  }
}

function render(): void {
  drawRoom();
  draft.layout.forEach((st, i) => {
    const img = IMAGES.get(STATION_IMG(st.kind));
    if (img) ctx.drawImage(img, st.x - img.width / 2, st.y - 10 - img.height / 2);
    if (st.kind === 'ingredient' && st.ingredient) {
      const ing = IMAGES.get(`assets/ing-${st.ingredient}.png`);
      if (ing) {
        const s = 0.75;
        ctx.drawImage(ing, st.x - (ing.width * s) / 2, st.y - 26 - (ing.height * s) / 2, ing.width * s, ing.height * s);
      }
    }
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#000000';
    ctx.fillStyle = '#cfc4e8';
    const label = st.label ?? defaultLabel(st.kind, st.ingredient);
    ctx.strokeText(label, st.x, st.y + 32);
    ctx.fillText(label, st.x, st.y + 32);
    if (i === selected) {
      ctx.strokeStyle = '#ffd75e';
      ctx.lineWidth = 2;
      ctx.strokeRect(st.x - 44, st.y - 28, 88, 68);
    }
  });
  if (placing) {
    ctx.font = '13px monospace';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd75e';
    ctx.fillText(`Colocando: ${placing.label} — toca el mapa`, 12, H - 12);
  }
}

function hitTest(x: number, y: number): number {
  for (let i = draft.layout.length - 1; i >= 0; i--) {
    const st = draft.layout[i];
    if (x > st.x - 40 && x < st.x + 40 && y > st.y - 24 && y < st.y + 32) return i;
  }
  return -1;
}

function canvasPoint(e: PointerEvent): { x: number; y: number } {
  const r = canvas.getBoundingClientRect();
  return {
    x: Math.round(((e.clientX - r.left) * W) / r.width),
    y: Math.round(((e.clientY - r.top) * H) / r.height),
  };
}

function clampPos(st: StationPlacement): void {
  st.x = Math.min(920, Math.max(40, st.x));
  st.y = Math.min(600, Math.max(120, st.y));
}

canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const { x, y } = canvasPoint(e);
  if (placing) {
    const st: StationPlacement = { kind: placing.kind, x, y };
    if (placing.ingredient) st.ingredient = placing.ingredient;
    if (placing.kind !== 'ingredient') st.label = placing.label;
    clampPos(st);
    draft.layout.push(st);
    selected = draft.layout.length - 1;
    syncSelBox();
    render();
    return;
  }
  selected = hitTest(x, y);
  dragging = selected >= 0;
  syncSelBox();
  render();
});

canvas.addEventListener('pointermove', (e) => {
  if (!dragging || selected < 0) return;
  e.preventDefault();
  const st = draft.layout[selected];
  const p = canvasPoint(e);
  st.x = p.x;
  st.y = p.y;
  clampPos(st);
  syncSelBox();
  render();
});

window.addEventListener('pointerup', () => {
  dragging = false;
});

function syncSelBox(): void {
  const box = document.getElementById('sel-box')!;
  const ingWrap = document.getElementById('sel-ingredient-wrap')!;
  if (selected < 0) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  const st = draft.layout[selected];
  (document.getElementById('sel-x') as HTMLInputElement).value = String(st.x);
  (document.getElementById('sel-y') as HTMLInputElement).value = String(st.y);
  (document.getElementById('sel-label') as HTMLInputElement).value = st.label ?? '';
  ingWrap.style.display = st.kind === 'ingredient' ? 'block' : 'none';
  if (st.kind === 'ingredient') {
    (document.getElementById('sel-ingredient') as HTMLSelectElement).value = st.ingredient ?? '';
  }
}

function buildPalette(): void {
  const wrap = document.getElementById('palette')!;
  for (const item of PAL_ITEMS) {
    const btn = document.createElement('button');
    btn.className = 'pal-btn';
    const img = document.createElement('img');
    img.src = item.img;
    img.alt = '';
    const span = document.createElement('span');
    span.textContent = item.label;
    btn.append(img, span);
    btn.addEventListener('click', () => {
      if (placing === item) {
        placing = null;
        btn.classList.remove('active');
      } else {
        placing = item;
        document.querySelectorAll('.pal-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
      }
      render();
    });
    wrap.appendChild(btn);
  }
}

function syncPoolForm(): void {
  const rows = document.querySelectorAll('.pool-row');
  [...Object.keys(RECIPES)].forEach((rid, i) => {
    const row = rows[i];
    if (!row) return;
    const st = poolState.get(rid)!;
    (row.querySelector('input[type=checkbox]') as HTMLInputElement).checked = st.on;
    (row.querySelector('input[type=number]') as HTMLInputElement).value = String(st.time);
  });
}

function buildPool(): void {
  const wrap = document.getElementById('pool-list')!;
  for (const r of Object.values(RECIPES)) {
    poolState.set(r.id, {
      on: draft.pool.some((p) => p.recipeId === r.id),
      time: draft.pool.find((p) => p.recipeId === r.id)?.timeLimit ?? 90,
    });
    const row = document.createElement('div');
    row.className = 'pool-row';
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = poolState.get(r.id)!.on;
    cb.addEventListener('change', () => {
      poolState.get(r.id)!.on = cb.checked;
    });
    const lbl = document.createElement('span');
    lbl.textContent = `${r.emoji} ${r.name}`;
    const time = document.createElement('input');
    time.type = 'number';
    time.min = '30';
    time.max = '300';
    time.value = String(poolState.get(r.id)!.time);
    time.addEventListener('change', () => {
      poolState.get(r.id)!.time = Number(time.value) || 90;
    });
    row.append(cb, lbl, time);
    wrap.appendChild(row);
  }
}

function buildIngredientSelect(): void {
  const sel = document.getElementById('sel-ingredient') as HTMLSelectElement;
  for (const id of INGREDIENT_IDS) {
    const opt = document.createElement('option');
    opt.value = id;
    opt.textContent = INGREDIENTS[id].name;
    sel.appendChild(opt);
  }
  sel.addEventListener('change', () => {
    if (selected < 0) return;
    draft.layout[selected].ingredient = sel.value as IngredientId;
    render();
  });
}

function buildLoadSelect(): void {
  const sel = document.getElementById('load-select') as HTMLSelectElement;
  const ph = document.createElement('option');
  ph.value = '';
  ph.textContent = '— elegir —';
  sel.appendChild(ph);
  for (const w of WORLDS) {
    for (const s of w.screens) {
      const opt = document.createElement('option');
      opt.value = `${w.id}/${s.id}`;
      opt.textContent = `${w.emoji} ${s.name}`;
      sel.appendChild(opt);
    }
  }
  sel.addEventListener('change', () => {
    const [wid, sid] = sel.value.split('/');
    const w = WORLDS.find((x) => x.id === wid);
    const s = w?.screens.find((x) => x.id === sid);
    if (!s) return;
    draft = {
      id: s.id,
      name: s.name,
      maxActiveOrders: s.maxActiveOrders,
      pool: clone(s.pool),
      layout: clone(s.layout),
    };
    for (const [rid, st] of poolState) {
      const p = draft.pool.find((x) => x.recipeId === rid);
      st.on = Boolean(p);
      if (p) st.time = p.timeLimit;
    }
    refreshForm();
    selected = -1;
    syncSelBox();
    render();
    toast(`Cargada: ${s.name}`);
  });
}

function refreshForm(): void {
  (document.getElementById('scr-id') as HTMLInputElement).value = draft.id;
  (document.getElementById('scr-name') as HTMLInputElement).value = draft.name;
  (document.getElementById('scr-orders') as HTMLInputElement).value = String(draft.maxActiveOrders);
  for (const [rid, st] of poolState) {
    const p = draft.pool.find((x) => x.recipeId === rid);
    st.on = Boolean(p);
    if (p) st.time = p.timeLimit;
  }
  syncPoolForm();
}

function collectForm(): void {
  draft.id = (document.getElementById('scr-id') as HTMLInputElement).value || 'mi-nivel';
  draft.name = (document.getElementById('scr-name') as HTMLInputElement).value || 'Mi pantalla';
  draft.maxActiveOrders = Math.max(
    1,
    Number((document.getElementById('scr-orders') as HTMLInputElement).value) || 1,
  );
  draft.pool = [...poolState.entries()]
    .filter(([, st]) => st.on)
    .map(([rid, st]) => ({ recipeId: rid, timeLimit: st.time }));
}

function tsSnippet(): string {
  collectForm();
  const layout = draft.layout
    .map((st) => {
      const parts = [`kind: '${st.kind}'`, `x: ${st.x}`, `y: ${st.y}`];
      if (st.ingredient) parts.push(`ingredient: '${st.ingredient}'`);
      if (st.label && st.kind !== 'ingredient') parts.push(`label: '${st.label}'`);
      return `      { ${parts.join(', ')} },`;
    })
    .join('\n');
  const pool = draft.pool
    .map((p) => `          { recipeId: '${p.recipeId}', timeLimit: ${p.timeLimit} },`)
    .join('\n');
  return [
    `Añade esta pantalla dentro de \`screens: [...]\` del mundo en src/game/data/worlds.ts:`,
    '',
    '```ts',
    '  {',
    `    id: '${draft.id}',`,
    `    name: '${draft.name}',`,
    `    maxActiveOrders: ${draft.maxActiveOrders},`,
    '    pool: [',
    pool,
    '    ],',
    '    layout: [',
    layout,
    '    ],',
    '  },',
    '```',
  ].join('\n');
}

document.getElementById('sel-delete')!.addEventListener('click', () => {
  if (selected < 0) return;
  draft.layout.splice(selected, 1);
  selected = -1;
  syncSelBox();
  render();
});
document.getElementById('sel-x')!.addEventListener('change', (e) => {
  if (selected < 0) return;
  draft.layout[selected].x = Number((e.target as HTMLInputElement).value) || 40;
  clampPos(draft.layout[selected]);
  render();
});
document.getElementById('sel-y')!.addEventListener('change', (e) => {
  if (selected < 0) return;
  draft.layout[selected].y = Number((e.target as HTMLInputElement).value) || 120;
  clampPos(draft.layout[selected]);
  render();
});
document.getElementById('sel-label')!.addEventListener('change', (e) => {
  if (selected < 0) return;
  const v = (e.target as HTMLInputElement).value.trim();
  if (v) draft.layout[selected].label = v;
  else delete draft.layout[selected].label;
  render();
});

document.getElementById('btn-save')!.addEventListener('click', () => {
  collectForm();
  localStorage.setItem(STORE_KEY, JSON.stringify(draft));
  toast('Borrador guardado');
});
document.getElementById('btn-load-draft')!.addEventListener('click', () => {
  const raw = localStorage.getItem(STORE_KEY);
  if (!raw) {
    toast('No hay borrador guardado');
    return;
  }
  draft = JSON.parse(raw) as Draft;
  refreshForm();
  selected = -1;
  syncSelBox();
  render();
  toast('Borrador cargado');
});
document.getElementById('btn-json')!.addEventListener('click', () => {
  collectForm();
  const blob = new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `${draft.id}.json`;
  a.click();
  URL.revokeObjectURL(a.href);
});
document.getElementById('btn-ts')!.addEventListener('click', async () => {
  await navigator.clipboard.writeText(tsSnippet());
  toast('Snippet TS copiado');
});
document.getElementById('btn-import')!.addEventListener('click', () => {
  try {
    const parsed = JSON.parse(
      (document.getElementById('json-area') as HTMLTextAreaElement).value,
    ) as Draft;
    if (!Array.isArray(parsed.layout)) throw new Error('sin layout');
    draft = parsed;
    refreshForm();
    selected = -1;
    syncSelBox();
    render();
    toast('JSON importado');
  } catch {
    toast('JSON no válido');
  }
});
document.getElementById('btn-clear')!.addEventListener('click', () => {
  draft.layout = [];
  draft.pool = [];
  selected = -1;
  syncSelBox();
  render();
});

async function boot(): Promise<void> {
  const urls = [
    ...PAL_ITEMS.map((p) => p.img),
    ...new Set(PAL_ITEMS.map((p) => STATION_IMG(p.kind))),
    'assets/floor.png',
    'assets/floor-b.png',
    'assets/floor-rune.png',
    'assets/floor-crack.png',
    'assets/wall-face.png',
    'assets/wall-top.png',
  ];
  await loadImages([...new Set(urls)]);
  buildPalette();
  buildPool();
  buildIngredientSelect();
  buildLoadSelect();
  render();
}

void boot();
