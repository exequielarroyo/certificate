const $ = id => document.getElementById(id);
const stage = $('stage'), slide = $('slide'), bar = $('bar');
const playBtn = $('playBtn'), pdfBtn = $('pdfBtn');
const W = 1400, H = 990;
const CERT_DATE = 'December 11, 2026';
let awards = [], idx = 0, playing = true, timer = null, started = 0, raf = null;
let layout = (new URLSearchParams(location.search).get('layout') || localStorage.getItem('layout')) === 'glass' ? 'glass' : 'classic';
const bgVideo = $('bgVideo');

function applyLayout() {
  stage.classList.toggle('glass', layout === 'glass');
  $('layout').value = layout;
  if (layout === 'glass') bgVideo.play().catch(() => {}); else bgVideo.pause();
  if (awards.length) show(idx, false);
}
$('layout').onchange = e => { layout = e.target.value; localStorage.setItem('layout', layout); applyLayout(); };

const DECO = (() => {
  // Coordinates traced from the reference art in a 1088x770 space; the right side is the left rotated 180°
  const ext = ([a, b, c]) => {
    const out = (p, q) => [p[0] - 40, p[1] + (p[1] - q[1]) / (q[0] - p[0]) * 40];
    return [out(a, b), b, out(c, b)];
  };
  const left = [[[0, 143], [168, 328], [0, 513]], [[0, 273], [60, 341], [0, 408]], [[0, 319], [131, 463], [0, 607]]].map(ext);
  const right = left.map(p => p.map(([x, y]) => [1088 - x, 754 - y]));
  const pl = list => list.map(p => `<polyline points="${p.map(q => q.join(',')).join(' ')}"/>`).join('');
  return `<svg class="deco" viewBox="0 0 1088 770" preserveAspectRatio="none">
    <defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="0" y1="125" x2="0" y2="640">
      <stop offset="0" stop-color="#e5d79a"/><stop offset="1" stop-color="#8bc53f"/>
    </linearGradient></defs>
    <polygon points="0,0 677,0 0,715" fill="#f8fcf4"/>
    <polygon points="0,0 430,0 167,247 0,72" fill="#f2f9ea"/>
    <polygon points="1088,770 411,770 1088,55" fill="#f8fcf4"/>
    <polygon points="1088,770 658,770 921,523 1088,698" fill="#f2f9ea"/>
    <g fill="none" stroke="url(#g)" stroke-width="23" stroke-linejoin="miter" stroke-miterlimit="10">${pl(left)}${pl(right)}</g>
  </svg>`;
})();

const SEAL = `<img class="seal trophy" src="assets/trophy.png">`;

const ORB = `<div class="seal orb"></div>`;

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function certHTML(a) {
  const sigs = (a.Signatories || '').split(';').filter(s => s.trim()).map(s => {
    const [n, t] = s.split('|');
    return `<div class="sig"><b>${esc(n)}</b><span>${esc(t)}</span></div>`;
  }).join('');
  const glass = layout === 'glass';
  return `<div class="cert ${glass ? 'glass' : ''}">${glass ? '<div class="panel"></div>' : DECO}
    <div class="logos"><img src="${LOGOS.beeline}"><img src="${LOGOS['beeline-ph']}"><img src="${LOGOS.npax}"></div>
    <div class="title"><span>${esc(a.Award)}</span></div>
    <div class="award">AWARD</div>
    <div class="presented">Proudly presented to</div>
    <div class="name">${esc(a.Employee)}</div>
    <div class="team">${esc(a.Team)}</div>
    <div class="line"></div>
    <div class="desc">${esc(a.Description)}</div>
    <div class="date">${CERT_DATE}</div>
    ${glass ? ORB : SEAL}
    <div class="sigline" ${sigs ? '' : 'hidden'}></div><div class="sigs">${sigs}</div>
  </div>`;
}

