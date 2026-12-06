import './style.css';
import '@fontsource/space-mono/latin-400.css';
import '@fontsource/space-mono/latin-700.css';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import content from './content.js';
import { createScene } from './scene.js';
import { makeCountAt } from './data.js';

gsap.registerPlugin(ScrollTrigger);

const C = content;
const params = new URLSearchParams(location.search);
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAST = params.has('fast') || reduceMotion;
const mqMobile = window.matchMedia('(max-width: 800px), (max-width: 1024px) and (orientation: portrait)');
let isMobile = mqMobile.matches;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = (n, d = 0) => Number(n).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const words = (t) => esc(t).split(' ').map((w) => `<span class="w"><span class="wi">${w}</span></span>`).join(' ');
const stat = (s) => {
  const v = s.text
    ? `<span class="static">${esc(s.text)}</span>`
    : `<span data-count="${s.value}" data-prefix="${esc(s.prefix || '')}" data-suffix="${esc(s.suffix || '')}" data-dec="${s.decimals || 0}">${esc(s.prefix || '')}0${esc(s.suffix || '')}</span>`;
  return `<div class="stat"><div class="stat-v">${v}</div><div class="stat-l">${esc(s.label)}${s.approx ? ' <em>(approx.)</em>' : ''}${s.source ? `<span class="src">${esc(s.source)}</span>` : ''}</div></div>`;
};
const LOGO = `<svg class="logo" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true"><circle cx="16" cy="16" r="5.2" fill="none" stroke="currentColor" stroke-width="1.5"/><ellipse cx="16" cy="16" rx="13" ry="5.2" fill="none" stroke="currentColor" stroke-width="1.1" stroke-dasharray="58 8" transform="rotate(-28 16 16)"/><circle cx="26.4" cy="14.3" r="1.9" fill="#E03A1E"/><circle cx="5.7" cy="17.7" r="1" fill="#E03A1E"/><circle cx="23.2" cy="21.3" r=".8" fill="#E03A1E" opacity=".7"/></svg>`;

/* ------------------------------------------------------------------ DOM */
const ticks = Array.from({ length: 11 }, (_, i) => `<span class="tick" data-t="${i * 10}">${i * 10}%</span>`).join('');
const slides = C.solutions.map((s, i) => `
  <section class="sec slide" id="${s.id}" data-label="${esc(s.kicker)}" style="--sol:${s.color}">
    <div class="col ${i % 2 ? 'col-left' : 'col-right'}">
      <p class="kicker rv">${esc(s.kicker)}</p>
      <h2 class="big split sol-title"><span class="num">${esc(s.n)}</span>${words(s.title)}</h2>
      <p class="lead rv">${esc(s.text)}</p>
      <ul class="bullets">${s.bullets.map((b, k) => `<li class="rv"><span>0${k + 1}</span>${esc(b)}</li>`).join('')}</ul>
      <div class="rv metric">${stat(s.metric)}</div>
    </div>
  </section>`).join('');

