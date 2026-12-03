/*
  FOCUS CANVAS — shared shell
  Principle: one decision per screen; answer on the left, see the result on the right.
  Text budget: questions <= 12 words · hints <= 1 sentence · labels <= 3 words · no badges.
  Tokens: canvas #FFFFFF · surface #F6F7F6 · line #E8EAE8 · ink slate-900 · muted slate-500
          accent emerald-700 #047857 · accent-soft #ECFDF5 · warn amber-700 / amber-50
          Inter (UI) · JetBrains Mono (numbers) · Source Serif 4 (plan documents)
          radius 16px panels · 12px controls · full pills · no shadows except popovers
*/
tailwind.config = {
  theme: { extend: {
    fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui'], mono: ['JetBrains Mono', 'ui-monospace'] },
    colors: { line: '#E8EAE8', surface: '#F6F7F6' },
  } },
};

const MODULES = [
  { s: 'Idea',   l: 'A', n: 'Idea',          icon: 'lightbulb',      p: 100, href: 'idea.html' },
  { s: 'Idea',   l: 'B', n: 'Market',        icon: 'compass',        p: 100, href: 'market.html' },
  { s: 'Idea',   l: 'C', n: 'Surveys',       icon: 'message-square', p: 68, href: 'survey.html' },
  { s: 'Build',  l: 'D', n: 'Product',       icon: 'wrench',         p: 72, href: 'product.html' },
  { s: 'Build',  l: 'E', n: 'Operations',    icon: 'package',        p: 40 },
  { s: 'Build',  l: 'F', n: 'Team',          icon: 'users',          p: 24 },
  { s: 'Money',  l: 'H', n: 'Pricing',       icon: 'trending-up',    p: 58, href: 'pricing.html' },
  { s: 'Money',  l: 'I', n: 'Marketing',     icon: 'megaphone',      p: 0 },
  { s: 'Money',  l: 'J', n: 'Finance',       icon: 'line-chart',     p: 0 },
  { s: 'Launch', l: 'K', n: 'Grants',        icon: 'landmark',       p: 35 },
  { s: 'Launch', l: 'G', n: 'Set up',        icon: 'building-2',     p: 33 },
  { s: 'Launch', l: 'L', n: 'Business plan', icon: 'file-text',      p: 40, href: 'business-plan.html' },
];
const STAGES = ['Idea', 'Build', 'Money', 'Launch'];

const $ = (id) => document.getElementById(id);
const icon = (n, c = 'h-4 w-4') => `<i data-lucide="${n}" class="${c}"></i>`;
const refreshIcons = () => window.lucide && lucide.createIcons();
const eur = (n, d = 0) => '€' + Number(n).toLocaleString('en-IE', { minimumFractionDigits: d, maximumFractionDigits: d });

function ring(p, size = 40, stroke = 3, color = '#047857') {
  const r = 20, c = 2 * Math.PI * r;
  return `<svg viewBox="0 0 48 48" width="${size}" height="${size}" class="-rotate-90 absolute inset-0">
    <circle cx="24" cy="24" r="${r}" fill="none" stroke="#E8EAE8" stroke-width="${stroke}"/>
    <circle cx="24" cy="24" r="${r}" fill="none" stroke="${color}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - p / 100)}"/></svg>`;
}

function bigRing(p, label, size = 144) {
  return `<div class="relative" style="width:${size}px;height:${size}px">
    ${ring(p, size, 4.5)}
    <div class="absolute inset-0 flex flex-col items-center justify-center">
      <div class="num text-3xl font-semibold">${p}${typeof p === 'number' && !label?.includes('/') ? '%' : ''}</div>
      ${label ? `<div class="mt-0.5 text-xs text-slate-500">${label}</div>` : ''}
    </div></div>`;
}