function fitCert(root) {
  const shrink = (el, tooBig, min) => {
    let s = parseFloat(getComputedStyle(el).fontSize);
    while (tooBig(el) && s > min) el.style.fontSize = (s -= 1) + 'px';
  };
  const title = root.querySelector('.title'), span = title.firstElementChild;
  const tooWide = () => span.offsetWidth > title.clientWidth;
  shrink(title, tooWide, 56);
  if (tooWide()) {
    title.style.whiteSpace = 'normal';
    title.style.lineHeight = '1.05';
    span.style.width = title.clientWidth + 'px';
    shrink(title, () => span.offsetHeight > title.clientHeight, 30);
    // balance lines: narrowest width that keeps the same line count
    const h = span.offsetHeight;
    let lo = 0, hi = title.clientWidth;
    while (hi - lo > 4) {
      const mid = (lo + hi) / 2;
      span.style.width = mid + 'px';
      if (span.offsetHeight > h) lo = mid; else hi = mid;
    }
    span.style.width = Math.ceil(hi) + 4 + 'px';
  }
  const wide = el => el.scrollWidth > el.clientWidth;
  shrink(root.querySelector('.name'), wide, 60);
  const desc = root.querySelector('.desc');
  const glass = root.classList.contains('glass');
  let fs = glass ? 26 : 29;
  desc.style.fontSize = fs + 'px';
  while (desc.scrollHeight > desc.clientHeight && fs > 13) desc.style.fontSize = (fs -= 1) + 'px';
  // Center the text block vertically in its box so short descriptions don't leave a gap above the date
  const range = document.createRange();
  range.selectNodeContents(desc);
  const scale = desc.getBoundingClientRect().height / desc.offsetHeight || 1;
  const gap = desc.clientHeight - range.getBoundingClientRect().height / scale;
  if (gap > 0) desc.style.paddingTop = Math.floor(gap / 2) + 'px';
}

function fit() {
  const pres = document.body.classList.contains('presenting');
  const sw = stage.clientWidth, sh = stage.clientHeight;
  const s = pres ? Math.min(sw / W, sh / H) : sw / W;
  const x = pres ? (sw - W * s) / 2 : 0, y = pres ? (sh - H * s) / 2 : 0;
  slide.style.transform = `translate(${x}px, ${y}px) scale(${s})`;
}
window.addEventListener('resize', fit);

function show(i, animate = true) {
  if (!awards.length) return;
  idx = (i + awards.length) % awards.length;
  const draw = () => {
    slide.innerHTML = certHTML(awards[idx]);
    fitCert(slide.firstElementChild);
    slide.classList.remove('fade');
    spawnFx(awards[idx].Award);
  };
  if (animate) { slide.classList.add('fade'); setTimeout(draw, 300); } else draw();
  $('counter').textContent = `${idx + 1} / ${awards.length}`;
  restartTimer();
}

function restartTimer() {
  clearTimeout(timer); cancelAnimationFrame(raf);
  bar.style.width = '0';
  if (!playing || awards.length < 2) return;
  const ms = +$('interval').value;
  started = performance.now();
  timer = setTimeout(() => show(idx + 1), ms);
  const tick = () => { bar.style.width = Math.min(100, (performance.now() - started) / ms * 100) + '%'; raf = requestAnimationFrame(tick); };
  tick();
}

function setPlaying(p) {
  playing = p;
  playBtn.textContent = p ? '⏸ Pause' : '▶ Play';
  $('pPlay').textContent = p ? '⏸' : '▶';
  document.body.classList.toggle('paused', !p);
  restartTimer();
}

$('prevBtn').onclick = () => show(idx - 1);
$('nextBtn').onclick = () => show(idx + 1);
playBtn.onclick = () => setPlaying(!playing);
$('interval').onchange = restartTimer;