document.getElementById('app').innerHTML = `
  <div class="bg-grid"></div>
  <canvas id="gl" aria-hidden="true"></canvas>
  <div class="labels" id="labels" aria-hidden="true"></div>

  <div class="hud" id="hud">
    <div class="topbar">
      <div class="tb-left">
        <div><span>${esc(C.site.missionLabel)}</span><span class="code">${esc(C.site.missionCode)}</span></div>
        <div><span>${esc(C.site.dataLabel)}</span><span class="dot">•</span><span id="cycle">${esc(C.site.dataValue)}</span><span class="sp"></span><span>TIME</span><span class="dot">•</span><span id="clock">--</span></div>
      </div>
      <a class="brand" href="#top" aria-label="${esc(C.site.name)}">
        ${LOGO}
        <span>${esc(C.site.name)}</span>
      </a>
      <nav class="tb-right"><a href="${esc(C.site.donateHref)}">${esc(C.site.donateLabel)}</a><span class="slash">/</span><a href="${esc(C.site.joinHref)}" class="join">${esc(C.site.joinLabel)}</a></nav>
    </div>

    <div class="frame" id="frame">
      <div class="yaxis" id="yaxis"></div>
      <div class="plot-note"><span id="plot-note">ALT 400 KM · INC 51.6°</span></div>
      <div class="chart" id="chart">
        <div class="chart-inner">
          <div class="chart-cap">TRACKED OBJECTS IN EARTH ORBIT · ESA SPACE DEBRIS OFFICE</div>
          <div class="chart-y" id="chart-y"></div>
          <div class="chart-plot" id="chart-plot">
            <svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
              <line class="ch-base" x1="0" y1="96" x2="1000" y2="96" />
              <path id="ch-pre" class="ch-pre" d="" />
              <path id="ch-full" class="ch-full" d="" />
              <path id="ch-prog" class="ch-prog" d="" pathLength="1" />
            </svg>
            <div class="ch-marker" id="ch-marker"><i></i><b id="ch-marker-y">1957</b></div>
            <div class="ch-x" id="ch-x"></div>
          </div>
        </div>
      </div>
    </div>

    <div class="botbar">
      <div class="bb-left"><span id="status-left">${esc(C.site.statusIdle)}</span></div>
      <div class="bb-mid">
        <svg class="ufo" viewBox="0 0 40 18" width="38" height="17" aria-hidden="true"><ellipse cx="20" cy="11" rx="18" ry="4" fill="none" stroke="currentColor"/><path d="M12 9 C13 2 27 2 28 9" fill="none" stroke="currentColor"/><path d="M14 15 l-2 3 M26 15 l2 3 M20 15 v3" stroke="currentColor"/></svg>
        <span id="status-label">${esc(C.site.loadingLabel)}</span>
        <span class="pct" id="pct">0%</span>
        <div class="ticks" id="ticks">${ticks}</div>
      </div>
    </div>
  </div>

  <main id="top">
    <section class="sec" id="hero" data-label="Orbital debris / overview">
      <div class="col col-left hero-col">
        <p class="kicker rv">${esc(C.hero.kicker)}</p>
        <h1 class="huge split">${words(C.hero.title)}</h1>
        <p class="lead rv">${esc(C.hero.text)}</p>
        <p class="data-note rv">${esc(C.hero.dataNote)}</p>
        <div class="scroll-hint rv"><span class="line"></span>${esc(C.hero.scrollHint)}</div>
      </div>
    </section>

    <section class="sec" id="what" data-label="${esc(C.what.kicker)}">
      <div class="col col-right">
        <p class="kicker rv">${esc(C.what.kicker)}</p>
        <h2 class="big split">${words(C.what.title)}</h2>
        <p class="lead rv">${esc(C.what.text)}</p>
        <div class="stats rv">${C.what.stats.map(stat).join('')}</div>
        <p class="note rv">${esc(C.what.note)}</p>
      </div>
    </section>

    <section class="sec tall" id="how" data-label="${esc(C.how.kicker)}">
      <div class="pin">
        <div class="col col-left how-col">
          <p class="kicker">${esc(C.how.kicker)}</p>
          <h2 class="big">${esc(C.how.title)}</h2>
          <p class="lead">${esc(C.how.text)}</p>
          <div class="year-block">
            <div class="year-l">${esc(C.how.yearLabel)}</div>
            <div class="year" id="year">1957</div>
            <div class="count-l">${esc(C.how.countLabel)}</div>
            <div class="count" id="count">1</div>
            <div class="proj" id="proj">${esc(C.how.note)}</div>
          </div>
          <div class="event" id="event"><div class="ev-title" id="ev-title"></div><div class="ev-text" id="ev-text"></div></div>
        </div>
      </div>
    </section>

    <section class="sec" id="risks" data-label="${esc(C.risks.kicker)}">
      <div class="col col-right risks-col">
        <p class="kicker rv">${esc(C.risks.kicker)}</p>
        <h2 class="big split">${words(C.risks.title)}</h2>
        <div class="cards">${C.risks.items.map((r) => `
          <article class="card rv"><div class="card-n">${esc(r.n)}</div><h3>${esc(r.title)}</h3><p>${esc(r.text)}</p>${stat(r.stat)}</article>`).join('')}
        </div>
      </div>
    </section>

    <div id="solutions">${slides}</div>

    <section class="sec closing" id="closing" data-label="05 / Join">
      <div class="red" id="red">
        <div class="red-in">
          <h2 class="cta">${esc(C.closing.title)}</h2>
          <p class="cta-text">${esc(C.closing.text)}</p>
          <p class="cta-join">${esc(C.closing.joinLabel)}</p>
          <ol class="rows">${C.closing.rows.map((r, i) => `
            <li><a href="${esc(r.href)}" target="_blank" rel="noopener"><span class="r-n">0${i + 1}</span><span class="r-l">${esc(r.label)}</span><span class="r-p">${esc(C.closing.progress)}</span><span class="r-s">${esc(C.closing.status)}<i></i></span><span class="r-f">${esc(C.closing.linkLabel)}</span></a></li>`).join('')}
          </ol>
          <div class="foot-meta"><span>${esc(C.closing.updated)}</span><span>${esc(C.closing.legal)}</span></div>
          <div class="sources" id="sources"><h3>${esc(C.closing.sourcesTitle)}</h3><ol>${C.closing.sources.map((x) => `<li><a href="${esc(x.href)}" target="_blank" rel="noopener">${esc(x.label)}</a></li>`).join('')}</ol></div>
          <div class="wordmark" aria-hidden="true">${esc(C.site.wordmark)}</div>
          <p class="credits">${esc(C.closing.credits)}</p>
        </div>
      </div>
    </section>
  </main>
`;

