const $ = id => document.getElementById(id);
const stage = $('stage'), slide = $('slide'), bar = $('bar');
const playBtn = $('playBtn'), pdfBtn = $('pdfBtn');
const W = 1400, H = 990;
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
  const side = `
    <polyline points="-20,260 190,520 -20,780" />
    <polyline points="-20,520 100,640 -20,760" />
    <polyline points="-20,720 140,860 -20,1020" />`;
  return `<svg class="deco" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#e3d596"/><stop offset=".5" stop-color="#bfd26f"/><stop offset="1" stop-color="#8bc34a"/>
    </linearGradient></defs>
    <polygon points="0,0 560,0 0,560" fill="#e8f3dc" opacity=".6"/>
    <polygon points="1400,990 1400,560 960,990" fill="#e1eed3" opacity=".6"/>
    <g fill="none" stroke="url(#g)"     stroke-width="30" stroke-linejoin="miter">${side}</g>
        <g fill="none" stroke="url(#g)" stroke-width="30" stroke-linejoin="miter" transform="translate(${W},0) scale(-1,1)">${side}</g>
  </svg>`;
})();

const SEAL = `<div class="seal gold"></div>`;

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
    <div class="tagline">${a.Tagline ? '“' + esc(a.Tagline) + '”' : ''}</div>
    <div class="desc">${esc(a.Description)}</div>
    <div class="date">${esc(a.Date)}</div>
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
    shrink(title, () => span.offsetHeight > title.clientHeight, 30);
  }
  const wide = el => el.scrollWidth > el.clientWidth;
  shrink(root.querySelector('.name'), wide, 60);
  shrink(root.querySelector('.tagline'), wide, 14);
  shrink(root.querySelector('.desc'), el => el.scrollHeight > el.clientHeight, 13);
}

function fit() {
  const s = stage.clientWidth / W;
  slide.style.transform = `scale(${s})`;
}
window.addEventListener('resize', fit);

function show(i, animate = true) {
  if (!awards.length) return;
  idx = (i + awards.length) % awards.length;
  const draw = () => {
    slide.innerHTML = certHTML(awards[idx]);
    fitCert(slide.firstElementChild);
    slide.classList.remove('fade');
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
  restartTimer();
}

$('prevBtn').onclick = () => show(idx - 1);
$('nextBtn').onclick = () => show(idx + 1);
playBtn.onclick = () => setPlaying(!playing);
$('interval').onchange = restartTimer;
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
  awards = rows.filter(r => r.Employee && r.Employee.trim());
  pdfBtn.disabled = !awards.length;
  $('status').textContent = awards.length ? '' : 'No certificates found.';
  fit();
  if (awards.length) loadFonts().then(applyLayout);
}

const parseText = t => Papa.parse(t, { header: true, skipEmptyLines: true }).data;

$('csvFile').addEventListener('change', e => {
  const f = e.target.files[0];
  if (f) f.text().then(t => loadRows(parseText(t)));
});

fetch(new URLSearchParams(location.search).get('csv') || 'data/awards.csv').then(r => { if (!r.ok) throw 0; return r.text(); })
  .then(t => loadRows(parseText(t)))
  .catch(() => { $('status').textContent = 'Could not load data/awards.csv automatically. Use "Load CSV" to pick it.'; });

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
