'use strict';
const $ = (s) => document.querySelector(s);
const ENGINE = {midjourney: 'Midjourney', ideogram: 'Ideogram', kling: 'Kling', flow: 'Flow', chatgpt: 'ChatGPT', stable_diffusion: 'Stable Diffusion',
  instagram: 'Instagram', facebook: 'פייסבוק', sora: 'Sora', bing: 'Bing', gemini: 'Gemini', firefly: 'Firefly', unknown: 'לא ידוע',
  daily_briefing: 'סיכום יומי', j_ai_finish_download: 'הורדות', e_version: 'גרסאות', e_review: 'סקירה'};
const PALETTE = ['#2f5fa7', '#1f6f5c', '#b0562a', '#7a5aa8', '#a07a14', '#b23b3b', '#3a8aa8', '#6b8e23'];
const MONTH_HE = ['ינו׳', 'פבר׳', 'מרץ', 'אפר׳', 'מאי', 'יוני', 'יולי', 'אוג׳', 'ספט׳', 'אוק׳', 'נוב׳', 'דצמ׳'];
const eng = (e) => ENGINE[e] || e;
const fmtMonth = (m) => { const [y, mo] = m.split('-'); return MONTH_HE[+mo - 1] + ' ' + y; };
const el = (tag, attrs = {}, kids = []) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) k === 'text' ? n.textContent = v : n.setAttribute(k, v);
  for (const c of [].concat(kids)) if (c) n.append(c);
  return n;
};
let D, shown = 0, filtered = [], colorOf = {};
const PAGE = 120;

Promise.all([fetch('data.json').then((r) => r.json()), fetch('milestones.json').then((r) => r.json()),
  fetch('youtube.json').then((r) => r.json()).catch(() => ({videos: [], playlists: [], channel: {}}))]).then(([d, ms, yt]) => init(d, ms, yt));

let MS = [], YT = {videos: [], playlists: [], channel: {}};
const ytThumb = (v) => `https://i.ytimg.com/vi/${v.id}/mqdefault.jpg`, ytUrl = (v) => `https://www.youtube.com/watch?v=${v.id}`;
const fmtDate = (d) => { const p = d.split('-'); return p.length === 3 ? `${+p[2]}.${+p[1]}.${p[0]}` : fmtMonth(d); };
const inRange = (m, from, to) => m.d.slice(0, 7) >= from && m.d.slice(0, 7) <= to;

function init(d, ms, yt) {
  D = d; MS = ms; YT = yt;
  const top = Object.keys(D.engines).slice(0, 7);
  top.forEach((e, i) => colorOf[e] = PALETTE[i]);
  colorOf.other = '#8a8a8a';
  const months = Object.keys(D.by_month);
  $('#stats').append(...[
    [D.total.toLocaleString('he'), 'יצירות בארכיון'], [Object.keys(D.engines).length, 'כלים וערוצים'],
    [months[0].slice(0, 4) + ' עד ' + months.at(-1).slice(0, 4), 'טווח שנים'], [D.items.length.toLocaleString('he'), 'יצירות מוצגות כאן'],
  ].map(([b, s]) => el('div', {class: 'stat'}, [el('b', {text: b}), el('span', {text: s})])));
  renderPeriods(); renderBars(months, top); renderMilestones(); renderPromptLen(); initCompare(months); initExplore(months);
  $('#foot').textContent = `נבנה ${D.built.slice(0, 10)}. ${D.undated.toLocaleString('he')} יצירות בארכיון חסרות תאריך ולכן אינן מופיעות בציר הזמן.`;
  renderFeatured(); renderShare(); renderYouTube(); openFromHash();
  $('#lbx').onclick = closeLb; $('#lb').onclick = (e) => { if (e.target.id === 'lb') closeLb(); };
  $('#lbprev').onclick = () => stepLb(-1); $('#lbnext').onclick = () => stepLb(1);
  document.addEventListener('keydown', (e) => {
    if ($('#lb').hidden) return;
    if (e.key === 'Escape') closeLb(); else if (e.key === 'ArrowRight') stepLb(-1); else if (e.key === 'ArrowLeft') stepLb(1);
  });
}