// Presentation mode
const fx = $('fx');
function spawnFx(text) {
  fx.querySelectorAll('.fly').forEach(n => n.remove());
  if (!document.body.classList.contains('presenting')) return;
  const t = (text || '').split('\n')[0].trim();
  [[8, 1], [30, -1], [62, 1], [84, -1]].forEach(([top, dir], i) => {
    const d = document.createElement('div');
    d.className = 'fly ' + (dir > 0 ? 'ltr' : 'rtl');
    d.textContent = t;
    d.style.top = top + '%';
    d.style.animationDelay = (i * 0.25) + 's';
    fx.appendChild(d);
  });
}
function setPresenting(on) {
  document.body.classList.toggle('presenting', on);
  if (on) {
    if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {});
    spawnFx(awards[idx] && awards[idx].Award);
    wakeUi();
  } else {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    spawnFx('');
  }
  fit();
}
$('presentBtn').onclick = () => setPresenting(true);
$('exitBtn').onclick = () => setPresenting(false);
let uiTimer;
function wakeUi() {
  if (!document.body.classList.contains('presenting')) return;
  document.body.classList.add('show-ui');
  clearTimeout(uiTimer);
  uiTimer = setTimeout(() => document.body.classList.remove('show-ui'), 3000);
}
['mousemove', 'mousedown', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, wakeUi));
$('pPrev').onclick = () => show(idx - 1);
$('pNext').onclick = () => show(idx + 1);
$('pPlay').onclick = () => setPlaying(!playing);
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('presenting')) setPresenting(false);
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && document.body.classList.contains('presenting')) setPresenting(false);
  else if ((e.key === 'p' || e.key === 'P') && !/INPUT|SELECT/.test(e.target.tagName)) setPresenting(!document.body.classList.contains('presenting'));
});
document.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') show(idx - 1);
  else if (e.key === 'ArrowRight') show(idx + 1);
  else if (e.key === ' ' && e.target.tagName !== 'SELECT') { e.preventDefault(); setPlaying(!playing); }
});

const loadFonts = () => Promise.all([
  "500 88px 'Cormorant Garamond'", "400 130px 'Mrs Saint Delafield'", "italic 400 21px 'Playfair Display'",
  "italic 700 22px 'Playfair Display'", "400 24px 'Playfair Display'", "700 32px 'Playfair Display'",
  "600 64px 'Sora'", "300 96px 'Outfit'", "400 20px 'Inter'", "600 22px 'Inter'",
].map(f => document.fonts.load(f, 'AaBb'))).catch(() => {});

function loadRows(rows) {
  awards = rows.filter(r => (r.Employee && r.Employee.trim()) || (r.Award && r.Award.trim()));
  pdfBtn.disabled = !awards.length;
  $('status').textContent = awards.length ? '' : 'No certificates found.';
  fit();
  if (awards.length) loadFonts().then(applyLayout);
}

const parseText = t => Papa.parse(t, { header: true, skipEmptyLines: true }).data;
const srcSel = $('source'), ALL = '__all__', TEST_FILE = 'awards.csv';
const fileLabel = f => f === TEST_FILE ? 'Test data (awards.csv)' : f.replace(/\.csv$/i, '').replace(/^.*?\(([^)]+)\)$/, '$1');
let dataFiles = [];

async function discoverFiles() {
  const found = new Set();
  try {
    const m = await fetch('data/index.json').then(r => r.ok ? r.json() : []);
    m.forEach(f => found.add(f));
  } catch {}
  try {
    const html = await fetch('data/').then(r => r.ok ? r.text() : '');
    [...html.matchAll(/href="([^"]+\.csv)"/gi)].forEach(x => found.add(decodeURIComponent(x[1]).split(/[\\/]/).pop()));
  } catch {}
  return [...found].sort((a, b) => (a === TEST_FILE) - (b === TEST_FILE) || a.localeCompare(b));
}

const fetchRows = f => fetch('data/' + encodeURIComponent(f)).then(r => { if (!r.ok) throw new Error(f); return r.text(); }).then(parseText);