// Hide reveal-text immediately so it cannot flash before the intro finishes.
gsap.set('.split .wi', { yPercent: 115 });
gsap.set('.rv', { opacity: 0, y: 24 });

/* ------------------------------------------------------------------ HUD helpers */
const $ = (s) => document.querySelector(s);
const clockEl = $('#clock');
function tickClock() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  let h = d.getHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12;
  clockEl.innerHTML = `<span class="cd">${p(d.getMonth() + 1)}/${p(d.getDate())}/${d.getFullYear()} </span>${p(h)}:${p(d.getMinutes())}:${p(d.getSeconds())} ${ap}`;
}
tickClock(); setInterval(tickClock, 1000);

// decorative Y axis labels
const yaxis = $('#yaxis');
function buildYAxis() {
  const rows = Math.max(3, Math.floor(yaxis.clientHeight / 62));
  yaxis.innerHTML = Array.from({ length: rows }, (_, i) => `<span>${8 - i}</span>`).join('');
}

// percent ticks
const tickEls = [...document.querySelectorAll('#ticks .tick')];
const pctEl = $('#pct');
function setPct(p) {
  const v = Math.max(0, Math.min(100, p));
  pctEl.textContent = `${Math.round(v)}%`;
  const a = Math.floor(v / 10) * 10;
  tickEls.forEach((t) => t.classList.toggle('on', +t.dataset.t === a));
}

/* chart ------------------------------------------------------ */
const Y0 = 1950, Y1 = 2030, YMAX = 50000;
const countAtYear = makeCountAt(C.how.countCurve);
const xOf = (y) => ((y - Y0) / (Y1 - Y0)) * 1000;
const chartY = (y) => 96 - 92 * (countAtYear(y) / YMAX);   // svg units: 96 = zero line, 4 = 50,000
(function buildChart() {
  const y0 = C.how.yearStart;
  const pre = `M${xOf(Y0)} 96 L${xOf(y0)} 96`;
  let full = `M${xOf(y0)} 96`;
  for (let y = y0; y <= C.how.yearEnd; y += 0.5) full += ` L${xOf(y)} ${chartY(y)}`;
  full += ` L${xOf(C.how.yearEnd)} ${chartY(C.how.yearEnd)}`;
  $('#ch-pre').setAttribute('d', pre);
  $('#ch-full').setAttribute('d', full);
  let xl = '';
  for (let y = 1950; y <= 2030; y += 10) xl += `<span style="left:${(xOf(y) / 10).toFixed(2)}%" class="${y % 20 === 0 ? 'm' : ''}">${y}</span>`;
  $('#ch-x').innerHTML = xl;
  $('#chart-y').innerHTML = [[0, '0'], [10000, '10K'], [25000, '25K'], [50000, '50K']]
    .map(([v, t]) => `<span style="bottom:calc(26px + (100% - 26px) * ${(0.92 * v / YMAX + 0.04).toFixed(3)} - 7px)">${t}</span>`).join('');
})();
const pathTo = (yEnd) => { const y0 = C.how.yearStart; let d = `M${xOf(y0)} 96`; for (let y = y0; y < yEnd; y += 0.5) d += ` L${xOf(y)} ${chartY(y)}`; return d + ` L${xOf(yEnd)} ${chartY(yEnd)}`; };
const progPath = $('#ch-prog'), fullPath = $('#ch-full'), marker = $('#ch-marker'), markerY = $('#ch-marker-y');
function setChartYear(y, show) {
  const f = Math.max(0, Math.min(1, (y - C.how.yearStart) / (C.how.yearEnd - C.how.yearStart)));
  progPath.setAttribute('d', f > 0 ? pathTo(Math.min(y, C.how.yearEnd)) : '');
  progPath.style.opacity = show ? 1 : 0;
  fullPath.style.opacity = show ? 0.35 : 1;
  marker.style.opacity = show ? 1 : 0;
  marker.style.left = `${xOf(y) / 10}%`;
  marker.style.top = `${chartY(y)}%`;
  markerY.textContent = Math.floor(y);
}
setChartYear(1957, false);

