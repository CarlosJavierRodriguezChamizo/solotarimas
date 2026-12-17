const VIEWS = window.VIEWS;
const $ = (s) => document.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on')) n.addEventListener(k.slice(2), v); else n.setAttribute(k, v);
  }
  kids.forEach((c) => n.append(c));
  return n;
};

/* ---------- Almacén de comentarios (sin servicios externos) ----------
   - comentarios.json (en el repositorio): comentarios ya consolidados, visibles para todos.
   - localStorage: lo que se escribe en este navegador (más cambios de estado).
   - Exportar / Importar: pasan los comentarios de un navegador a otro mediante un archivo .json. */
async function makeStore() {
  const KL = 'st-comentarios-local', KR = 'st-comentarios-estado';
  const rd = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || d); } catch (e) { return JSON.parse(d); } };
  const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  let base = [];
  try { const r = await fetch('comentarios.json?v=' + Date.now(), { cache: 'no-store' }); if (r.ok) base = await r.json(); } catch (e) {}
  if (!Array.isArray(base)) base = [];
  const subs = new Set();
  const merged = () => {
    const map = new Map(); const over = rd(KR, '{}');
    [...base, ...rd(KL, '[]')].forEach((c) => { if (c && c.id && !map.has(c.id)) map.set(c.id, { ...c }); });
    return [...map.values()].map((c) => (c.id in over ? { ...c, resolved: over[c.id] } : c));
  };
  const emit = () => subs.forEach((cb) => cb(merged()));
  window.addEventListener('storage', emit);
  return {
    baseCount: base.length,
    subscribe(cb) { subs.add(cb); cb(merged()); return () => subs.delete(cb); },
    async add(c) { const l = rd(KL, '[]'); l.push({ ...c, id: 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), createdAt: Date.now() }); wr(KL, l); emit(); },
    async setResolved(id, resolved) { const o = rd(KR, '{}'); o[id] = resolved; wr(KR, o); emit(); },
    exportAll() { return merged().sort((a, b) => a.createdAt - b.createdAt); },
    async importFiles(files) {
      let added = 0; const l = rd(KL, '[]'); const have = new Set(merged().map((c) => c.id)); const o = rd(KR, '{}');
      for (const f of files) {
        let arr; try { arr = JSON.parse(await f.text()); } catch (e) { continue; }
        if (!Array.isArray(arr)) continue;
        arr.forEach((c) => {
          if (!c || !c.id || typeof c.text !== 'string' || !c.view) return;
          if (!have.has(c.id)) { l.push({ id: String(c.id), view: String(c.view), device: c.device === 'mobile' ? 'mobile' : 'desktop', x: +c.x || 0, y: +c.y || 0, text: c.text.slice(0, 1500), author: String(c.author || '').slice(0, 60), resolved: !!c.resolved, createdAt: +c.createdAt || Date.now() }); have.add(c.id); added++; }
          else if (c.resolved === true) o[c.id] = true;
        });
      }
      wr(KL, l); wr(KR, o); emit(); return added;
    },
  };
}

/* ---------- Estado ---------- */
const st = { view: VIEWS[0].id, device: 'desktop', mode: 'nav', filter: 'open', all: [], sel: null, draft: null };
let store;