function tile(w, withCap, list) {
  const im = el('div', {class: 'im'}, [el('img', {src: 'thumbs/' + w.t, loading: 'lazy', alt: w.p ? w.p.slice(0, 80) : eng(w.e)})]);
  if (w.k === 'v') im.append(el('span', {class: 'play', text: '▶ וידאו'}));
  if (w.sel) im.append(el('span', {class: 'star', text: '★ נבחרת'}));
  const b = el('button', {class: 'work', type: 'button'}, [im, withCap ? el('div', {class: 'cap', text: withCap}) : null]);
  b.onclick = () => openLb(w, list);
  return b;
}

function renderPeriods() {
  const box = $('#periods');
  for (const p of D.periods) {
    const strip = el('div', {class: 'strip'}, p.works.map((w) => tile(w, [w.role, w.why].filter(Boolean).join(' · '), p.works)));
    const inP = MS.filter((m) => inRange(m, p.from, p.to));
    const msBox = inP.length ? el('div', {class: 'msrow'}, [el('b', {text: 'אבני דרך של הכלים בתקופה'}),
      ...inP.map((m) => el('span', {class: 'mschip', title: m.n, text: fmtDate(m.d) + ' · ' + m.t}))]) : null;
    const vids = YT.videos.filter((v) => v.pl === 'AI Art' && v.d.slice(0, 7) >= p.from && v.d.slice(0, 7) <= p.to);
    const ytBox = vids.length ? el('div', {class: 'ytrow'}, [el('b', {text: `בערוץ היוטיוב בתקופה (${vids.length})`}),
      ...vids.slice(0, 8).map((v) => ytCard(v, true)),
      vids.length > 8 ? el('a', {class: 'link', href: '#youtube', text: `עוד ${vids.length - 8} בספרייה`}) : null]) : null;
    box.append(el('article', {class: 'period'}, [
      el('h3', {text: p.title}), el('div', {class: 'dates', text: p.from + ' → ' + p.to}), msBox,
      el('div', {class: 'facts'}, [
        fact('כלים בתקופה', p.tools), fact('מה עשיתי', p.creator), fact('ציונים', p.scores),
        el('div', {}, [el('b', {text: 'מי אחראי להתקדמות'}), el('span', {class: 'badge ' + p.attribution, text: (D.axes[p.attribution] || p.attribution)}),
          el('div', {text: p.why_attr})]),
      ]), strip, ytBox]));
  }
}

function ytCard(v, small) {
  return el('a', {class: 'ytc' + (small ? ' sm' : ''), href: ytUrl(v), target: '_blank', rel: 'noopener', title: v.t}, [
    el('img', {src: ytThumb(v), loading: 'lazy', alt: ''}), el('span', {class: 'ytt', text: v.t}), el('span', {class: 'ytd', text: fmtDate(v.d)})]);
}
let ytShown = 0;
function renderYouTube() {
  const box = $('#ytbox'); if (!YT.videos.length) { $('#youtube').hidden = true; return; }
  const ai = YT.videos.filter((v) => v.pl === 'AI Art').sort((a, b) => b.d.localeCompare(a.d));
  const ch = YT.channel, pls = YT.playlists;
  $('#ytlinks').append(el('a', {class: 'btn inline', href: ch.url + '?sub_confirmation=1', target: '_blank', rel: 'noopener', text: 'לערוץ ולהרשמה'}),
    ...pls.map((p) => el('a', {class: 'link', href: 'https://www.youtube.com/playlist?list=' + p.id, target: '_blank', rel: 'noopener', text: `${p.name} (${p.count} סרטונים)`})));
  const ph = el('button', {class: 'ytplay', type: 'button'}, [el('img', {src: ytThumb(ai[0]), alt: ''}), el('span', {text: '▶ ניגון הפלייליסט AI Art'})]);
  ph.onclick = () => ph.replaceWith(el('iframe', {src: `https://www.youtube-nocookie.com/embed/videoseries?list=${pls[0].id}&autoplay=1`, allow: 'autoplay; encrypted-media; picture-in-picture', allowfullscreen: '', title: 'AI Art'}));
  $('#ytplayer').append(ph);
  const grid = $('#ytgrid'), more = $('#ytmore');
  const draw = () => { grid.append(...ai.slice(ytShown, ytShown + 24).map((v) => ytCard(v))); ytShown += 24; more.hidden = ytShown >= ai.length; };
  more.onclick = draw; draw();
  $('#ytcount').textContent = `${ai.length} סרטונים מתוך ${pls[0].count} בפלייליסט, מהחדש לישן`;
}
const fact = (t, v) => el('div', {}, [el('b', {text: t}), el('span', {text: v || '—'})]);