const chartEl = $('#chart');
const plotNote = document.querySelector('.plot-note');
const layout = { chartH: 0 };
const chartFullH = () => (isMobile ? 104 : 148);
function applyChart() {
  chartEl.style.height = `${layout.chartH}px`;
  plotNote.style.bottom = `${layout.chartH + 10}px`;
  sc.S.chartOffsetPx = layout.chartH;
}
function showChart(show, dur = 0.8, onComplete) {
  gsap.to(layout, { chartH: show ? chartFullH() : 0, duration: dur, ease: 'power3.inOut', onUpdate: applyChart, onComplete, overwrite: 'auto' });
}

/* ------------------------------------------------------------------ labels layer */
const labelsRoot = $('#labels');
let sc; // scene API

/* ------------------------------------------------------------------ start */
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
document.documentElement.classList.add('locked');

let webglOk = true;
try {
  sc = createScene($('#gl'), { mobile: isMobile });
} catch (err) {
  console.warn('WebGL unavailable', err);
  webglOk = false;
  document.documentElement.classList.add('no-webgl');
  sc = { S: {}, update: () => [], render() {}, resize() {}, labels: [], setCountCurve() {}, countAt: () => 0, textureManager: { onProgress: null } };
}
sc.setCountCurve(C.how.countCurve);
const S = sc.S;

// label DOM
const labelEls = sc.labels.map((l) => {
  const el = document.createElement('span');
  el.className = `lbl ${l.kind}`;
  el.textContent = l.text;
  labelsRoot.appendChild(el);
  return el;
});

buildYAxis();

/* smooth scroll */
let lenis = null;
if (!reduceMotion) {
  lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.9, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  lenis.stop();
  window.__lenis = lenis;
}

/* render loop */
let introDone = false, lastYear = -1;
function frame() {
  const out = sc.update();
  if (S.sceneOpacity > 0.01 && webglOk) sc.render();
  canvasEl.style.opacity = S.sceneOpacity;
  for (let i = 0; i < out.length; i++) {
    const o = out[i], el = labelEls[i];
    if (o.a < 0.02) { if (el.style.opacity !== '0') el.style.opacity = '0'; continue; }
    el.style.opacity = (o.a * S.sceneOpacity).toFixed(2);
    el.style.transform = `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) translate(-50%, -50%)`;
  }
  // live readouts for the debris section
  const y = S.year;
  {
    const yr = Math.floor(y);
    if (yr !== lastYear) {
      lastYear = yr;
      yearEl.textContent = yr;
      countEl.textContent = fmt(Math.round(sc.countAt(y)));
      if (howActive) { setChartYear(y, true); setEvent(y); }
    }
  }
}
const canvasEl = $('#gl');
gsap.ticker.add(frame);

/* ------------------------------------------------------------------ INTRO */
const intro = { pct: 0 };
let texturesReady = false;
sc.textureManager.onLoad = () => { texturesReady = true; };
sc.textureManager.onError = () => { texturesReady = true; }; // proceed regardless; Earth just renders dark
if (!webglOk) texturesReady = true;
setTimeout(() => { texturesReady = true; }, 15000); // never hang the loader
setTimeout(() => { if (!introDone) afterIntro(); }, 18000); // never leave the page scroll-locked