async function loadSource(v) {
  localStorage.setItem('source', v);
  try {
    const real = dataFiles.filter(f => f !== TEST_FILE);
    const rows = v === ALL ? (await Promise.all(real.map(fetchRows))).flat() : await fetchRows(v);
    idx = 0;
    loadRows(rows);
  } catch (e) { $('status').textContent = 'Could not load ' + e.message; }
}

srcSel.onchange = () => loadSource(srcSel.value);

$('csvFile').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) f.text().then(t => {
    let o = [...srcSel.options].find(x => x.value === '__upload__');
    if (!o) { o = new Option('', '__upload__'); srcSel.add(o); }
    o.textContent = f.name + ' (uploaded)';
    srcSel.value = '__upload__';
    idx = 0;
    loadRows(parseText(t));
  });
  e.target.value = '';
});

(async function init() {
  const custom = new URLSearchParams(location.search).get('csv');
  if (custom) {
    fetch(custom).then(r => r.text()).then(t => loadRows(parseText(t)))
      .catch(() => { $('status').textContent = 'Could not load ' + custom; });
    return;
  }
  dataFiles = await discoverFiles();
  if (!dataFiles.length) { $('status').textContent = 'No CSV files found in data/. Use "Load CSV" to pick one.'; return; }
  const real = dataFiles.filter(f => f !== TEST_FILE);
  if (real.length > 1) srcSel.add(new Option(`All data files (${real.length})`, ALL));
  dataFiles.forEach(f => srcSel.add(new Option(fileLabel(f), f)));
  const saved = localStorage.getItem('source');
  srcSel.value = [...srcSel.options].some(o => o.value === saved) ? saved : srcSel.options[0].value;
  loadSource(srcSel.value);
})();

function coverFrame(img) {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#f3f3f3'; g.fillRect(0, 0, W, H);
  const k = Math.max(W / img.width, H / img.height);
  const w = img.width * k, h = img.height * k;
  g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
  return c.toDataURL('image/jpeg', 0.95);
}

const loadImg = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src; });
async function exportPdf() {
  const wasPlaying = playing;
  setPlaying(false);
  pdfBtn.disabled = true;
  const label = pdfBtn.textContent;
  try {
    await loadFonts();
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
    const host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-10000px;top:0;';
    document.body.appendChild(host);
    // Pre-extracted frames avoid tainting the canvas with the live video; one per page, cycling
    const frames = [];
    if (layout === 'glass') {
      for (const f of VIDEO_FRAMES) { const im = await loadImg(f); if (im) frames.push(coverFrame(im)); }
      if (!frames.length) throw new Error('Background frames failed to load');
    }
    for (let i = 0; i < awards.length; i++) {
      pdfBtn.textContent = `Rendering ${i + 1}/${awards.length}…`;
      host.innerHTML = certHTML(awards[i]);
      const cert = host.firstElementChild;
      if (layout === 'glass') {
        cert.classList.add('export');
        cert.style.background = 'transparent';
      }
      fitCert(cert);
      await Promise.all([...host.querySelectorAll('img')].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
      const canvas = await html2canvas(host.firstElementChild, { scale: 2, width: W, height: H, backgroundColor: layout === 'glass' ? null : '#fff' });
      if (i) doc.addPage();
      if (layout === 'glass') {
        doc.addImage(frames[i % frames.length], 'JPEG', 0, 0, 297, 210);
        doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 297, 210);
      } else doc.addImage(canvas.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, 297, 210);
    }
    host.remove();
    console.log('PDF build v5, layout:', layout, 'frames:', frames.length);
    doc.save('Developer-Awards-2026.pdf');
  } catch (err) {
    alert('PDF export failed: ' + err.message + '\nOpen the page through a local web server (not file://).');
  } finally {
    pdfBtn.textContent = label;
    pdfBtn.disabled = false;
    setPlaying(wasPlaying);
  }
}
pdfBtn.addEventListener('click', exportPdf);