const viewById = (id) => VIEWS.find((v) => v.id === id);
const fmt = (t) => new Date(t).toLocaleString('es-ES', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

function parseHash() {
  const [, id, dev] = (location.hash || '').split('/');
  const v = viewById(id) || VIEWS[0];
  st.view = v.id;
  st.device = dev === 'mobile' && v.dev.mobile ? 'mobile' : 'desktop';
  st.sel = null; st.draft = null; $('#pop').hidden = true;
}
const go = (id, dev) => { location.hash = `#/${id}/${dev}`; };

/* ---------- Render ---------- */
function listFor(viewId, device) {
  return st.all.filter((c) => c.view === viewId && c.device === device).sort((a, b) => a.createdAt - b.createdAt);
}
function renderViews() {
  const nav = $('#views'); nav.textContent = ''; let g = '';
  for (const v of VIEWS) {
    if (v.group !== g) { g = v.group; nav.append(el('h3', { text: g })); }
    const open = st.all.filter((c) => c.view === v.id && !c.resolved).length;
    const a = el('a', { href: `#/${v.id}/${st.device}`, class: v.id === st.view ? 'on' : '' }, el('span', { text: v.title }));
    if (open) a.append(el('b', { text: String(open) }));
    nav.append(a);
  }
}
function renderStage() {
  const v = viewById(st.view); const d = v.dev[st.device];
  const stage = $('#stage'); stage.className = 'stage mode-' + st.mode; stage.textContent = '';
  const sheet = el('div', { class: 'sheet ' + st.device });
  sheet.append(el('img', { src: `img/${d.img}.webp`, width: d.w, height: d.h, alt: v.title, draggable: 'false' }));
  d.hs.forEach(([dest, l, t, w, h]) => {
    const dv = viewById(dest);
    const a = el('a', { class: 'hs', href: `#/${dest}/${dv && dv.dev[st.device] ? st.device : 'desktop'}`, 'aria-label': 'Ir a ' + (dv ? dv.title : dest) });
    a.style.cssText = `left:${l}%;top:${t}%;width:${w}%;height:${h}%`;
    sheet.append(a);
  });
  const mine = listFor(st.view, st.device);
  mine.forEach((c, i) => {
    if (st.filter === 'open' && c.resolved && c.id !== st.sel) return;
    const p = el('div', { class: 'pin' + (c.resolved ? ' done' : '') + (c.id === st.sel ? ' sel' : ''), title: c.author + ': ' + c.text }, el('span', { text: String(i + 1) }));
    p.style.cssText = `left:${c.x}%;top:${c.y}%`;
    p.addEventListener('click', (e) => { e.stopPropagation(); select(c.id); });
    sheet.append(p);
  });
  if (st.draft) {
    const p = el('div', { class: 'pin draft' }, el('span', { text: '+' }));
    p.style.cssText = `left:${st.draft.x}%;top:${st.draft.y}%`; sheet.append(p);
  }
  sheet.addEventListener('click', onSheetClick);
  stage.append(sheet);
}
function renderPanel() {
  const v = viewById(st.view);
  $('#panel-title').textContent = 'Comentarios';
  const ul = $('#clist'); ul.textContent = '';
  const mine = listFor(st.view, st.device);
  const shown = mine.map((c, i) => ({ c, n: i + 1 })).filter(({ c }) => st.filter === 'all' || !c.resolved);
  if (!shown.length) ul.append(el('li', { class: 'hint', text: st.filter === 'open' ? 'No hay comentarios abiertos en esta vista.' : 'Aún no hay comentarios en esta vista.' }));
  shown.forEach(({ c, n }) => {
    const li = el('li', { class: 'c' + (c.resolved ? ' done' : '') + (c.id === st.sel ? ' sel' : ''), onclick: () => select(c.id) },
      el('header', {}, el('span', { class: 'n', text: String(n) }), el('strong', { text: c.author }), el('span', { text: fmt(c.createdAt) })),
      el('p', { text: c.text }),
      el('footer', {}, el('span', { text: c.resolved ? 'Resuelto' : 'Abierto' }),
        el('button', { onclick: (e) => { e.stopPropagation(); store.setResolved(c.id, !c.resolved).catch(fail); }, text: c.resolved ? 'Reabrir' : 'Marcar resuelto' })));
    ul.append(li);
  });
  const total = st.all.filter((c) => !c.resolved).length;
  $('#count-open').textContent = String(total);
  $('#hint').textContent = st.mode === 'comment' ? 'Haz clic en el diseño para colocar un comentario.' : 'Activa «Comentar» y haz clic en el punto del diseño que quieras cambiar.';
}
function renderControls() {
  document.querySelectorAll('#seg-device button').forEach((b) => {
    b.classList.toggle('on', b.dataset.device === st.device);
    b.disabled = b.dataset.device === 'mobile' && !viewById(st.view).dev.mobile;
  });
  document.querySelectorAll('#seg-mode button').forEach((b) => b.classList.toggle('on', b.dataset.mode === st.mode));
  document.querySelectorAll('#seg-filter button').forEach((b) => b.classList.toggle('on', b.dataset.f === st.filter));
}
function renderAll() { renderControls(); renderViews(); renderStage(); renderPanel(); }
function renderData() { renderViews(); renderStage(); renderPanel(); }

function select(id) {
  st.sel = id; renderStage(); renderPanel();
  const pin = document.querySelector('.pin.sel'); if (pin) pin.scrollIntoView({ block: 'center', behavior: 'smooth' });
}
function fail(e) { console.error(e); alert('No se pudo guardar el comentario.'); }

/* ---------- Crear comentario ---------- */
function onSheetClick(e) {
  if (st.mode !== 'comment') return;
  const name = $('#who').value.trim();
  if (!name) { $('#who').focus(); alert('Escribe tu nombre arriba para poder comentar.'); return; }
  const r = e.currentTarget.getBoundingClientRect();
  st.draft = { x: +(((e.clientX - r.left) / r.width) * 100).toFixed(3), y: +(((e.clientY - r.top) / r.height) * 100).toFixed(3) };
  renderStage();
  const pop = $('#pop'); pop.hidden = false;
  pop.style.left = Math.min(e.clientX + 14, innerWidth - 320) + 'px';
  pop.style.top = Math.min(e.clientY - 10, innerHeight - 190) + 'px';
  $('#pop-text').value = ''; $('#pop-text').focus();
}
function closePop() { st.draft = null; $('#pop').hidden = true; renderStage(); }
async function savePop() {
  const text = $('#pop-text').value.trim(); const author = $('#who').value.trim();
  if (!text || !st.draft || !author) return;
  const c = { view: st.view, device: st.device, x: st.draft.x, y: st.draft.y, text, author, resolved: false };
  $('#pop').hidden = true; st.draft = null;
  try { await store.add(c); } catch (e) { fail(e); }
}

/* ---------- Arranque ---------- */
async function init() {
  const who = $('#who'); try { who.value = localStorage.getItem('st-nombre') || ''; } catch (e) {}
  who.addEventListener('input', () => { try { localStorage.setItem('st-nombre', who.value.trim()); } catch (e) {} });
  document.querySelectorAll('#seg-device button').forEach((b) => b.addEventListener('click', () => go(st.view, b.dataset.device)));
  document.querySelectorAll('#seg-mode button').forEach((b) => b.addEventListener('click', () => { st.mode = b.dataset.mode; if (st.mode === 'nav') { st.draft = null; $('#pop').hidden = true; } renderAll(); }));
  document.querySelectorAll('#seg-filter button').forEach((b) => b.addEventListener('click', () => { st.filter = b.dataset.f; renderAll(); }));
  $('#toggle-panel').addEventListener('click', () => $('#panel').classList.toggle('open'));
  $('#pop-cancel').addEventListener('click', closePop);
  $('#pop-save').addEventListener('click', savePop);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
  window.addEventListener('hashchange', () => { parseHash(); renderAll(); window.scrollTo(0, 0); $('#stage').scrollTop = 0; });
  parseHash();
  store = await makeStore();
  const b = $('#banner'); b.hidden = false;
  b.textContent = 'Tus comentarios se guardan en este navegador. Cuando termines, pulsa «Exportar» y envía el archivo a quien te ha pasado el diseño.';
  store.subscribe((list) => { st.all = list; renderData(); renderControls(); });
  $('#btn-export').addEventListener('click', () => {
    const data = store.exportAll();
    if (!data.length) { alert('Todavía no hay comentarios que exportar.'); return; }
    const who = ($('#who').value.trim() || 'comentarios').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'comentarios';
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = el('a', { href: URL.createObjectURL(blob), download: `comentarios-${who}-${new Date().toISOString().slice(0, 10)}.json` });
    document.body.append(a); a.click(); a.remove();
  });
  $('#btn-import').addEventListener('click', () => $('#file-import').click());
  $('#file-import').addEventListener('change', async (e) => {
    const n = await store.importFiles([...e.target.files]); e.target.value = '';
    alert(n ? `Se han añadido ${n} comentario(s).` : 'No había comentarios nuevos en ese archivo.');
  });
  renderAll();
}
init();