function setStatusLeft(t) { $('#status-left').textContent = t; }

function runIntro() {
  const T = FAST ? 1.4 : 7.0;
  const tl = gsap.timeline({ defaults: { ease: 'none' } });
  // counter 0 -> 99 (ease), held until textures are ready, then 100
  tl.to(intro, { pct: 99, duration: T, ease: 'power1.inOut', onUpdate: () => setPct(Math.min(intro.pct, texturesReady || intro.pct < 90 ? 99 : 90)) }, 0);
  // wireframe + chart draw in : 0 -> 30%
  tl.to(S, { wireDraw: 1, wire: 1, duration: T * 0.3, ease: 'power2.out' }, 0);
  tl.to(S, { sceneOpacity: 1, duration: 0.1 }, 0);
  tl.fromTo('#ch-full', { opacity: 0 }, { opacity: 1, duration: T * 0.25 }, 0);
  // red orbits 30 -> 55%
  tl.to(S, { orbitDraw: 1, duration: T * 0.28, ease: 'power1.inOut' }, T * 0.3);
  // Earth reveal 85 -> 100%
  tl.to(S, { earth: 1, earthScale: 1, duration: T * 0.15, ease: 'power2.out' }, T * 0.84);
  tl.to(S, { debrisOp: 0, duration: 0.01 }, 0);
  tl.add(() => {
    const finish = () => {
      if (!texturesReady) return setTimeout(finish, 100);
      setPct(100);
      afterIntro();
    };
    finish();
  }, T + 0.05);
  return tl;
}

function afterIntro() {
  if (introDone) return;
  introDone = true;
  $('#status-label').textContent = C.site.readyLabel;
  setStatusLeft(C.site.statusIdle);
  document.documentElement.classList.remove('locked');
  if (lenis) lenis.start();
  ScrollTrigger.refresh();
  buildScroll();
  // hero state: globe slides to the side, wire stays but dims slightly
  const narrow = window.innerWidth < 1100;
  const hp = heroPose();
  heroSlide = gsap.to(S, { ...hp, duration: 1.8, ease: 'power3.inOut',
    // If the reader scrolls before the slide finishes (or the page opened scrolled),
    // hand the camera to the scroll timeline instead of letting the slide win.
    onUpdate: () => { if (window.scrollY > 2) releaseHeroSlide(); } });
  if (window.scrollY > 2) releaseHeroSlide();
  // On narrow or short windows the hero copy sits close to the globe's starting spot, so
  // hold it back until the globe has slid most of the way clear (1440-class screens unchanged).
  const tight = !isMobile && (narrow || window.innerHeight < 800);
  revealIn($('#hero'), tight ? 0.7 : 0);
  setPct(0);
  updateScrollPct();
}

/* hero pose (camera framing after the intro) — shared by the slide and the scroll timeline */
function heroPose() {
  const narrow = window.innerWidth < 1100;
  return { xFrac: isMobile ? 0 : (narrow ? 0.14 : 0.2), yFrac: isMobile ? -0.26 : 0, camK: isMobile ? 1.12 : 0.92 };
}
let heroSlide = null;
function releaseHeroSlide() {
  if (!heroSlide) return;
  heroSlide.kill(); heroSlide = null;
  if (master) master.render(master.time(), true, true); // re-apply the scroll pose now
}