/* Left icon rail */
function renderRail(activeL) {
  const el = $('rail'); if (!el) return;
  el.className = 'flex w-16 shrink-0 flex-col items-center gap-1 border-r border-line bg-white py-4';
  el.innerHTML = `
    <a href="index.html" class="tip mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-slate-900 text-white" data-tip="Home">${icon('send')}</a>
    ${MODULES.map((m, i) => {
      const active = m.l === activeL;
      const sep = i > 0 && MODULES[i - 1].s !== m.s ? '<div class="my-1.5 h-px w-6 bg-line"></div>' : '';
      const cls = active ? 'text-emerald-700' : m.p ? 'text-slate-600' : 'text-slate-300';
      return `${sep}<a href="${m.href || '#'}" class="tip relative flex h-10 w-10 items-center justify-center rounded-xl ${active ? 'bg-emerald-50' : 'hover:bg-surface'}" data-tip="${m.n}">
        ${m.p === 100 && !active ? icon('check', 'h-4 w-4 text-emerald-700') : icon(m.icon, 'h-4 w-4 ' + cls)}
        ${active ? '<span class="absolute -left-3 h-5 w-1 rounded-r bg-emerald-700"></span>' : ''}
      </a>`;
    }).join('')}
    <div class="mt-auto"></div>
    <a href="#" class="tip flex h-10 w-10 items-center justify-center rounded-xl hover:bg-surface" data-tip="4 parked">
      ${icon('bookmark', 'h-4 w-4 text-amber-700')}
      <span class="num absolute ml-5 -mt-5 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-semibold text-white">4</span>
    </a>`;
}

/* Top bar with labelled step tabs. steps: [{label, done}] */
function renderTopbar({ title, steps = [], current = 0, onStep = 'goStep' }) {
  const el = $('topbar'); if (!el) return;
  el.className = 'flex h-16 shrink-0 items-center justify-between gap-6 border-b border-line bg-white px-8';
  el.innerHTML = `
    <div class="flex min-w-0 items-center gap-6">
      <span class="shrink-0 text-[15px] font-semibold">${title}</span>
      <div class="flex items-center gap-1 rounded-xl bg-surface p-1">
        ${steps.map((s, i) => `
          <button onclick="${onStep}(${i})" class="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm ${i === current ? 'bg-white font-medium text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}">
            ${s.done ? icon('check', 'h-3.5 w-3.5 text-emerald-700') : `<span class="num text-xs ${i === current ? 'text-slate-400' : 'text-slate-300'}">${i + 1}</span>`}
            ${s.label}
          </button>`).join('')}
      </div>
    </div>
    <div class="flex shrink-0 items-center gap-4 text-sm text-slate-500">
      <span class="flex items-center gap-1.5">${icon('check', 'h-4 w-4 text-emerald-700')} Saved</span>
      <button class="flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-slate-700 hover:bg-surface">${icon('message-circle')} Ask</button>
    </div>`;
  window.__DEMO_CTX = Object.assign(window.__DEMO_CTX || {}, {
    title,
    stepLabel: steps[current]?.label || '',
    stepIndex: steps.length ? current + 1 : null,
    stepCount: steps.length || null,
  });
  if (typeof updateDemoBreadcrumb === 'function') requestAnimationFrame(() => updateDemoBreadcrumb());
}

/* Shared help chips: Why? / Example / Not sure yet */
function helpChips(why, ex) {
  const id = 'h' + Math.random().toString(36).slice(2, 7);
  return `
  <div class="mt-8 flex flex-wrap gap-2 text-sm">
    <button onclick="$('${id}-why').classList.toggle('hidden')" class="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-slate-600 hover:bg-surface">${icon('help-circle')} Why?</button>
    ${ex ? `<button onclick="$('${id}-ex').classList.toggle('hidden')" class="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-slate-600 hover:bg-surface">${icon('lightbulb')} Example</button>` : ''}
    <button class="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-slate-600 hover:bg-surface">${icon('bookmark')} Not sure yet</button>
  </div>
  <div id="${id}-why" class="hidden mt-3 rounded-xl bg-surface p-4 text-sm text-slate-700">${why}</div>
  ${ex ? `<div id="${id}-ex" class="hidden mt-3 rounded-xl bg-emerald-50 p-4 text-sm text-emerald-950">${ex}</div>` : ''}`;
}

