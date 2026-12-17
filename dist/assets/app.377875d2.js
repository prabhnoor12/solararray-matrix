/* SolarArrayMatrix — Interactive Solar Array, Cold-Weather Voc Spike, MPPT & Battery Bank Engine */
(() => {
  'use strict';

  // 1. Adaptive Light/Dark Theme Toggle
  const metaScheme = document.querySelector('meta[name="color-scheme"]');
  const themeBtn = document.getElementById('theme-toggle');
  const savedTheme = localStorage.getItem('solararray-theme');
  if (savedTheme && metaScheme) metaScheme.setAttribute('content', savedTheme);
  if (themeBtn && metaScheme) {
    const syncLabel = () => {
      const cur = metaScheme.getAttribute('content');
      themeBtn.textContent = cur === 'dark' ? '☀️ Light' : cur === 'light' ? '🌓 Auto' : '🌙 Dark';
    };
    syncLabel();
    themeBtn.addEventListener('click', () => {
      const cur = metaScheme.getAttribute('content');
      const next = cur === 'light dark' ? 'dark' : cur === 'dark' ? 'light' : 'light dark';
      metaScheme.setAttribute('content', next);
      localStorage.setItem('solararray-theme', next);
      syncLabel();
    });
  }

  // 2. Lazy-Hydrated Global Quick-Jump Search
  const jumpInput = document.getElementById('quick-jump');
  const jumpList = document.getElementById('solar-pages-list');
  if (jumpInput && jumpList) {
    const urlMap = new Map();
    let loadPromise = null;
    const ensureLoaded = () => {
      if (loadPromise || urlMap.size > 0) return loadPromise || Promise.resolve();
      loadPromise = fetch('/assets/solar-jump.json')
        .then((r) => (r.ok ? r.json() : []))
        .then((items) => {
          const frag = document.createDocumentFragment();
          for (const it of items) {
            if (!it || !it.label || !it.url) continue;
            const opt = document.createElement('option');
            opt.value = it.label;
            opt.dataset.url = it.url;
            frag.appendChild(opt);
            urlMap.set(it.label, it.url);
          }
          jumpList.appendChild(frag);
        })
        .catch(() => {});
      return loadPromise;
    };
    const tryJump = () => {
      const val = jumpInput.value.trim();
      if (urlMap.has(val)) window.location.href = urlMap.get(val);
    };
    jumpInput.addEventListener('focus', ensureLoaded, { once: true });
    jumpInput.addEventListener('pointerdown', ensureLoaded, { once: true });
    jumpInput.addEventListener('input', () => ensureLoaded().then(tryJump));
    jumpInput.addEventListener('change', tryJump);
  }

  // 3. Interactive Solar Array, Cold-Weather Voc & MPPT Calculator
  const calcEl = document.getElementById('solar-calculator');
  if (calcEl) {
    const inpSeries = document.getElementById('inp-series');
    const inpParallel = document.getElementById('inp-parallel');
    const inpPanelW = document.getElementById('inp-panel-w');
    const inpPanelVoc = document.getElementById('inp-panel-voc');
    const inpMinTemp = document.getElementById('inp-min-temp');
    const inpMpptMaxV = document.getElementById('inp-mppt-v');
    const inpSysV = document.getElementById('inp-sys-v');
    const inpPsh = document.getElementById('inp-psh');

    const outWatts = document.getElementById('out-watts');
    const outVocStc = document.getElementById('out-voc-stc');
    const outVocCold = document.getElementById('out-voc-cold');
    const outDailyKwh = document.getElementById('out-daily-kwh');
    const outMpptAmps = document.getElementById('out-mppt-amps');
    const outVerdict = document.getElementById('out-verdict');
    const svgColdLabel = document.getElementById('svg-cold-voc');
    const svgBarFill = document.getElementById('svg-voc-bar');
    const svgStringLabel = document.getElementById('svg-string-label');

    // Hydrate from URL #hash if present
    if (window.location.hash.length > 1) {
      const hp = new URLSearchParams(window.location.hash.slice(1));
      if (hp.has('s') && inpSeries) inpSeries.value = hp.get('s');
      if (hp.has('p') && inpParallel) inpParallel.value = hp.get('p');
      if (hp.has('pw') && inpPanelW) inpPanelW.value = hp.get('pw');
      if (hp.has('voc') && inpPanelVoc) inpPanelVoc.value = hp.get('voc');
      if (hp.has('t') && inpMinTemp) inpMinTemp.value = hp.get('t');
      if (hp.has('mv') && inpMpptMaxV) inpMpptMaxV.value = hp.get('mv');
      if (hp.has('sv') && inpSysV) inpSysV.value = hp.get('sv');
    }

    const recalc = () => {
      const s = Math.max(1, parseInt(inpSeries?.value || '4', 10));
      const p = Math.max(1, parseInt(inpParallel?.value || '2', 10));
      const pw = Math.max(50, parseFloat(inpPanelW?.value || '400'));
      const voc = Math.max(12, parseFloat(inpPanelVoc?.value || '37.2'));
      const minTempF = parseFloat(inpMinTemp?.value || '0');
      const mpptMaxV = Math.max(30, parseFloat(inpMpptMaxV?.value || '150'));
      const sysV = Math.max(12, parseFloat(inpSysV?.value || '48'));
      const psh = Math.max(1, parseFloat(inpPsh?.value || '4.0'));

      const totalWatts = s * p * pw;
      const stcVoc = s * voc;
      const tempC = (minTempF - 32) * (5 / 9);
      const deltaC = Math.max(0, 25 - tempC);
      const coldVoc = stcVoc * (1 + deltaC * 0.0033);
      const dailyKwh = (totalWatts * psh * 0.80) / 1000;
      const mpptAmps = Math.ceil((totalWatts / sysV) * 1.05);
      const vocPct = Math.round((coldVoc / mpptMaxV) * 100);

      if (outWatts) outWatts.textContent = `${totalWatts.toLocaleString()} W`;
      if (outVocStc) outVocStc.textContent = `${stcVoc.toFixed(1)} V`;
      if (outVocCold) outVocCold.textContent = `${coldVoc.toFixed(1)} V`;
      if (outDailyKwh) outDailyKwh.textContent = `${dailyKwh.toFixed(2)} kWh/d`;
      if (outMpptAmps) outMpptAmps.textContent = `${mpptAmps} A MPPT`;

      if (svgStringLabel) svgStringLabel.textContent = `${s}S${p}P Array (${totalWatts.toLocaleString()}W) • ${minTempF}°F Cold Spike`;
      if (svgColdLabel) svgColdLabel.textContent = `${coldVoc.toFixed(1)}V / ${mpptMaxV}V (${vocPct}%)`;
      if (svgBarFill) {
        const w = Math.min(280, Math.max(12, Math.round((coldVoc / mpptMaxV) * 280)));
        svgBarFill.setAttribute('width', String(w));
        svgBarFill.setAttribute('fill', vocPct > 100 ? '#ef4444' : vocPct >= 88 ? '#f59e0b' : '#22c55e');
      }

      if (outVerdict) {
        if (coldVoc > mpptMaxV) {
          outVerdict.className = 'alert-banner danger';
          outVerdict.innerHTML = `<strong>⚠️ OVER-VOLTAGE MPPT FAILURE AT ${minTempF}°F:</strong> Your ${s}S string sits at ${stcVoc.toFixed(1)}V at 77°F, but spikes to <strong>${coldVoc.toFixed(1)}V</strong> on a ${minTempF}°F morning — exceeding your <strong>${mpptMaxV}V MPPT ceiling</strong>! Drop to <strong>${Math.max(1, Math.floor(mpptMaxV / (voc * (1 + deltaC * 0.0033))))} panels in series</strong> or upgrade to a higher-voltage MPPT.`;
        } else if (vocPct >= 88) {
          outVerdict.className = 'alert-banner';
          outVerdict.innerHTML = `<strong>⚡ TIGHT COLD-WEATHER MARGIN (${vocPct}%):</strong> Cold Voc reaches <strong>${coldVoc.toFixed(1)}V</strong> vs your ${mpptMaxV}V MPPT limit. Verify your lowest record winter morning temperature before finalizing string wiring.`;
        } else {
          outVerdict.className = 'alert-banner ok';
          outVerdict.innerHTML = `<strong>✓ SAFE COLD-WEATHER STRING (${vocPct}% OF MPPT LIMIT):</strong> ${s}S${p}P (${totalWatts.toLocaleString()}W) peaks at <strong>${coldVoc.toFixed(1)}V</strong> at ${minTempF}°F — safely below your ${mpptMaxV}V ceiling, yielding ~<strong>${dailyKwh.toFixed(2)} kWh/day</strong> at ${psh} Peak Sun Hours (requires ${mpptAmps}A MPPT on ${sysV}V).`;
        }
      }
    };

    [inpSeries, inpParallel, inpPanelW, inpPanelVoc, inpMinTemp, inpMpptMaxV, inpSysV, inpPsh].forEach((el) => {
      if (el) el.addEventListener('input', recalc);
      if (el) el.addEventListener('change', recalc);
    });
    recalc();

    // Shareable #hash link (ZERO query strings!)
    const shareBtn = document.getElementById('btn-copy-link');
    if (shareBtn) {
      shareBtn.addEventListener('click', () => {
        const url = new URL(window.location.href);
        url.search = '';
        const hp = new URLSearchParams();
        if (inpSeries) hp.set('s', inpSeries.value);
        if (inpParallel) hp.set('p', inpParallel.value);
        if (inpPanelW) hp.set('pw', inpPanelW.value);
        if (inpPanelVoc) hp.set('voc', inpPanelVoc.value);
        if (inpMinTemp) hp.set('t', inpMinTemp.value);
        if (inpMpptMaxV) hp.set('mv', inpMpptMaxV.value);
        if (inpSysV) hp.set('sv', inpSysV.value);
        url.hash = hp.toString();
        window.history.replaceState({}, '', url.toString());
        if (navigator.clipboard) navigator.clipboard.writeText(url.toString());
        shareBtn.textContent = '✓ Shareable Link Copied!';
        setTimeout(() => { shareBtn.textContent = '🔗 Copy Shareable Link'; }, 2000);
      });
    }
  }

  // 4. Print Button
  const printBtn = document.getElementById('btn-print-sheet');
  if (printBtn) printBtn.addEventListener('click', () => window.print());

  // 5. Auto-Saved Solar Hardware BOM Checklist
  const bomEl = document.getElementById('solar-bom-checklist');
  if (bomEl) {
    const key = 'solar-bom-' + window.location.pathname;
    let state = {};
    try { state = JSON.parse(localStorage.getItem(key) || '{}'); } catch (_) {}
    const rows = [...bomEl.querySelectorAll('.bom-row')];
    const syncBom = () => {
      let checked = 0;
      let total = 0;
      const next = {};
      rows.forEach((r) => {
        const id = r.dataset.bomId;
        const cb = r.querySelector('input[type="checkbox"]');
        const pr = r.querySelector('.bom-price-input');
        const cost = Math.max(0, parseFloat(pr?.value || '0') || 0);
        total += cost;
        if (cb?.checked) checked++;
        next[id] = { c: !!cb?.checked, p: cost };
      });
      const pTxt = document.getElementById('bom-progress-txt');
      const gTot = document.getElementById('bom-grand-total');
      if (pTxt) pTxt.textContent = `${checked} / ${rows.length} Items Checked`;
      if (gTot) gTot.textContent = `$${Math.round(total).toLocaleString()}`;
      try { localStorage.setItem(key, JSON.stringify(next)); } catch (_) {}
    };
    rows.forEach((r) => {
      const id = r.dataset.bomId;
      const cb = r.querySelector('input[type="checkbox"]');
      const pr = r.querySelector('.bom-price-input');
      if (state[id]) {
        if (cb) cb.checked = !!state[id].c;
        if (pr && state[id].p !== undefined) pr.value = String(state[id].p);
      }
      cb?.addEventListener('change', syncBom);
      pr?.addEventListener('input', syncBom);
    });
    syncBom();
  }

  // 6. Saved Solar Systems Binder
  const BINDER_KEY = 'solararray-binder-v1';
  const getBinder = () => { try { return JSON.parse(localStorage.getItem(BINDER_KEY) || '[]'); } catch (_) { return []; } };
  const setBinder = (arr) => { try { localStorage.setItem(BINDER_KEY, JSON.stringify(arr)); } catch (_) {} };
  const drawer = document.getElementById('project-binder-drawer');
  const backdrop = document.getElementById('binder-backdrop');
  const countEl = document.getElementById('binder-count');
  const listEl = document.getElementById('binder-items-list');

  const renderBinder = () => {
    const items = getBinder();
    if (countEl) countEl.textContent = String(items.length);
    if (!listEl) return;
    if (!items.length) {
      listEl.innerHTML = '<p style="font-size:0.82rem;color:var(--text-muted)">No solar systems saved yet. Click <strong>📌 Save Solar Spec</strong> on any calculator page to keep your string &amp; MPPT specs handy.</p>';
      return;
    }
    listEl.innerHTML = items.map((it, idx) => `
      <div class="binder-item">
        <strong>${it.title}</strong>
        <div style="font-family:var(--font-mono);margin:4px 0">${it.summary}</div>
        <div style="display:flex;gap:8px;margin-top:6px">
          <a href="${it.url}" class="action-pill" style="text-decoration:none">Open →</a>
          <button type="button" class="action-pill" data-del-idx="${idx}">Remove</button>
        </div>
      </div>`).join('');
    listEl.querySelectorAll('[data-del-idx]').forEach((b) => {
      b.addEventListener('click', () => {
        const next = getBinder();
        next.splice(Number(b.dataset.delIdx), 1);
        setBinder(next);
        renderBinder();
      });
    });
  };

  document.getElementById('btn-open-binder')?.addEventListener('click', () => {
    drawer?.classList.add('open');
    backdrop?.classList.add('open');
    renderBinder();
  });
  const closeBinder = () => { drawer?.classList.remove('open'); backdrop?.classList.remove('open'); };
  document.getElementById('btn-close-binder')?.addEventListener('click', closeBinder);
  backdrop?.addEventListener('click', closeBinder);

  document.getElementById('btn-save-solar')?.addEventListener('click', () => {
    const title = document.querySelector('h1')?.textContent?.trim() || 'Solar System';
    const w = document.getElementById('out-watts')?.textContent || '';
    const v = document.getElementById('out-voc-cold')?.textContent || '';
    const items = getBinder().filter((x) => x.url !== window.location.pathname);
    items.unshift({ title, summary: `${w} • Cold Voc: ${v}`, url: window.location.pathname });
    setBinder(items.slice(0, 15));
    renderBinder();
    drawer?.classList.add('open');
    backdrop?.classList.add('open');
  });
  renderBinder();

  // 7. Sortable Tables
  document.querySelectorAll('table[data-sortable]').forEach((table) => {
    const headers = table.querySelectorAll('thead th');
    headers.forEach((th, idx) => {
      const btn = th.querySelector('.sort-btn');
      if (!btn) return;
      btn.addEventListener('click', () => {
        const tbody = table.tBodies[0];
        if (!tbody) return;
        const asc = th.getAttribute('aria-sort') !== 'ascending';
        headers.forEach((h) => h.setAttribute('aria-sort', 'none'));
        th.setAttribute('aria-sort', asc ? 'ascending' : 'descending');
        const rows = [...tbody.rows];
        rows.sort((a, b) => {
          const av = parseFloat(a.cells[idx]?.dataset.sort ?? a.cells[idx]?.textContent ?? '0');
          const bv = parseFloat(b.cells[idx]?.dataset.sort ?? b.cells[idx]?.textContent ?? '0');
          if (!Number.isNaN(av) && !Number.isNaN(bv)) return asc ? av - bv : bv - av;
          return asc
            ? (a.cells[idx]?.textContent || '').localeCompare(b.cells[idx]?.textContent || '')
            : (b.cells[idx]?.textContent || '').localeCompare(a.cells[idx]?.textContent || '');
        });
        rows.forEach((r) => tbody.appendChild(r));
      });
    });
  });
})();