/* text reveal helpers */
function revealIn(root, delay = 0) {
  const heads = root.querySelectorAll('.split .wi');
  const rvs = root.querySelectorAll('.rv');
  if (heads.length) gsap.to(heads, { yPercent: 0, duration: 1, ease: 'power4.out', stagger: 0.07, delay, overwrite: true });
  if (rvs.length) gsap.to(rvs, { opacity: 1, y: 0, duration: 0.9, ease: 'power3.out', stagger: 0.09, delay: delay + 0.2, overwrite: true });
  root.querySelectorAll('[data-count]').forEach((el) => countUp(el, delay + 0.4));
}
function countUp(el, delay = 0) {
  if (el.dataset.done) return;
  el.dataset.done = '1';
  const v = +el.dataset.count, d = +el.dataset.dec, pre = el.dataset.prefix, suf = el.dataset.suffix;
  const o = { n: 0 };
  gsap.to(o, { n: v, duration: 2.2, delay, ease: 'power3.out', onUpdate: () => { el.textContent = `${pre}${fmt(o.n, d)}${suf}`; } });
}
/* ------------------------------------------------------------------ SCROLL */
let howActive = false;
const yearEl = $('#year'), countEl = $('#count'), projEl = $('#proj');
const evTitle = $('#ev-title'), evText = $('#ev-text');
let evIdx = -1;
function setEvent(y) {
  let idx = -1;
  C.how.events.forEach((e, i) => { if (y >= e.year) idx = i; });
  if (idx === evIdx) return;
  evIdx = idx;
  const e = C.how.events[Math.max(0, idx)];
  gsap.timeline()
    .to('#event', { opacity: 0, y: 8, duration: 0.15 })
    .add(() => { evTitle.textContent = `${e.year} — ${e.title}`; evText.textContent = e.text; })
    .to('#event', { opacity: 1, y: 0, duration: 0.35 });
}

let master = null, triggers = [];
function updateScrollPct() {
  if (!introDone) return;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  setPct(max > 0 ? (window.scrollY / max) * 100 : 0);
}

const SOL = {
  prevention: { glow: [0.21, 0.84, 1.0] },
  removal: { glow: [0.1, 0.76, 0.69] },
  reuse: { glow: [0.42, 0.88, 0.29] },
};