function renderBars(present, top) {
  const months = [];                              // continuous axis: months with no works still take their place
  for (let [y, m] = present[0].split('-').map(Number); `${y}-${String(m).padStart(2, '0')}` <= present.at(-1); m === 12 ? (y++, m = 1) : m++) months.push(`${y}-${String(m).padStart(2, '0')}`);
  const W = 1100, H = 320, L = 40, B = 34, T = 30, bw = (W - L) / months.length;
  const keyOf = (e) => top.includes(e) ? e : 'other';
  const keys = [...top, 'other'];
  const max = Math.max(...present.map((m) => Object.values(D.by_month[m]).reduce((a, b) => a + b, 0)));
  const svg = $('#bars'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let s = '';
  for (let i = 0; i <= 4; i++) { const y = T + (H - B - T) * (1 - i / 4); s += `<line x1="${L}" x2="${W}" y1="${y}" y2="${y}" stroke="currentColor" opacity=".12"/><text x="${L - 6}" y="${y + 4}" text-anchor="end">${Math.round(max * i / 4)}</text>`; }
  months.forEach((m, i) => {
    const agg = {}; for (const [e, n] of Object.entries(D.by_month[m] || {})) agg[keyOf(e)] = (agg[keyOf(e)] || 0) + n;
    let y = H - B; const x = L + i * bw;
    for (const k of keys) if (agg[k]) {
      const h = agg[k] / max * (H - B - T); y -= h;
      s += `<rect class="bar" data-m="${m}" x="${x + 1}" y="${y}" width="${bw - 2}" height="${h}" fill="${colorOf[k]}"><title>${fmtMonth(m)} · ${eng(k) === 'other' ? 'אחר' : eng(k)}: ${agg[k]}</title></rect>`;
    }
    if (m.endsWith('-01') || i === 0) s += `<text x="${x + bw / 2}" y="${H - 14}" text-anchor="middle">${m.slice(0, 4)}</text>`;
  });
  MS.forEach((ms, n) => {
    const i = months.indexOf(ms.d.slice(0, 7)); if (i < 0) return;
    const x = L + (i + (ms.d.length === 10 ? +ms.d.slice(8) / 31 : .5)) * bw;
    s += `<line x1="${x}" x2="${x}" y1="${T - 4}" y2="${H - B}" stroke="var(--user)" stroke-dasharray="3 3" opacity=".7"/>` +
      `<g class="ms" data-n="${n}"><circle cx="${x}" cy="${T - 12}" r="9" fill="var(--user)"/><text x="${x}" y="${T - 8}" text-anchor="middle" style="fill:#fff;font-weight:700">${n + 1}</text><title>${fmtDate(ms.d)} · ${ms.t}</title></g>`;
  });
  svg.innerHTML = s;
  svg.onclick = (e) => { const g = e.target.closest && e.target.closest('.ms'); if (g) { document.getElementById('ms' + g.dataset.n).scrollIntoView({block: 'center'}); return; }
    const m = e.target.dataset && e.target.dataset.m; if (m) { $('#fM').value = m; applyFilters(); location.hash = '#explore'; } };
  $('#legend').append(...keys.map((k) => el('span', {}, [el('i', {style: 'background:' + colorOf[k]}), document.createTextNode(k === 'other' ? 'אחר' : eng(k))])));
}

function renderMilestones() {
  $('#mslist').append(...MS.map((m, n) => el('li', {id: 'ms' + n}, [
    el('span', {class: 'msn', text: n + 1}), el('b', {text: m.t}),
    el('span', {class: 'dates', text: ' ' + fmtDate(m.d) + (m.prec === 'month' ? ' (בקירוב)' : '')}), el('div', {class: 'muted', text: m.n}),
    m.src ? el('a', {href: m.src, target: '_blank', rel: 'noopener', text: 'מקור'}) : null,
  ])));
}

function renderPromptLen() {
  const a = D.prompt_len, W = 1100, H = 240, L = 40, B = 30, T = 14;
  const max = Math.max(...a.map((x) => x.median_words));
  const px = (i) => L + (W - L - 20) * i / (a.length - 1), py = (v) => T + (H - B - T) * (1 - v / max);
  const pts = a.map((x, i) => `${px(i)},${py(x.median_words)}`).join(' ');
  let s = `<polyline points="${pts}" fill="none" stroke="var(--acc)" stroke-width="2.5"/>`;
  a.forEach((x, i) => { s += `<circle cx="${px(i)}" cy="${py(x.median_words)}" r="4" fill="var(--acc)"><title>${x.q}: חציון ${x.median_words} מילים (${x.n} פרומפטים)</title></circle><text x="${px(i)}" y="${H - 10}" text-anchor="middle">${x.q.replace('-', ' ')}</text>`; });
  for (let i = 0; i <= 4; i++) s += `<text x="${L - 6}" y="${py(max * i / 4) + 4}" text-anchor="end">${Math.round(max * i / 4)}</text>`;
  const svg = $('#plen'); svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.innerHTML = s;
}

function monthOptions(sel, months, withAll) {
  if (withAll) sel.append(el('option', {value: '', text: 'כל התקופה'}));
  months.forEach((m) => sel.append(el('option', {value: m, text: fmtMonth(m)})));
}
function engineOptions(sel) {
  sel.append(el('option', {value: '', text: 'כל הכלים'}));
  Object.keys(D.engines).forEach((e) => sel.append(el('option', {value: e, text: eng(e)})));
}

function initCompare(months) {
  const have = [...new Set(D.items.map((i) => i.d && i.d.slice(0, 7)).filter(Boolean))].sort();
  monthOptions($('#cmpA'), have); monthOptions($('#cmpB'), have); engineOptions($('#cmpE'));
  $('#cmpA').value = have.find((m) => m >= '2024-10') || have[0]; $('#cmpB').value = have.at(-1);
  const draw = () => {
    for (const [sel, out] of [['#cmpA', '#cmpAout'], ['#cmpB', '#cmpBout']]) {
      const m = $(sel).value, e = $('#cmpE').value;
      const list = D.items.filter((i) => i.d && i.d.startsWith(m) && (!e || i.e === e)).sort((a, b) => (b.s || 0) - (a.s || 0)).slice(0, 12);
      const box = $(out); box.replaceChildren(el('h3', {text: fmtMonth(m), style: 'grid-column:1/-1;margin:0'}), ...list.map((w) => tile(w, null, list)));
      if (!list.length) box.append(el('p', {class: 'muted', text: 'אין יצירות מוצגות בחודש הזה לכלי שנבחר.'}));
    }
  };
  ['#cmpA', '#cmpB', '#cmpE'].forEach((s) => $(s).onchange = draw); draw();
}

function initExplore(months) {
  engineOptions($('#fE')); monthOptions($('#fM'), months, true);
  ['#q', '#fE', '#fM', '#fT', '#fS'].forEach((s) => $(s).addEventListener('input', applyFilters));
  $('#more').onclick = () => renderMore();
  applyFilters();
}
function applyFilters() {
  const q = $('#q').value.trim().toLowerCase(), e = $('#fE').value, m = $('#fM').value, t = $('#fT').value, s = $('#fS').checked;
  filtered = D.items.filter((i) => (!e || i.e === e) && (!m || (i.d && i.d.startsWith(m))) && (!t || i.k === t) && (!s || i.sel) && (!q || i.p.toLowerCase().includes(q)));
  $('#count').textContent = filtered.length.toLocaleString('he') + ' יצירות';
  $('#grid').replaceChildren(); shown = 0; renderMore();
}
function renderMore() {
  $('#grid').append(...filtered.slice(shown, shown + PAGE).map((w) => tile(w, null, filtered))); shown += PAGE;
  $('#more').hidden = shown >= filtered.length;
}

let lbList = [], lbIdx = 0;
function openLb(w, list) {
  lbList = list && list.includes(w) ? list : [w]; lbIdx = lbList.indexOf(w); showLb();
}
function showLb() {
  const w = lbList[lbIdx];
  $('#lbimg').src = 'thumbs/' + w.t; $('#lbimg').alt = eng(w.e);
  const meta = [eng(w.e), w.d && fmtDate(w.d), w.k === 'v' ? 'וידאו (כאן מוצג פריים מייצג)' : null, w.s ? 'ציון ' + w.s : null].filter(Boolean).join(' · ');
  const t = $('#lbtxt'); t.replaceChildren(el('div', {text: meta}));
  if (w.why) t.append(el('p', {text: w.why}));
  if (w.p) t.append(el('div', {class: 'pr', text: w.p}));
  const share = el('button', {class: 'link', type: 'button', text: 'העתקת קישור ליצירה'});
  share.onclick = () => { const u = location.href.split('#')[0] + '#w=' + w.t; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => share.textContent = 'הקישור הועתק', () => prompt('קישור:', u)); };
  t.append(share);
  history.replaceState(null, '', '#w=' + w.t);
  $('#lbprev').hidden = $('#lbnext').hidden = lbList.length < 2;
  $('#lbpos').textContent = lbList.length > 1 ? `${lbIdx + 1} / ${lbList.length}` : '';
  $('#lb').hidden = false; $('#lbx').focus();
}
function stepLb(d) { if (lbList.length > 1) { lbIdx = (lbIdx + d + lbList.length) % lbList.length; showLb(); } }
function closeLb() { $('#lb').hidden = true; if (location.hash.startsWith('#w=')) history.replaceState(null, '', location.pathname); }

