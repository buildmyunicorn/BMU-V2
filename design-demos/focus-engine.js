/*
  Focus Canvas — focus-flow engine
  Every module step is either:
    { id, label, qs: [() => html, ...] }   → one question at a time (left) + live panel (right)
    { id, label, view: () => html }        → a custom full-width screen (review cards, briefs…)
  Requires shared.js (renderTopbar, icon, $, refreshIcons, toast).
*/
const FE = {
  S: {}, steps: [], step: 0, q: 0, cfg: {}, opts: {}, _hashBound: false, _navigating: false,

  storageKey() {
    const page = (location.pathname.split('/').pop() || 'demo').replace(/[^a-z0-9._-]/gi, '');
    return 'spf_demo_v2_' + page;
  },

  saveState() {
    try {
      sessionStorage.setItem(this.storageKey(), JSON.stringify({
        step: this.step,
        q: this.q,
        state: this.S,
      }));
    } catch (_) {}
  },

  loadSaved() {
    try {
      const raw = sessionStorage.getItem(this.storageKey());
      return raw ? JSON.parse(raw) : null;
    } catch (_) {
      return null;
    }
  },

  parseHash(hashStr = location.hash) {
    const raw = (hashStr || '').replace(/^#/, '');
    if (!raw) return null;
    const [id, qStr] = raw.split('/');
    const i = this.steps.findIndex((s) => s.id === id);
    if (i < 0) return null;
    const st = this.steps[i];
    let q = 0;
    if (st && st.qs && st.qs.length) {
      const parsed = parseInt(qStr, 10);
      if (!Number.isNaN(parsed) && parsed >= 1) {
        q = Math.min(parsed - 1, st.qs.length - 1);
      }
    }
    return { step: i, q };
  },

  buildHash(step = this.step, q = this.q) {
    const st = this.steps[step];
    if (!st) return '';
    return st.qs && st.qs.length ? `#${st.id}/${q + 1}` : `#${st.id}`;
  },

  syncPositionFromHash() {
    const pos = this.parseHash();
    if (!pos) return false;
    this.step = pos.step;
    this.q = pos.q;
    return true;
  },

  init(cfg) {
    this.cfg = cfg; this.S = cfg.state; this.steps = cfg.steps;
    const saved = this.loadSaved();
    if (saved && saved.state && typeof saved.state === 'object') {
      Object.assign(this.S, saved.state);
    }
    const hashPos = this.parseHash();
    if (hashPos) {
      this.step = hashPos.step;
      this.q = hashPos.q;
    } else if (saved && typeof saved.step === 'number' && saved.step >= 0 && saved.step < this.steps.length) {
      this.step = saved.step;
      const st = this.steps[this.step];
      this.q = st && st.qs ? Math.max(0, Math.min(saved.q || 0, st.qs.length - 1)) : 0;
    } else {
      this.step = cfg.start || 0;
      this.q = 0;
    }

    if (!this._hashBound) {
      this._hashBound = true;
      window.addEventListener('hashchange', () => {
        if (this._navigating) { this._navigating = false; return; }
        if (this.syncPositionFromHash()) {
          this.draw({ historyMode: 'none' });
        }
      });
    }
    this.draw({ historyMode: 'replace' });
  },

  draw(opts = {}) {
    const st = this.steps[this.step];
    renderTopbar({
      title: this.cfg.title, current: this.step,
      steps: this.steps.map((s, i) => ({ label: s.label, done: this.cfg.isDone ? this.cfg.isDone(s, i) : i < this.step })),
    });
    let html;
    if (st.view) html = st.view();
    else {
      const lastQ = this.q === st.qs.length - 1;
      const nextStep = this.steps[this.step + 1];
      const nextLabel = !lastQ ? `Next ${icon('arrow-right')}` : nextStep ? `Next: ${nextStep.label} ${icon('arrow-right')}` : `Finish ${icon('check')}`;
      html = `
      <div class="grid h-full grid-cols-2">
        <div class="flex flex-col overflow-y-auto px-14 pb-24 pt-12 scroll-thin">
          <div class="mb-8 flex items-center gap-3 text-sm text-slate-500">
            <span>${st.label}</span>
            ${st.qs.length > 1 ? `<span class="h-1 w-1 rounded-full bg-slate-300"></span><span><span class="num">${this.q + 1}</span> of <span class="num">${st.qs.length}</span></span>` : ''}
          </div>
          <div class="q flex-1">${st.qs[this.q]()}</div>
          <div class="mt-10 flex items-center justify-between">
            <button onclick="FE.back()" class="${this.step === 0 && this.q === 0 ? 'invisible' : ''} flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-medium text-slate-600 hover:bg-surface">${icon('arrow-left')} Back</button>
            <button onclick="FE.next()" class="flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white hover:bg-emerald-800">${nextLabel}</button>
          </div>
        </div>
        <aside id="right" class="overflow-y-auto border-l border-line bg-surface px-10 pb-24 pt-12 scroll-thin">${this.cfg.right(st)}</aside>
      </div>`;
    }
    $('view').innerHTML = html;
    const hash = this.buildHash();
    if (opts.historyMode === 'push' && location.hash !== hash) {
      this._navigating = true;
      location.hash = hash;
    } else if (opts.historyMode === 'replace' && location.hash !== hash) {
      try {
        history.replaceState({ step: this.step, q: this.q }, '', hash);
      } catch (_) {
        this._navigating = true;
        location.hash = hash;
      }
    }
    this.saveState();
    if (typeof updateDemoBreadcrumb === 'function') {
      updateDemoBreadcrumb({
        stepId: st.id,
        stepLabel: st.label,
        stepIndex: this.step + 1,
        stepCount: this.steps.length,
        qIndex: st.qs ? this.q + 1 : null,
        qCount: st.qs ? st.qs.length : null,
      });
    }
    refreshIcons();
  },

  next() {
    const st = this.steps[this.step];
    if (st.qs && this.q < st.qs.length - 1) this.q++;
    else if (this.step < this.steps.length - 1) { this.step++; this.q = 0; }
    this.draw({ historyMode: 'push' });
  },
  back() {
    if (this.q > 0) this.q--;
    else if (this.step > 0) { this.step--; const p = this.steps[this.step]; this.q = p.qs ? p.qs.length - 1 : 0; }
    this.draw({ historyMode: 'push' });
  },
  goStep(i, q = 0) { this.step = i; this.q = q; this.draw({ historyMode: 'push' }); },
  goId(id, q = 0) { this.goStep(this.steps.findIndex((s) => s.id === id), q); },
  refreshRight() { this.saveState(); const r = $('right'); if (r) { r.innerHTML = this.cfg.right(this.steps[this.step]); refreshIcons(); } },

  pick(key, i, multi, max) {
    const v = this.opts[key][i][0];
    if (multi) {
      const a = this.S[key], k = a.indexOf(v);
      if (k >= 0) a.splice(k, 1); else if (!max || a.length < max) a.push(v);
    } else this.S[key] = v;
    this.draw();
  },
};
function goStep(i) { FE.goStep(i); }

/* ---------- question building blocks ---------- */
function H(title, sub) {
  return `<h2 class="text-[28px] font-semibold leading-tight tracking-tight">${title}</h2>${sub ? `<p class="mt-3 text-[15px] text-slate-500">${sub}</p>` : ''}`;
}
const norm = (items) => items.map((x) => (Array.isArray(x) ? x : [x, x]));
const isOn = (key, v, multi) => (multi ? FE.S[key].includes(v) : FE.S[key] === v);

function otherInput(key, multi) {
  const on = multi ? FE.S[key].includes('Other') : FE.S[key] === 'Other';
  return on ? `<input oninput="FE.S['${key}_other']=this.value; FE.refreshRight()" value="${FE.S[key + '_other'] || ''}" placeholder="Tell us more" class="mt-4 w-full rounded-xl border border-line px-4 py-3 text-[15px] outline-none focus:border-emerald-600" />` : '';
}

/* Pills: items = ['A', 'B'] or [['value','Label'], …] — always pass an 'Other' item */
function pills(key, items, multi = false, max = 0) {
  FE.opts[key] = norm(items);
  return `<div class="mt-10 flex flex-wrap gap-2">${FE.opts[key].map(([v, l], i) => {
    const on = isOn(key, v, multi);
    return `<button onclick="FE.pick('${key}',${i},${multi},${max})" class="rounded-full border px-4 py-2.5 text-[15px] transition ${on ? 'border-emerald-700 bg-emerald-50 text-emerald-900' : 'border-line text-slate-600 hover:bg-surface'}">${on ? '✓ ' : ''}${l}</button>`;
  }).join('')}</div>${otherInput(key, multi)}`;
}

/* Cards: items = [[value, label, icon, sub], …] */
function cards(key, items, multi = false, cols = 2) {
  FE.opts[key] = items;
  return `<div class="mt-10 grid gap-3" style="grid-template-columns:repeat(${cols},minmax(0,1fr))">${items.map(([v, l, ic, sub], i) => {
    const on = isOn(key, v, multi);
    return `<button onclick="FE.pick('${key}',${i},${multi},0)" class="flex items-center gap-4 rounded-2xl border p-4 text-left transition ${on ? 'border-emerald-700 bg-emerald-50' : 'border-line hover:bg-surface'}">
      <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${on ? 'bg-white text-emerald-700' : 'bg-surface text-slate-500'}">${icon(ic, 'h-5 w-5')}</span>
      <span class="min-w-0"><span class="block text-[15px] font-medium">${l}</span>${sub ? `<span class="block text-xs text-slate-500">${sub}</span>` : ''}</span>
    </button>`;
  }).join('')}</div>${otherInput(key, multi)}`;
}

/* Free text: big single line or a textarea */
function textQ(key, placeholder, rows = 1) {
  return rows === 1
    ? `<input value="${(FE.S[key] || '').replace(/"/g, '&quot;')}" oninput="FE.S['${key}']=this.value; FE.refreshRight()" placeholder="${placeholder}" class="mt-10 w-full border-b-2 border-line bg-transparent pb-3 text-2xl outline-none focus:border-emerald-600" />`
    : `<textarea rows="${rows}" oninput="FE.S['${key}']=this.value; FE.refreshRight(); var c=document.getElementById('wc-${key}'); if(c) c.textContent=this.value.trim().split(/\\s+/).filter(Boolean).length" placeholder="${placeholder}" class="mt-10 w-full resize-none rounded-2xl border border-line p-5 text-lg leading-relaxed outline-none focus:border-emerald-600">${FE.S[key] || ''}</textarea>`;
}

/* Suggested draft pulled from earlier answers */
function draftBox(key, text, from = 'your idea') {
  if (FE.S[key]) return '';
  FE.opts['draft_' + key] = text;
  return `<div class="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
    <div class="flex items-center gap-2 text-xs font-medium text-emerald-800">${icon('file-check-2', 'h-3.5 w-3.5')} Drafted from ${from}</div>
    <div class="mt-2 text-[15px] text-slate-800">${text}</div>
    <button onclick="FE.S['${key}']=FE.opts['draft_${key}']; FE.draw()" class="mt-3 rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white">Use this</button>
  </div>`;
}

/* ---------- Blind-spot review: one card at a time ---------- */
function blindSpotView(list, stateKey, nextId) {
  const st = FE.S[stateKey];
  const reviewed = Object.keys(st.res).length;
  const done = st.i >= list.length;
  const c = list[Math.min(st.i, list.length - 1)];
  const card = done
    ? `<div class="q flex flex-col items-center text-center">
        <div class="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">${icon('check-circle-2', 'h-7 w-7')}</div>
        <h2 class="mt-6 text-[28px] font-semibold tracking-tight">All reviewed</h2>
        <p class="mt-2 text-[15px] text-slate-500"><span class="num">${Object.values(st.res).filter((r) => r === 'park').length}</span> parked for later.</p>
        <button onclick="FE.goId('${nextId}')" class="mt-8 flex items-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white">See your brief ${icon('arrow-right')}</button>
      </div>`
    : `<div class="q">
        <div class="text-sm text-slate-500"><span class="num">${st.i + 1}</span> of <span class="num">${list.length}</span> · ${c.tag}</div>
        <div class="mt-6 rounded-3xl border border-line bg-white p-10">
          <div class="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-50 text-amber-700">${icon(c.icon, 'h-5 w-5')}</div>
          <h2 class="mt-6 text-[26px] font-semibold leading-tight tracking-tight">${c.t}</h2>
          <p class="mt-3 text-[17px] leading-relaxed text-slate-600">${c.d}</p>
        </div>
        <div class="mt-6 flex gap-3">
          <button onclick="bsAct('${stateKey}','ok')" class="flex-1 rounded-xl bg-slate-900 py-3.5 text-sm font-semibold text-white">Got it</button>
          ${c.fix ? `<button onclick="bsAct('${stateKey}','fix'); ${c.fix}" class="flex-1 rounded-xl border border-line py-3.5 text-sm font-medium hover:bg-surface">Fix now</button>` : ''}
          <button onclick="bsAct('${stateKey}','park')" class="flex items-center justify-center gap-2 rounded-xl border border-line px-5 py-3.5 text-sm font-medium hover:bg-surface">${icon('bookmark')} Park</button>
        </div>
      </div>`;
  return `
  <div class="grid h-full grid-cols-2">
    <div class="flex flex-col justify-center overflow-y-auto px-14 pb-24 pt-12 scroll-thin">${card}</div>
    <aside class="overflow-y-auto border-l border-line bg-surface px-10 pb-24 pt-12 scroll-thin">
      <div class="text-sm text-slate-500">Things to consider</div>
      <div class="mt-1 text-2xl font-semibold"><span class="num">${reviewed}</span> of <span class="num">${list.length}</span> reviewed</div>
      <div class="mt-8 space-y-2">
        ${list.map((x, i) => {
          const r = st.res[i];
          const ic = r === 'ok' ? icon('check', 'h-4 w-4 text-emerald-700') : r === 'park' ? icon('bookmark', 'h-4 w-4 text-amber-600') : r === 'fix' ? icon('wrench', 'h-4 w-4 text-slate-600') : `<span class="num text-xs text-slate-400">${i + 1}</span>`;
          return `<button onclick="FE.S['${stateKey}'].i=${i}; FE.draw()" class="flex w-full items-center gap-4 rounded-xl bg-white p-4 text-left ${i === st.i ? 'ring-1 ring-slate-900' : ''}">
            <span class="flex w-5 justify-center">${ic}</span><span class="flex-1 text-sm ${r ? 'text-slate-500' : 'text-slate-800'}">${x.t}</span></button>`;
        }).join('')}
      </div>
    </aside>
  </div>`;
}
function bsAct(key, r) { const st = FE.S[key]; st.res[st.i] = r; st.i++; if (r === 'park') toast('Parked in Open Questions'); FE.draw(); }