let scrollGen = 0;
function buildScroll() {
  scrollGen++;
  triggers.forEach((t) => t.kill());
  triggers = [];
  if (master) { master.kill(); master = null; }

  const mob = isMobile;
  const top = (id) => { const el = document.getElementById(id); return el.getBoundingClientRect().top + window.scrollY; };
  const vh = window.innerHeight;
  const maxScroll = document.documentElement.scrollHeight - vh;
  const st = (id) => Math.max(0, top(id) - vh * 0.9);        // begin transition as section enters
  const en = (id) => Math.max(0, top(id) - vh * 0.1);        // settled
  // hero -> what runs earlier, so the globe is in place before the section copy reveals (top 68%).
  // Starts at >= 2px so the timeline's first render at scroll 0 doesn't cut the hero slide short.
  const stWhat = Math.max(2, top('what') - vh * 1.0), enWhat = Math.max(stWhat + 1, top('what') - vh * 0.74);
  const narrow = window.innerWidth < 1100;
  const short = window.innerHeight < 800;
  // Later sections (debris, risks, solutions) use the same globe pose and size at every desktop
  // window size (v1 targets): no narrow-window side pull-in and no short-window zoom-out.
  // Only phone-style layouts keep their own tighter framing.
  const side = mob ? 0 : 0.22;
  const xL = -side, xR = side;
  const yM = mob ? -0.24 : 0;
  const close = (k) => (mob && short) ? Math.min(1, k * 1.2) : k;
  // With the chart panel open (debris section) the globe sits centred in the free area above it;
  // on short windows that is higher than v1's 42% down, so nudge it down to match.
  const yHow = (!mob && short) ? -Math.max(0, 70 / vh - 0.0778) : 0;

  master = gsap.timeline({ defaults: { ease: 'power2.inOut' }, paused: true });
  const to = (id, vars) => master.to(S, { ...vars, duration: Math.max(1, en(id) - st(id)) }, st(id));

  // hero -> what : wireframe fades, camera pushes in, Earth to the left.
  // Framing runs from the explicit hero pose (not whatever the intro slide left behind), and on
  // desktop uses the v1 target (globe ~28% across, ~half the viewport tall) at every window size.
  const whatDur = enWhat - stWhat;
  master.to(S, { wire: 0, orbitOpacity: 0, rotY: 0.8, tiltX: 0.1, debrisOp: 0.0, duration: whatDur }, stWhat);
  const whatCam = gsap.fromTo(S, { ...heroPose() },
    { camK: mob ? close(0.9) : 0.62, xFrac: mob ? 0 : -0.22, yFrac: yM, duration: whatDur, ease: 'power2.inOut', immediateRender: false });
  master.add(whatCam, stWhat);
  // what -> how : debris appears, globe right
  to('how', { camK: close(mob ? 0.95 : 0.72), xFrac: xR, yFrac: mob ? yM * 0.8 : yHow, rotY: 1.6, tiltX: 0.25, debrisOp: 1 });
  // how: year scrub
  const howStart = top('how') - 0, howEnd = top('how') + document.getElementById('how').offsetHeight - vh;
  master.to(S, { year: C.how.yearEnd, ease: 'none', duration: Math.max(1, howEnd - howStart) }, howStart);
  master.to(S, { rotY: 3.4, ease: 'none', duration: Math.max(1, howEnd - howStart) }, howStart);
  // how -> risks
  to('risks', { camK: close(mob ? 0.9 : 0.68), xFrac: xL, yFrac: yM, tiltX: -0.1 });
  // solutions
  const g = (k) => ({ glowR: SOL[k].glow[0], glowG: SOL[k].glow[1], glowB: SOL[k].glow[2] });
  // narrow desktop windows: nudge 3% left so the shield wireframe stays off the copy column
  to('prevention', { camK: close(mob ? 0.9 : 0.66), xFrac: (!mob && narrow) ? xL - 0.03 : xL, yFrac: yM, shield: 1, ...g('prevention'), tiltX: 0.15, rotY: 4.2 });
  to('removal', { camK: close(mob ? 0.9 : 0.66), xFrac: xR, yFrac: yM, shield: 0, halo: 1, clean: 0.6, ...g('removal'), tiltX: 0.0, rotY: 5.0 });
  to('reuse', { camK: close(mob ? 0.9 : 0.66), xFrac: xL, yFrac: yM, halo: 0, reuse: 1, clean: 0.85, ...g('reuse'), tiltX: 0.2, rotY: 5.8 });
  // -> closing : fade the scene out
  master.to(S, { camK: 1.4, reuse: 0, sceneOpacity: 0, glowR: 0.25, glowG: 0.55, glowB: 1, duration: Math.max(1, en('closing') - st('closing')) }, st('closing'));
  master.to({}, { duration: 1 }, maxScroll);  // pad so total duration == scroll distance

  triggers.push(ScrollTrigger.create({
    trigger: document.body, start: 0, end: 'max', scrub: 0.6, animation: master,
    onUpdate: updateScrollPct,
  }));

  // per-section toggles: status text, chart panel, reveals
  document.querySelectorAll('.sec').forEach((sec) => {
    triggers.push(ScrollTrigger.create({
      trigger: sec, start: 'top 55%', end: 'bottom 55%',
      onToggle: (self) => {
        if (!self.isActive) return;
        setStatusLeft(sec.dataset.label ? sec.dataset.label.toUpperCase() : C.site.statusIdle);
        const sid = sec.id;
        $('#plot-note').textContent = { hero: 'ISS: ALT ~400 KM · INC 51.6°', what: 'SUN-SYNCHRONOUS: ~800 KM · INC ~98°', how: 'FENGYUN-1C BREAK-UP: 843–863 KM · INC 98.6°', risks: 'ISS AVOIDS IF RISK > 1 IN 10,000', prevention: 'ZERO DEBRIS TARGET: 2030 (ESA)', removal: 'ACTIVE DEBRIS REMOVAL: REQUIRED', reuse: 'CIRCULAR SPACE ECONOMY', closing: '' }[sid] || '';
      },
    }));
    if (sec.id === 'what') {
      // Section 01 copy waits until the globe has reached its pose (scrub lag included).
      triggers.push(ScrollTrigger.create({ trigger: sec, start: 'top 68%', once: true, onEnter: () => {
        const gen = scrollGen;
        const chk = () => { if (whatCam.progress() >= 0.98 || gen !== scrollGen) { gsap.ticker.remove(chk); revealIn(sec); } };
        gsap.ticker.add(chk);
      } }));
    } else if (sec.id !== 'hero' && sec.id !== 'how' && sec.id !== 'closing') {
      triggers.push(ScrollTrigger.create({ trigger: sec, start: 'top 68%', once: true, onEnter: () => revealIn(sec) }));
    }
  });
  triggers.push(ScrollTrigger.create({ trigger: '#how', start: 'top 70%', once: true, onEnter: () => revealIn($('#how')) }));

  // chart panel: shown in hero and during the year scrub
  const chartOn = () => { showChart(true); };
  const chartOff = () => { showChart(false); };
  triggers.push(ScrollTrigger.create({ trigger: '#hero', start: 'top top', end: 'bottom 70%', onEnter: chartOn, onEnterBack: chartOn, onLeave: chartOff }));
  triggers.push(ScrollTrigger.create({
    trigger: '#how', start: 'top 55%', end: 'bottom bottom',
    onEnter: chartOn, onEnterBack: chartOn, onLeave: chartOff, onLeaveBack: chartOff,
    onToggle: (self) => { howActive = self.isActive; if (howActive) { setChartYear(S.year, true); setEvent(S.year); } },
  }));
  triggers.push(ScrollTrigger.create({
    trigger: '#how', start: 'top top', end: 'bottom bottom',
    onLeaveBack: () => { setChartYear(1957, false); lastYear = -1; },
  }));

  // closing: tilt in the red panel, drop the HUD mask
  const red = $('#red');
  gsap.set(red, { rotate: isMobile ? -9 : -7, yPercent: 0 });
  triggers.push(ScrollTrigger.create({
    trigger: '#closing', start: 'top 8%', end: 'top -10%',
    onToggle: () => {},
    onEnter: () => document.body.classList.add('closing'),
    onLeaveBack: () => document.body.classList.remove('closing'),
  }));
  const tiltTween = gsap.fromTo(red, { rotate: isMobile ? -18 : -16, yPercent: 14 }, {
    rotate: isMobile ? -9 : -7, yPercent: 0, ease: 'none',
    scrollTrigger: { trigger: '#closing', start: 'top bottom', end: 'top 20%', scrub: 0.6 },
  });
  triggers.push(tiltTween.scrollTrigger);
  const rows = gsap.from('.rows li', {
    opacity: 0, x: -30, stagger: 0.06, duration: 0.8, ease: 'power3.out',
    scrollTrigger: { trigger: '.rows', start: 'top 85%', once: true },
  });
  triggers.push(rows.scrollTrigger);
  const cta = gsap.from('.cta, .cta-text, .cta-join', {
    opacity: 0, y: 40, stagger: 0.12, duration: 1, ease: 'power3.out',
    scrollTrigger: { trigger: '#closing', start: 'top 45%', once: true },
  });
  triggers.push(cta.scrollTrigger);

  ScrollTrigger.refresh();
}