function renderShare() {
  const url = 'https://bezraz.github.io/my-ai-journey/', text = 'המסע שלי עם AI: ציר זמן אינטראקטיבי של היצירות שלי';
  const links = [['וואטסאפ', 'https://wa.me/?text=' + encodeURIComponent(text + ' ' + url)],
    ['פייסבוק', 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url)],
    ['לינקדאין', 'https://www.linkedin.com/sharing/share-offsite/?url=' + encodeURIComponent(url)],
    ['X', 'https://twitter.com/intent/tweet?text=' + encodeURIComponent(text) + '&url=' + encodeURIComponent(url)]];
  $('#share').append(...links.map(([n, h]) => el('a', {class: 'link', href: h, target: '_blank', rel: 'noopener', text: n})));
}

function renderFeatured() {
  const pool = D.items.filter((i) => i.sel && i.k === 'i' && i.d);
  const pick = Array.from({length: Math.min(8, pool.length)}, (_, n) => pool[Math.floor(n * pool.length / Math.min(8, pool.length))]);
  $('#featured').append(...pick.map((w) => tile(w, w.d.slice(0, 4), pick)));
}
function openFromHash() {
  if (!location.hash.startsWith('#w=')) return;
  const t = decodeURIComponent(location.hash.slice(3));
  const w = D.items.find((i) => i.t === t) || D.periods.flatMap((p) => p.works).find((i) => i.t === t);
  if (w) openLb(w, D.items.includes(w) ? D.items : null);
}