/* Pill group (always includes Other via caller data) */
function pillGroup(items, selected, onClickFn, multi = true) {
  return items.map((s) => {
    const on = multi ? selected.includes(s) : selected === s;
    return `<button onclick="${onClickFn}('${s.replace(/'/g, "\\'")}')" class="rounded-full border px-4 py-2.5 text-[15px] transition ${on ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-line text-slate-600 hover:bg-surface'}">${on ? '✓ ' : ''}${s}</button>`;
  }).join('');
}

/* Demo navigator + live Dev troubleshooting location bar */
function getDemoBreadcrumbText() {
  const ctx = window.__DEMO_CTX || {};
  const parts = [];
  if (ctx.file) parts.push(ctx.moduleLabel ? `${ctx.file} (${ctx.moduleLabel})` : ctx.file);
  if (ctx.stepLabel) {
    const stepPos = ctx.stepIndex && ctx.stepCount ? ` ${ctx.stepIndex}/${ctx.stepCount}` : '';
    const hash = ctx.stepId ? ` #${ctx.stepId}` : '';
    parts.push(`Step${stepPos}: ${ctx.stepLabel}${hash}`);
  }
  const view = $('view') || document.body;
  const headingEl = view.querySelector('.q h2') || view.querySelector('h2') || view.querySelector('h1');
  const heading = headingEl ? headingEl.innerText.replace(/\s+/g, ' ').trim() : '';
  if (ctx.qIndex && ctx.qCount) {
    parts.push(`Q${ctx.qIndex}/${ctx.qCount}${heading ? `: "${heading}"` : ''}`);
  } else if (heading) {
    parts.push(`"${heading}"`);
  }
  return parts.join(' › ') || ctx.file || 'Demo';
}

function updateDemoBreadcrumb(extra) {
  if (extra) window.__DEMO_CTX = Object.assign(window.__DEMO_CTX || {}, extra);
  const el = $('demo-dev-loc');
  if (!el) return;
  const text = getDemoBreadcrumbText();
  el.textContent = text;
  el.title = text;
}

function copyDemoLocation() {
  const text = getDemoBreadcrumbText();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(text).then(() => toast('Copied location'));
  } else {
    toast(text);
  }
}

function renderDemoNav(current) {
  const links = [['index.html', 'Home'], ['idea.html', 'A · Idea'], ['market.html', 'B · Market'], ['survey.html', 'C · Surveys'], ['product.html', 'D · Product'], ['pricing.html', 'H · Pricing'], ['business-plan.html', 'L · Plan'], ['menu-options.html', 'Menu options']];
  const activeLink = links.find(([h]) => h === current);
  window.__DEMO_CTX = Object.assign(window.__DEMO_CTX || {}, {
    file: current,
    moduleLabel: activeLink ? activeLink[1] : '',
  });
  const wrap = document.createElement('div');
  wrap.className = 'fixed bottom-3 left-1/2 z-50 flex max-w-[94vw] -translate-x-1/2 flex-col items-center gap-1.5';
  wrap.innerHTML = `
    <div class="flex max-w-full items-center gap-2 rounded-full bg-slate-900 px-3 py-1 text-[11px] text-slate-200 shadow-lg">
      <span class="shrink-0 rounded bg-emerald-600/25 px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">Dev</span>
      <span id="demo-dev-loc" class="truncate font-mono text-slate-100"></span>
      <button type="button" onclick="copyDemoLocation()" class="shrink-0 rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium text-white hover:bg-white/20">Copy</button>
    </div>
    <div class="flex items-center gap-1 rounded-full border border-line bg-white p-1 text-xs shadow-lg">
      <span class="px-3 text-slate-400">Demo</span>
      ${links.map(([h, l]) => `<a href="${h}" class="rounded-full px-3 py-1.5 font-medium ${h === current ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-surface'}">${l}</a>`).join('')}
    </div>`;
  document.body.appendChild(wrap);
  updateDemoBreadcrumb();
  const viewEl = $('view');
  if (viewEl && typeof MutationObserver !== 'undefined') {
    new MutationObserver(() => updateDemoBreadcrumb()).observe(viewEl, { childList: true, subtree: true });
  }
}

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm text-white shadow-lg';
  t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 1800);
}