/* ------------------------------------------------------------------ resize */
let rT;
window.addEventListener('resize', () => {
  sc.resize(); // immediate: keeps labels and the globe aligned while the window is dragged
  clearTimeout(rT);
  rT = setTimeout(() => {
    const wasMobile = isMobile; isMobile = mqMobile.matches;
    sc.resize();
    buildYAxis();
    if (layout.chartH > 0) { layout.chartH = chartFullH(); applyChart(); }
    if (introDone) {
      if (wasMobile !== isMobile) location.reload();   // particle counts / layout differ — simplest robust path
      else buildScroll();
    }
  }, 200);
});

/* anchors with Lenis */
document.querySelectorAll('a[href^="#"]').forEach((a) => {
  a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    if (id.length < 2) { e.preventDefault(); return; }
    const t = document.querySelector(id);
    if (!t || !introDone) { e.preventDefault(); return; }
    e.preventDefault();
    if (lenis) lenis.scrollTo(t, { duration: 2 }); else t.scrollIntoView({ behavior: 'smooth' });
  });
});

/* go */
S.chartOffsetPx = 0;
// Captions (ALT note, chart caption, chart y labels) wait until the chart panel has
// finished opening, so they never slide over each other during the first second.
const chartCaps = ['.plot-note', '.chart-cap', '#chart-y'];
gsap.set(chartCaps, { autoAlpha: 0 });
showChart(true, 1.2, () => {
  gsap.to(chartCaps, { autoAlpha: 1, duration: 0.4, delay: 0.3, clearProps: 'opacity,visibility' });
});
// Start the intro clock on the first frame that is actually painted (HUD + grid + first GL
// frame), not at script start, so the opening draw-in is never spent behind a blank screen.
requestAnimationFrame(() => requestAnimationFrame(() => runIntro()));
window.__debris = { S, sc };
