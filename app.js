/* Dragon Frontiers Wiki. Працює і з диска (file://), тому дані підключаються як <script>, а не через fetch. */
(() => {
  const ROOT = document.documentElement.dataset.root || '', V = '?' + (document.documentElement.dataset.v || '');   // мітка збірки: після оновлення браузер не бере старе з кешу
  const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)];
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const W = window.W = { items: new Map(), sheets: {}, mods: {}, tags: {}, types: [], rec: {}, item: {}, pages: [] };
  const loaded = {};
  const load = f => loaded[f] ||= new Promise((ok, no) => { const s = document.createElement('script'); s.src = ROOT + 'data/' + f + '.js' + V; s.onload = ok; s.onerror = () => no(new Error(f)); document.head.append(s); });

  /* ---- дані: мод -> рядки "шлях|номер іконки|укр|англ" */
  W.index = (rows, mods) => {
    W.mods = mods;
    for (const [mod, text] of Object.entries(rows)) {
      const all = text.split('\n').map(l => l.split('|'));
      for (const [p, n, uk, en] of all) W.items.set(mod + ':' + p, { id: mod + ':' + p, mod, n: n === '' ? -1 : +n, uk, en, key: (uk + ' ' + en + ' ' + p).toLowerCase() });
    }
  };
  const name = it => it.uk || it.en || it.id;
  const icon = (id, px = 32) => {
    const it = W.items.get(id);
    if (!it || it.n < 0) return `<i class="i none"${px !== 32 ? ` style="--s:${px}px"` : ''}>${esc((it ? name(it) : id.split(':').pop())[0] || '?').toUpperCase()}</i>`;
    return `<i class="i" style="background-image:url(${ROOT}img/i/${it.mod}.webp${V});--x:${it.n % 32};--y:${it.n >> 5}${px !== 32 ? `;--s:${px}px` : ''}"></i>`;
  };
  const url = id => ROOT + 'item.html#' + id;

  /* ---- пошук */
  const dlg = $('#find'), box = $('#find input'), hits = $('#find .hits');
  let sel = 0;
  const open = async () => { if (dlg.open) return; dlg.showModal(); box.select(); await Promise.all([load('pages'), load('index')]).catch(() => 0); search(); };
  const score = (key, q) => { const i = key.indexOf(q); return i < 0 ? -1 : (i === 0 ? 0 : key[i - 1] === ' ' ? 1 : 3) + key.length / 400 + (/spawn_egg/.test(key) ? 9 : 0); };
  function search() {
    const q = box.value.trim().toLowerCase(); sel = 0;
    if (!q) { hits.innerHTML = '<p>Напиши назву дракона, боса, предмета чи мода. Можна українською або англійською.</p>'; return; }
    const words = q.split(/\s+/), fit = k => words.every(w => k.includes(w));
    const pg = W.pages.filter(p => fit(p[4])).map(p => [score(p[4], q), p]).sort((a, b) => a[0] - b[0]).slice(0, 14);
    const its = []; for (const it of W.items.values()) if (fit(it.key)) its.push([score(it.key, q), it]);
    its.sort((a, b) => a[0] - b[0]);
    hits.innerHTML = pg.map(([, p]) => `<a href="${ROOT}${p[1]}">${p[3] ? `<img src="${ROOT}${p[3]}" alt="" loading="lazy">` : ''}<span>${esc(p[0])}</span><span class="k">${p[2]}</span></a>`).join('')
      + its.slice(0, 40).map(([, it]) => `<a href="${url(it.id)}">${icon(it.id)}<span>${esc(name(it))}${it.uk && it.en && it.uk !== it.en ? `<small>${esc(it.en)}</small>` : ''}</span><span class="k">${esc(W.mods[it.mod] || it.mod)}</span></a>`).join('')
      || '<p>Нічого не знайшлось. Спробуй коротше слово або англійську назву.</p>';
    mark();
  }
  const mark = () => $$('a', hits).forEach((a, i) => { a.classList.toggle('on', i === sel); if (i === sel) a.scrollIntoView({ block: 'nearest' }); });
  if (dlg) {
    let t; box.addEventListener('input', () => { clearTimeout(t); t = setTimeout(search, 90); });
    $$('[data-find]').forEach(b => b.addEventListener('click', open));
    addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.code === 'KeyK' || e.key === '/' && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); open(); } });
    dlg.addEventListener('keydown', e => {
      const a = $$('a', hits);
      if (e.key === 'ArrowDown') sel = Math.min(a.length - 1, sel + 1); else if (e.key === 'ArrowUp') sel = Math.max(0, sel - 1); else if (e.key === 'Enter' && a[sel]) { a[sel].click(); return; } else return;
      e.preventDefault(); mark();
    });
    dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('a')) dlg.close(); });
  }

  /* ---- бічне меню, кнопка вгору */
  const side = $('.side'); $('.burger')?.addEventListener('click', () => side.classList.toggle('on'));
  document.addEventListener('click', e => { if (side?.classList.contains('on') && !e.target.closest('.side,.burger')) side.classList.remove('on'); });
  $('.side a.on')?.scrollIntoView({ block: 'center' });
  const up = $('.up'); if (up) { addEventListener('scroll', () => up.classList.toggle('on', scrollY > 700), { passive: true }); up.addEventListener('click', () => scrollTo({ top: 0 })); }

  /* ---- фільтри карток і таблиць: data-f="регіон тір ..." на елементі, data-v на кнопці */
  $$('.flt').forEach(f => {
    const list = $$(f.dataset.for + ' [data-f]'), state = {}; let q = '';
    const run = () => {
      for (const el of list) { const v = el.dataset.f.split(' '); el.hidden = !Object.values(state).every(s => !s || v.includes(s)) || (q && !(el.dataset.q || el.textContent).toLowerCase().includes(q)); if (el.hidden) el.style.display = 'none'; else el.style.display = ''; }
      $$(f.dataset.for).forEach(g => { const h = g.previousElementSibling; const any = $$('[data-f]', g).some(e => !e.hidden); g.style.display = any ? '' : 'none'; if (h && /H[23]/.test(h.tagName) && f.hasAttribute('data-heads')) h.style.display = any ? '' : 'none'; });
    };
    f.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const g = b.dataset.g || 'z'; $$('button', f).filter(x => (x.dataset.g || 'z') === g).forEach(x => x.classList.toggle('on', x === b)); state[g] = b.dataset.v; run(); });
    $('input', f)?.addEventListener('input', e => { q = e.target.value.trim().toLowerCase(); run(); });
  });

  /* ---- сторінка предмета */
  const slot = (alts, n, mb) => {
    if (!alts || !alts.length) return '<span class="slot"></span>';
    const a = alts[0];
    if (a[0] === '~') return `<span class="slot fl" title="${esc(a.slice(1))}${mb ? ' ' + mb + ' мБ' : ''}">${esc(a.split(':').pop().replace(/_/g, ' '))}</span>`;
    let list = alts.flatMap(x => x[0] === '#' ? (W.tags[x] || []) : [x]).filter(x => W.items.has(x));
    if (!list.length) return `<span class="slot fl" title="${esc(a)}">${esc(a.split(/[:/]/).pop().replace(/_/g, ' '))}</span>`;
    const it = W.items.get(list[0]), many = list.length > 1;
    const title = many ? 'Підійде будь-що: ' + list.slice(0, 8).map(x => name(W.items.get(x))).join(', ') + (list.length > 8 ? ' й ще ' + (list.length - 8) : '') : name(it);
    return `<a class="slot${many ? ' any' : ''}" href="${url(it.id)}" title="${esc(title)}"${many ? ` data-alt="${list.slice(0, 12).join(',')}"` : ''}>${icon(it.id)}${n > 1 ? `<em>${n}</em>` : ''}</a>`;
  };
  const recipe = r => {
    const [t, out, grid, w, extra, time, note] = r, [label, st] = W.types[t] || ['Рецепт'];
    const cols = w || Math.min(3, Math.max(1, Math.ceil(Math.sqrt(grid.length))));
    const s = g => g ? slot(g[0], g[1], g[2]) : '<span class="slot"></span>';
    return `<div class="rec"><div class="st">${st ? icon(st, 20) : ''}<span>${esc(label)}</span></div><div class="bd"><div class="grid" style="grid-template-columns:repeat(${cols},44px)">${grid.map(s).join('')}</div>`
      + `<span class="arr"></span><div class="grid">${out.map(o => slot([o[0]], o[1])).join('')}</div></div>`
      + (extra?.length || time || note || out.some(o => o[2]) ? `<div class="nt">${[extra?.length ? 'Ще потрібно: ' + extra.map(esc).join(', ') : '', time ? 'Час: ' + String(time).replace('.', ',') + ' с' : '', out.filter(o => o[2]).map(o => 'Шанс ' + o[2] + ' %').join(', '), note ? esc(note) : ''].filter(Boolean).join('. ')}</div>` : '') + '</div>';
  };
  const CH = 400;
  async function recipes(el, ids, step = 24) {
    let i = 0; const more = document.createElement('div'); more.className = 'flt'; const g = document.createElement('div'); g.className = 'recs'; el.append(g, more);
    const next = async () => {
      const part = ids.slice(i, i + step); i += step; await Promise.all([...new Set(part.map(n => Math.floor(n / CH)))].map(c => load('r' + c)));
      g.insertAdjacentHTML('beforeend', part.map(n => recipe(W.rec[Math.floor(n / CH)][n % CH])).join(''));
      more.innerHTML = i < ids.length ? `<button type="button">Показати ще (${ids.length - i})</button>` : '';
    };
    more.addEventListener('click', e => e.target.closest('button') && next()); await next();
  }
  const pct = p => p >= 1 ? 'завжди' : (p * 100 < 1 ? (p * 100).toFixed(2) : (p * 100).toFixed(p < .1 ? 1 : 0)).replace('.', ',') + ' %';
  /* розмітка текстів із wiki/items.py: {i:предмет|текст} {z:зона} {p:сторінка|текст} **жирне** */
  const ZN = { desert: 'Пустеля', pale: 'Pale', ice: 'Пермафрост', jungle: 'Джунглі', mana: 'Мана-смуга', hell: 'Пекло' };
  const rich = t => esc(t).replace(/\{i:([^}|]+)(?:\|([^}]*))?\}/g, (_, i, x) => { const q = W.items.get(i); return `<a class="it" href="${url(i)}">${icon(i, 20)}<span>${x || esc(q ? name(q) : i.split(':').pop().replace(/_/g, ' '))}</span></a>`; })
    .replace(/\{z:(\w+)\}/g, (_, z) => `<a class="tag" data-z="${z}" href="${ROOT}regions/${z}.html">${ZN[z]}</a>`)
    .replace(/\{p:([^}|]+)\|([^}]*)\}/g, (_, u, x) => `<a href="${ROOT}${u}">${x}</a>`).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  async function itemPage() {
    const el = $('#item'); if (!el) return;
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) { location.replace(ROOT + 'items.html'); return; }
    await Promise.all([load('index'), load('tags')]);
    const it = W.items.get(id);
    if (!it) { el.innerHTML = `<h1>Немає такого предмета</h1><p>У паку немає предмета <b>${esc(id)}</b>. Знайди потрібний через пошук: Ctrl K.</p>`; return; }
    await load('i/' + it.mod);
    const d = W.item[it.mod][id.slice(it.mod.length + 1)] || {}, nm = name(it);
    document.title = nm + ' · Dragon Frontiers Wiki';
    const meta = r => (r[1] || r[2] != null) ? `<span class="m">${[r[1] ? r[1] + (/\d/.test(r[1]) && !/≈/.test(r[1]) ? ' шт.' : '') : '', r[2] != null ? pct(r[2]) : ''].filter(Boolean).map(x => `<b>${esc(x)}</b>`).join('')}</span>` : '';
    const line = r => `<div class="ln2"><span>${rich(r[0])}</span>${meta(r)}</div>`;
    const get = (d.g || []).map(([k, L]) => `<dt>${esc(k)}</dt><dd>${L.slice(0, 8).map(line).join('')}${L.length > 8 ? `<details><summary>Показати ще ${L.length - 8}</summary>${L.slice(8).map(line).join('')}</details>` : ''}</dd>`).join('')
      + (d.o ? `<dt>Крафт</dt><dd><div class="ln2"><span>${d.g ? 'Або зроби сам' : 'Зроби сам'}: <a href="#${esc(id)}" data-to="ro">${d.o.length === 1 ? 'рецепт' : 'рецепти (' + d.o.length + ')'} нижче</a></span></div></dd>` : '');
    el.innerHTML = `<div class="crumb"><a href="${ROOT}index.html">Вікі</a><a href="${ROOT}items.html">Предмети</a><a href="${ROOT}mods/${it.mod}.html">${esc(W.mods[it.mod] || it.mod)}</a></div>`
      + `<aside class="info"><div class="ttl">${esc(nm)}</div><div class="pic">${icon(id, 128)}</div><dl><dt>Мод</dt><dd><a href="${ROOT}mods/${it.mod}.html">${esc(W.mods[it.mod] || it.mod)}</a></dd>${it.en && it.en !== nm ? `<dt>Англійською</dt><dd>${esc(it.en)}</dd>` : ''}<dt>Id</dt><dd class="sm">${esc(id)}</dd>${d.o ? `<dt>Рецептів</dt><dd>${d.o.length}</dd>` : ''}${d.u ? `<dt>Іде в рецепти</dt><dd>${d.un || d.u.length}</dd>` : ''}</dl></aside>`
      + `<h1>${esc(nm)}</h1>${it.en && it.en !== nm ? `<p class="alt">${esc(it.en)}</p>` : ''}`
      + (d.w || []).map((t, i) => `<p class="${i ? 'w2' : 'lead'}">${rich(t)}</p>`).join('')
      + (get ? `<h2>Де взяти</h2><dl class="get">${get}</dl>` : '')
      + (d.h?.length ? `<h2>Як використати</h2><ul class="use">${d.h.map(t => `<li>${rich(t)}</li>`).join('')}</ul>` : '')
      + (d.n || []).map(n => `<div class="note">${n.replaceAll('~/', ROOT)}</div>`).join('')
      + (d.o ? '<h2>Як зробити</h2><div id="ro"></div>' : '')
      + (d.u ? '<h2>Іде в рецепти</h2><div id="ru"></div>' : '');
    $('[data-to]', el)?.addEventListener('click', e => { e.preventDefault(); $('#ro').previousElementSibling.scrollIntoView({ behavior: 'smooth' }); });
    if (d.o) await recipes($('#ro'), d.o); if (d.u) await recipes($('#ru'), d.u);
  }
  if ($('#item')) { itemPage(); addEventListener('hashchange', () => { scrollTo(0, 0); itemPage(); }); }
  setInterval(() => $$('.slot[data-alt]').forEach(s => { const r = s.getBoundingClientRect(); if (r.bottom < 0 || r.top > innerHeight || s.matches(':hover')) return; const a = s.dataset.alt.split(','), k = s._k = ((s._k || 0) + 1) % a.length; const i = $('.i', s); if (i) i.outerHTML = icon(a[k]); s.href = url(a[k]); }), 1400);

  /* ---- пошук предметів на сторінці «Предмети» */
  const ib = $('#items-q');
  if (ib) {
    const out = $('#items-out'), run = async () => {
      await load('index'); const q = ib.value.trim().toLowerCase(); if (!q) { out.innerHTML = ''; return; }
      const ws = q.split(/\s+/), r = []; for (const it of W.items.values()) if (ws.every(w => it.key.includes(w))) r.push([score(it.key, q), it]);
      r.sort((a, b) => a[0] - b[0]);
      out.innerHTML = r.length ? `<p class="dim">Знайдено: ${r.length}</p><div class="items">${r.slice(0, 240).map(([, it]) => `<a class="it" href="${url(it.id)}">${icon(it.id)}<span>${esc(name(it))}</span></a>`).join('')}</div>` : '<p>Нічого не знайшлось. Спробуй коротше слово або англійську назву.</p>';
    }; let t; ib.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 120); });
  }

  /* ---- групи подарунків: речі показуємо, коли групу відкрили */
  $$('details.grp').forEach(d => d.addEventListener('toggle', async () => {
    const out = $('.items', d); if (!d.open || out.firstChild) return;
    await Promise.all([load('index'), load('gifts')]);
    const ids = W.gifts[d.dataset.g].split('|').flatMap(g => { const [m, l] = g.split(':'); return l.split(' ').map(p => m + ':' + p); });
    out.innerHTML = ids.map(i => W.items.get(i)).filter(Boolean).sort((a, b) => name(a).localeCompare(name(b), 'uk')).map(q => `<a class="it" href="${url(q.id)}">${icon(q.id, 20)}<span>${esc(name(q))}</span></a>`).join('');
  }));

  /* ---- мапа Целестії: тягнути, збільшувати; портрети розсуваються, а крапка лишається там, де НПС стоїть */
  $$('.cmap').forEach(m => {
    const box = $('.in', m), W0 = +m.dataset.w, [ox, oz] = m.dataset.o.split(',').map(Number), pins = $$('.pin', m).map(e => ({ e, b: $('b', e), x: +e.dataset.x + .5 - ox, z: +e.dataset.z + .5 - oz }));
    let k = 1, tx = 0, ty = 0, view = m.dataset.view.split(',').map(Number), live = false;
    const R = 34, unit = () => box.offsetWidth / W0;                                  // пікселів на блок при k = 1
    const draw = () => {
      const w = box.offsetWidth * k, h = box.offsetHeight * k, cw = m.clientWidth, ch = m.clientHeight, lim = (t, s, c) => s < c ? (c - s) / 2 : Math.min(c * .3, Math.max(c * .7 - s, t));
      tx = lim(tx, w, cw); ty = lim(ty, h, ch);
      box.style.transform = `translate(${tx}px,${ty}px) scale(${k})`; box.style.setProperty('--k', k); m.classList.toggle('near', unit() * k > 6);
      const s = unit() * k, P = pins.map(p => ({ X: p.x * s, Y: p.z * s, dx: 0, dy: 0 }));
      for (let n = 0; n < 60; n++) for (let i = 0; i < P.length; i++) for (let j = 0; j < i; j++) {
        const a = P[i], b = P[j]; let ux = a.X + a.dx - b.X - b.dx, uy = a.Y + a.dy - b.Y - b.dy, d = Math.hypot(ux, uy); if (d >= R) continue;
        if (d < .1) { ux = Math.cos(i); uy = Math.sin(i); d = 1; } const f = (R - Math.min(d, R)) / 2 / d; a.dx += ux * f; a.dy += uy * f; b.dx -= ux * f; b.dy -= uy * f;
      }
      P.forEach((p, i) => { const l = Math.hypot(p.dx, p.dy), st = pins[i].e.style; st.setProperty('--dx', p.dx.toFixed(1) + 'px'); st.setProperty('--dy', p.dy.toFixed(1) + 'px'); st.setProperty('--l', (l > 5 ? l : 0).toFixed(1) + 'px'); st.setProperty('--r', Math.atan2(p.dy, p.dx).toFixed(3) + 'rad'); });
    };
    const zoom = (f, x = m.clientWidth / 2, y = m.clientHeight / 2) => { const n = Math.min(24, Math.max(1, k * f)); tx = x - (x - tx) * n / k; ty = y - (y - ty) * n / k; k = n; draw(); };
    const go = ([x, z, span]) => { view = [x, z, span]; k = Math.min(24, Math.max(1, m.clientWidth / unit() / span)); tx = m.clientWidth / 2 - (x + .5 - ox) * unit() * k; ty = m.clientHeight / 2 - (z + .5 - oz) * unit() * k; draw(); };
    m.addEventListener('click', e => { const b = e.target.closest('[data-zoom]'); if (b) zoom(+b.dataset.zoom); });
    m.addEventListener('wheel', e => { if (!live && !e.ctrlKey) return; e.preventDefault(); const r = m.getBoundingClientRect(); zoom(e.deltaY < 0 ? 1.25 : .8, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    const on = new Map(); let moved = 0;
    m.addEventListener('pointerdown', e => { if (e.target.closest('button') || e.button) return; on.set(e.pointerId, [e.clientX, e.clientY]); moved = 0; live = true; });
    addEventListener('pointermove', e => {
      const p = on.get(e.pointerId); if (!p) return; const q = [e.clientX, e.clientY], r = m.getBoundingClientRect();
      if (on.size === 2) { const o = [...on].find(([i]) => i !== e.pointerId)[1], d = Math.hypot(p[0] - o[0], p[1] - o[1]); if (d > 1) zoom(Math.hypot(q[0] - o[0], q[1] - o[1]) / d, (q[0] + o[0]) / 2 - r.left, (q[1] + o[1]) / 2 - r.top); moved = 9; }
      else { tx += q[0] - p[0]; ty += q[1] - p[1]; moved += Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]); draw(); }
      on.set(e.pointerId, q);
    });
    ['pointerup', 'pointercancel'].forEach(t => addEventListener(t, e => on.delete(e.pointerId)));
    m.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse' && !on.size) live = false; });
    m.addEventListener('click', e => { if (moved > 6 && e.detail) e.preventDefault(); moved = 0; }, true); m.addEventListener('dragstart', e => e.preventDefault());
    $$('[data-go]').forEach(b => b.addEventListener('click', () => {
      const [x, z] = b.dataset.go.split(',').map(Number); go([x, z, 60]); m.scrollIntoView({ block: 'center', behavior: 'smooth' });
      pins.forEach(p => p.e.classList.toggle('on', +p.e.dataset.x === x && +p.e.dataset.z === z));
    }));
    if (!m.classList.contains('sm') && m.clientWidth < view[2] * 3) view = [4, -6, m.clientWidth / 3.4];   // телефон: спершу площа, а не все місто
    m.classList.add('js'); go(view); new ResizeObserver(() => go(view)).observe(m);
  });

  /* ---- зоряний пил: повільний, один шар, без нього, якщо людина просила менше руху */
  const c = $('#stars');
  if (c) {
    const x = c.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let S = [];
    const size = () => { c.width = innerWidth; c.height = innerHeight; S = Array.from({ length: Math.min(110, innerWidth / 13) }, () => ({ x: Math.random() * c.width, y: Math.random() * c.height, r: Math.random() * 1.5 + .4, v: Math.random() * .1 + .02, o: Math.random() * .5 + .15 })); };
    const col = getComputedStyle(document.body).getPropertyValue('--a').trim() || '#e8c069';
    const draw = () => { x.clearRect(0, 0, c.width, c.height); x.fillStyle = col; for (const s of S) { x.globalAlpha = s.o; x.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6); s.y -= s.v; if (s.y < 0) { s.y = c.height; s.x = Math.random() * c.width; } } };
    size(); addEventListener('resize', size); draw(); let last = 0;
    if (!calm) requestAnimationFrame(function f(t) { if (t - last > 40 && !document.hidden) { last = t; draw(); } requestAnimationFrame(f); });
  }
})();
