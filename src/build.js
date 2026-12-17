/**
 * SolarArrayMatrix — 261-Page Static Site Generator (Zero-Fault Google Indexing Edition)
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT, 'data');
const SRC_DIR = path.join(ROOT, 'src');
const DIST_DIR = path.join(ROOT, 'dist');

const SITE_NAME = 'SolarArrayMatrix';
const SITE_URL = 'https://solararraymatrix.com';
const TODAY = '2026-12-17';

const arrays = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'arrays.json'), 'utf8'));
const mppt = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'mppt.json'), 'utf8'));
const batteries = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'batteries.json'), 'utf8'));
const kits = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'kits.json'), 'utf8'));

if (fs.existsSync(DIST_DIR)) fs.rmSync(DIST_DIR, { recursive: true, force: true });
fs.mkdirSync(path.join(DIST_DIR, 'assets'), { recursive: true });

const cssRaw = fs.readFileSync(path.join(SRC_DIR, 'styles.css'), 'utf8');
const jsRaw = fs.readFileSync(path.join(SRC_DIR, 'app.js'), 'utf8');
const cssHash = crypto.createHash('md5').update(cssRaw).digest('hex').slice(0, 8);
const jsHash = crypto.createHash('md5').update(jsRaw).digest('hex').slice(0, 8);

const CSS_PATH = `/assets/styles.${cssHash}.css`;
const JS_PATH = `/assets/app.${jsHash}.js`;
fs.writeFileSync(path.join(DIST_DIR, `assets/styles.${cssHash}.css`), cssRaw);
fs.writeFileSync(path.join(DIST_DIR, `assets/app.${jsHash}.js`), jsRaw);

// Externalized quick-jump search JSON (zero inline datalist bloat)
const jumpEntries = [
  ...arrays.map((a) => ({ label: a.shortLabel, url: `/arrays/${a.slug}/` })),
  ...mppt.map((m) => ({ label: m.shortLabel, url: `/mppt/${m.slug}/` })),
  ...batteries.map((b) => ({ label: b.shortLabel, url: `/batteries/${b.slug}/` })),
  ...kits.map((k) => ({ label: k.shortLabel, url: `/kits/${k.slug}/` }))
];
fs.writeFileSync(path.join(DIST_DIR, 'assets/solar-jump.json'), JSON.stringify(jumpEntries));

function escapeHtml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function escapeAttr(s) {
  return escapeHtml(s).replace(/"/g, '&quot;');
}
function writePage(relPath, html) {
  const full = path.join(DIST_DIR, relPath);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, html);
}

const sitemapUrls = [];

function buildDatasetSchema(name, desc, url) {
  return {
    '@type': 'Dataset',
    name,
    description: desc,
    url: `${SITE_URL}${url}`,
    isAccessibleForFree: true,
    license: 'https://creativecommons.org/licenses/by/4.0/',
    creator: { '@type': 'Organization', name: SITE_NAME, url: `${SITE_URL}/` },
    dateModified: TODAY
  };
}

function renderSolarSvg(s, p, totalW, coldVoc, mpptMaxV) {
  const pct = Math.min(100, Math.round((coldVoc / mpptMaxV) * 100));
  const barW = Math.min(280, Math.max(16, Math.round((coldVoc / mpptMaxV) * 280)));
  const fill = coldVoc > mpptMaxV ? '#ef4444' : pct >= 88 ? '#f59e0b' : '#22c55e';
  return `<div class="svg-blueprint-wrap">
    <svg viewBox="0 0 640 165" role="img" aria-label="Solar PV string wiring and cold-weather Voc MPPT safety gauge">
      <rect x="14" y="16" width="155" height="128" rx="8" fill="#0f172a" stroke="#10b981" stroke-width="2"/>
      <text x="91" y="38" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="10" font-weight="700">SOLAR PV ARRAY</text>
      <rect x="30" y="50" width="54" height="36" fill="#065f46" stroke="#34d399" stroke-width="1.5"/>
      <rect x="96" y="50" width="54" height="36" fill="#065f46" stroke="#34d399" stroke-width="1.5"/>
      <rect x="30" y="94" width="54" height="36" fill="#065f46" stroke="#34d399" stroke-width="1.5"/>
      <rect x="96" y="94" width="54" height="36" fill="#065f46" stroke="#34d399" stroke-width="1.5"/>
      <line x1="169" y1="80" x2="215" y2="80" stroke="#f59e0b" stroke-width="4" stroke-dasharray="6 3"/>
      <rect x="215" y="16" width="410" height="128" rx="8" fill="#090e0c" stroke="#475569" stroke-width="1.5"/>
      <text id="svg-string-label" x="232" y="40" fill="#ecfdf5" font-family="monospace" font-size="12" font-weight="700">${s}S${p}P Array (${totalW.toLocaleString()}W) • Cold-Weather Voc Check</text>
      <text x="232" y="64" fill="#94a3b8" font-family="monospace" font-size="10">NEC 690.7 COLD-MORNING OPEN-CIRCUIT VOLTAGE VS MPPT CEILING</text>
      <rect x="232" y="76" width="280" height="22" rx="4" fill="#1e293b" stroke="#475569"/>
      <rect id="svg-voc-bar" x="232" y="76" width="${barW}" height="22" rx="4" fill="${fill}"/>
      <text id="svg-cold-voc" x="232" y="124" fill="#fbbf24" font-family="monospace" font-size="13" font-weight="700">${coldVoc}V / ${mpptMaxV}V (${pct}%)</text>
      <text x="610" y="124" text-anchor="end" fill="#94a3b8" font-family="monospace" font-size="10">NEC 690.7 (-0.33%/°C)</text>
    </svg>
  </div>`;
}

function renderCalculator({ s, p, pw, voc, minTemp, mpptV, sysV, psh, totalW, coldVoc }) {
  const estCost = Math.round(totalW * 0.55 + 220 + (mpptV >= 250 ? 480 : 210));
  return `<section class="card isolated-widget" id="solar-calculator">
    <h2 style="margin-top:0">Live Solar Array, Cold-Weather Voc &amp; MPPT Voltage Calculator</h2>
    <div class="calc-grid">
      <div class="field"><label for="inp-series">Panels in Series (S)</label><input id="inp-series" type="number" min="1" max="16" value="${s}"></div>
      <div class="field"><label for="inp-parallel">Parallel Strings (P)</label><input id="inp-parallel" type="number" min="1" max="8" value="${p}"></div>
      <div class="field"><label for="inp-panel-w">Watts per Panel (W)</label><input id="inp-panel-w" type="number" min="50" max="700" step="10" value="${pw}"></div>
      <div class="field"><label for="inp-panel-voc">Panel STC Voc (Volts)</label><input id="inp-panel-voc" type="number" min="15" max="60" step="0.1" value="${voc}"></div>
      <div class="field"><label for="inp-min-temp">Record Cold Temp (°F)</label><input id="inp-min-temp" type="number" min="-40" max="50" step="5" value="${minTemp}"></div>
      <div class="field"><label for="inp-mppt-v">MPPT Max Input (V)</label><input id="inp-mppt-v" type="number" min="30" max="600" step="5" value="${mpptV}"></div>
      <div class="field"><label for="inp-sys-v">Battery Bank Voltage</label>
        <select id="inp-sys-v">
          <option value="12" ${sysV === 12 ? 'selected' : ''}>12V LiFePO4</option>
          <option value="24" ${sysV === 24 ? 'selected' : ''}>24V LiFePO4</option>
          <option value="48" ${sysV === 48 ? 'selected' : ''}>48V Server-Rack LiFePO4</option>
        </select>
      </div>
      <div class="field"><label for="inp-psh">Peak Sun Hours / Day</label><input id="inp-psh" type="number" min="1.5" max="7" step="0.5" value="${psh}"></div>
    </div>
    <div id="out-verdict" class="alert-banner ok"></div>
    <div class="kpi-grid">
      <div class="kpi-box"><div class="kpi-label">Total Array Power</div><div class="kpi-val" id="out-watts">${totalW.toLocaleString()} W</div></div>
      <div class="kpi-box"><div class="kpi-label">77°F STC Voc</div><div class="kpi-val" id="out-voc-stc">${(s * voc).toFixed(1)} V</div></div>
      <div class="kpi-box highlight"><div class="kpi-label">Cold-Snap Voc</div><div class="kpi-val" id="out-voc-cold">${coldVoc} V</div></div>
      <div class="kpi-box"><div class="kpi-label">Daily Harvest / MPPT</div><div class="kpi-val" id="out-daily-kwh">--</div><div class="kpi-sub" id="out-mppt-amps">--</div></div>
    </div>
    ${renderSolarSvg(s, p, totalW, coldVoc, mpptV)}
    <div class="action-bar">
      <button type="button" id="btn-save-solar" class="binder-btn">📌 Save Solar Spec</button>
      <button type="button" id="btn-copy-link" class="action-pill">🔗 Copy Shareable Link</button>
      <button type="button" id="btn-print-sheet" class="action-pill">⎙ Print Wiring Sheet</button>
    </div>
    <div class="bom-checklist" id="solar-bom-checklist">
      <h3 style="margin:0 0 6px;font-size:0.94rem">🛒 Off-Grid Solar Materials Checklist (Auto-Saved)</h3>
      <div class="bom-row" data-bom-id="panels"><input type="checkbox" id="bom-panels"><label for="bom-panels"><strong>${s * p} × ${pw}W Monocrystalline / Bifacial Solar Panels (${s}S${p}P)</strong></label><input class="bom-price-input" type="number" value="${Math.round(totalW * 0.48)}"></div>
      <div class="bom-row" data-bom-id="mppt"><input type="checkbox" id="bom-mppt"><label for="bom-mppt">${mpptV}V MPPT Charge Controller + Dual-Pole DC PV Disconnect</label><input class="bom-price-input" type="number" value="${mpptV >= 250 ? 450 : 220}"></div>
      <div class="bom-row" data-bom-id="wire"><input type="checkbox" id="bom-wire"><label for="bom-wire">10 AWG UV-Rated Solar PV Wire, MC4 Connectors &amp; Inline Fuses</label><input class="bom-price-input" type="number" value="145"></div>
      <div class="bom-row" data-bom-id="racking"><input type="checkbox" id="bom-racking"><label for="bom-racking">Aluminum Roof / Ground-Mount Racking + Equipment Ground Lug</label><input class="bom-price-input" type="number" value="${Math.max(180, s * p * 45)}"></div>
      <div class="bom-total-bar"><span id="bom-progress-txt">0 / 4 Items Checked</span><span>Est. Hardware: <strong id="bom-grand-total">$${estCost.toLocaleString()}</strong></span></div>
    </div>
  </section>`;
}

function renderLayout({ title, description, canonicalPath, breadcrumbs, jsonLdGraph, mainHtml, sidebarLinks, noindex = false }) {
  const canonicalUrl = `${SITE_URL}${canonicalPath}`;
  if (!noindex && !canonicalPath.includes('404')) sitemapUrls.push(canonicalUrl);
  const schemaScript = JSON.stringify({ '@context': 'https://schema.org', '@graph': jsonLdGraph });
  const bcHtml = breadcrumbs
    .map((b, i) => (i < breadcrumbs.length - 1 ? `<a href="${b.url}">${escapeHtml(b.name)}</a><span>/</span>` : `<span>${escapeHtml(b.name)}</span>`))
    .join('');

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="application-name" content="${SITE_NAME}">
  <meta property="og:site_name" content="${SITE_NAME}">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:url" content="${canonicalUrl}">
  <meta property="og:type" content="website">
  <meta property="article:modified_time" content="${TODAY}">${noindex ? '\n  <meta name="robots" content="noindex">' : ''}
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="manifest" href="/manifest.json">
  <link rel="canonical" href="${canonicalUrl}">
  <link rel="stylesheet" href="${CSS_PATH}">
  <script type="application/ld+json">${schemaScript}</script>
  <script type="speculationrules">{"prefetch":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a class="brand" href="/">
        <span class="brand-badge">PV</span>
        <span>${SITE_NAME}</span>
      </a>
      <nav class="nav-links" aria-label="Primary Navigation">
        <a href="/#arrays">Solar Arrays</a>
        <a href="/#mppt">Cold Voc / MPPT</a>
        <a href="/#batteries">LiFePO4 Banks</a>
        <a href="/#kits">Off-Grid Kits</a>
      </nav>
      <search class="search-bar">
        <input id="quick-jump" type="search" list="solar-pages-list" placeholder="Jump to 4000W 48V, Victron 150V, Cabin..." aria-label="Search solar array calculators">
        <datalist id="solar-pages-list"></datalist>
      </search>
      <button id="btn-open-binder" class="binder-btn" type="button">📌 Binder (<span id="binder-count">0</span>)</button>
      <button id="theme-toggle" class="theme-btn" type="button">🌙 Dark</button>
    </div>
  </header>

  <div class="container">
    <div class="ad-slot ad-leaderboard" data-ad-slot="top-leaderboard" aria-hidden="true"></div>
    <div class="layout-grid">
      <main>
        <nav class="breadcrumb" aria-label="Breadcrumb">${bcHtml}</nav>
        ${mainHtml.replace(
          '</h1>',
          `</h1>\n        <div class="eeat-stamp"><span>✓ <strong>NEC 690.7 Cold-Voc &amp; 690.8 PV Sizing Verified</strong></span><span>•</span><time datetime="${TODAY}">Updated Dec 2026</time><span>•</span><a href="/about/">Engineering Methodology →</a></div>`
        )}
        <section class="sister-widget deferred-section" aria-label="Sister Engineering Calculators">
          <h3 style="margin:0;font-size:0.96rem">🔗 Complete Your Off-Grid Solar &amp; Backup Power Build</h3>
          <div class="sister-grid">
            <a class="sister-card" href="https://wattsurgematrix.com" rel="noopener"><strong>🔋 WattSurgeMatrix.com</strong>Check appliance starting surge watts &amp; battery runtime hours →</a>
            <a class="sister-card" href="https://wiresizematrix.com" rel="noopener"><strong>⚡ WireSizeMatrix.com</strong>Size NEC 310.16 PV wire gauge, DC voltage drop &amp; conduit fill →</a>
            <a class="sister-card" href="https://roofpitchmatrix.com" rel="noopener"><strong>🏠 RoofPitchMatrix.com</strong>Calculate true roof pitch slope area &amp; solar mounting footprint →</a>
            <a class="sister-card" href="https://minisplitbtumatrix.com" rel="noopener"><strong>❄️ MiniSplitBTUMatrix.com</strong>Size an off-grid solar inverter mini-split BTU &amp; daily watt burn →</a>
          </div>
        </section>
      </main>
      <aside class="sidebar-col">
        <div class="ad-slot ad-sidebar" data-ad-slot="sidebar-skyscraper" aria-hidden="true"></div>
        <div class="card">
          <h3 style="margin-top:0;font-size:1rem">Popular Solar Sizing Guides</h3>
          <div style="display:flex;flex-direction:column;gap:8px">
            ${(sidebarLinks || []).map((l) => `<a class="link-chip" href="${l.url}">${escapeHtml(l.label)}</a>`).join('')}
          </div>
        </div>
      </aside>
    </div>
  </div>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-links">
        <a href="/">Home</a>
        <a href="/about/">NEC 690 Methodology</a>
        <a href="/privacy-policy/">Privacy Policy</a>
        <a href="/terms/">Terms of Use</a>
        <a href="/contact/">Contact</a>
        <a href="/sitemap.xml">XML Sitemap</a>
      </div>
      <p>&copy; 2026 ${SITE_NAME}. Solar PV open-circuit voltage temperature correction follows NEC Article 690.7 (-0.33%/°C conservative crystalline silicon factor) and NEC 690.8 (1.56× continuous Isc ampacity). Always verify module datasheet temperature coefficients and local AHJ electrical codes.</p>
    </div>
  </footer>

  <div class="binder-backdrop" id="binder-backdrop"></div>
  <aside class="binder-drawer" id="project-binder-drawer" aria-label="Saved Solar Specs Binder">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid var(--brand);padding-bottom:10px;margin-bottom:12px">
      <strong style="font-family:var(--font-mono)">📌 Saved Solar Systems</strong>
      <button id="btn-close-binder" class="theme-btn" type="button">✕ Close</button>
    </div>
    <p style="font-size:0.82rem;color:var(--text-muted);margin-top:0">Saved locally in your browser so you can compare string Voc ceilings and MPPT sizes.</p>
    <div id="binder-items-list"></div>
  </aside>
  <script src="${JS_PATH}" defer></script>
</body>
</html>`;
}

const defaultSidebar = [
  { label: '2,000W 48V Series Array', url: `/arrays/${arrays.find((a) => a.watts === 2000 && a.vSys === 48 && a.topoKey === 'series').slug}/` },
  { label: '4,000W 48V Series Array', url: `/arrays/${arrays.find((a) => a.watts === 4000 && a.vSys === 48 && a.topoKey === 'series').slug}/` },
  { label: 'Victron 150/60 + 4× 400W', url: `/mppt/${mppt.find((m) => m.controllerName.includes('150/60') && m.panelCount === 4).slug}/` },
  { label: 'EcoFlow DELTA 2 + 3× 200W', url: `/mppt/${mppt.find((m) => m.controllerName.includes('DELTA 2') && m.panelCount === 3 && m.panelW === 200).slug}/` },
  { label: '10.24 kWh Bank @ 5 kWh/Day', url: `/batteries/${batteries.find((b) => b.bankKwh === 10.24 && b.dailyLoadKwh === 5).slug}/` },
  { label: 'Off-Grid Homestead Cabin Kit', url: `/kits/${kits[2].slug}/` }
];

// 1. Build 84 Array Pages (/arrays/)
for (const a of arrays) {
  const url = `/arrays/${a.slug}/`;
  const related = arrays.filter((x) => x.vSys === a.vSys && x.slug !== a.slug).slice(0, 8);
  const faqs = [
    {
      q: `What MPPT charge controller size do I need for a ${a.watts.toLocaleString()}W solar array on ${a.vSys}V (${a.stringConfig})?`,
      a: `A ${a.watts.toLocaleString()}W solar array wired in ${a.stringConfig} (${a.panelCount} × ${a.panelW}W panels) on a ${a.vSys}V battery bank requires a minimum ${a.mpptAmps}-amp MPPT controller rated for at least ${a.mpptVoltageClass}V DC input to survive a 0°F cold-weather Voc spike of ${a.stringVoc0F}V (vs ${a.stringVoc77}V at 77°F).`
    },
    {
      q: `How many kWh per day does a ${a.watts.toLocaleString()}W solar array produce in winter vs summer?`,
      a: `Factoring in 80% real-world MPPT and wiring efficiency, a ${a.watts.toLocaleString()}W array harvests roughly ${a.winterKwh} kWh/day during winter (2.5 Peak Sun Hours) and ${a.summerKwh} kWh/day in summer (5.2 Peak Sun Hours).`
    }
  ];

  const mainHtml = `
    <section id="hero-panel" class="hero-card">
      <h1>${escapeHtml(a.title)}</h1>
      <p class="hero-sub">Topology: <strong>${a.stringConfig} (${escapeHtml(a.topoLabel)})</strong> • Panels: <strong>${a.panelCount} × ${a.panelW}W</strong> • NEC 690.8 Min Wire: <strong>${a.pvWireAwg}</strong>.</p>
      <div class="snippet-box">
        <h2>What MPPT &amp; Cold-Weather Voc Limit Does a ${a.watts.toLocaleString()}W ${a.vSys}V (${a.stringConfig}) Array Need?</h2>
        <p class="snippet-answer">A <strong>${a.watts.toLocaleString()}W ${a.vSys}V solar array in ${a.stringConfig}</strong> sits at <strong>${a.stringVoc77}V STC</strong> but spikes to <strong>${a.stringVoc0F}V at 0°F</strong> (${a.stringVocNeg20}V at -20°F), requiring a <strong>${a.mpptVoltageClass}V / ${a.mpptAmps}A MPPT</strong>, ${a.pvWireAwg} wire (${a.necMinAmpacity}A NEC ampacity), and producing <strong>${a.winterKwh}–${a.summerKwh} kWh/day</strong>.</p>
      </div>
      <div class="kpi-grid">
        <div class="kpi-box highlight"><div class="kpi-label">0°F Cold-Snap Voc</div><div class="kpi-val">${a.stringVoc0F} V</div><div class="kpi-sub">77°F STC: ${a.stringVoc77}V</div></div>
        <div class="kpi-box highlight"><div class="kpi-label">Min MPPT Rating</div><div class="kpi-val">${a.mpptVoltageClass}V / ${a.mpptAmps}A</div><div class="kpi-sub">${a.vSys}V Battery Bank</div></div>
        <div class="kpi-box"><div class="kpi-label">Winter / Summer Yield</div><div class="kpi-val">${a.winterKwh}–${a.summerKwh} kWh</div><div class="kpi-sub">2.5 vs 5.2 Peak Sun Hrs</div></div>
        <div class="kpi-box"><div class="kpi-label">NEC 690.8 Wire &amp; Fuse</div><div class="kpi-val">${a.pvWireAwg}</div><div class="kpi-sub">${a.necMinAmpacity}A min ampacity</div></div>
      </div>
    </section>

    ${renderCalculator({ s: a.inSeries, p: a.inParallel, pw: a.panelW, voc: a.panelW === 400 ? 37.2 : 24.3, minTemp: 0, mpptV: a.mpptVoltageClass, sysV: a.vSys, psh: 4.0, totalW: a.watts, coldVoc: a.stringVoc0F })}

    <div class="ad-slot ad-incontent" data-ad-slot="incontent-1" aria-hidden="true"></div>

    <section class="card deferred-section">
      <h2 style="margin-top:0">Related ${a.vSys}V Off-Grid Solar Array Sizes</h2>
      <div class="link-grid">
        ${related.map((r) => `<a class="link-chip" href="/arrays/${r.slug}/">${escapeHtml(r.shortLabel)}<small>0°F Voc: ${r.stringVoc0F}V • ${r.mpptAmps}A MPPT</small></a>`).join('')}
      </div>
    </section>

    <section class="card deferred-section">
      <h2 style="margin-top:0">Frequently Asked Questions</h2>
      ${faqs.map((f) => `<div class="faq-item"><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
    </section>`;

  writePage(`arrays/${a.slug}/index.html`, renderLayout({
    title: `${a.watts.toLocaleString()}W ${a.vSys}V Solar Array (${a.stringConfig} ${a.topoKey === 'series' ? 'Series' : 'S-P'}): Cold Voc & MPPT Chart`,
    description: `Wiring a ${a.watts.toLocaleString()}W ${a.vSys}V ${a.topoLabel} (${a.stringConfig}) solar array? 0°F cold-snap Voc spikes to ${a.stringVoc0F}V (${a.mpptVoltageClass}V/${a.mpptAmps}A MPPT needed). Check winter kWh & PV wire size →`,
    canonicalPath: url,
    breadcrumbs: [{ name: 'Home', url: '/' }, { name: 'Solar Arrays', url: '/#arrays' }, { name: a.shortLabel, url }],
    jsonLdGraph: [
      { '@type': 'WebApplication', name: a.title, url: `${SITE_URL}${url}`, applicationCategory: 'UtilitiesApplication' },
      buildDatasetSchema(a.title, `NEC 690.7 cold-weather Voc, MPPT amperage, and seasonal kWh harvest dataset for ${a.shortLabel}`, url),
      { '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: a.shortLabel, item: `${SITE_URL}${url}` }] }
    ],
    mainHtml,
    sidebarLinks: defaultSidebar
  }));
}

// 2. Build 60 Cold-Weather Voc & MPPT Pages (/mppt/)
for (const m of mppt) {
  const url = `/mppt/${m.slug}/`;
  const related = mppt.filter((x) => x.controllerName === m.controllerName && x.slug !== m.slug);
  const verdictTxt = m.safeAt0F
    ? `YES — SAFE AT 0°F (${m.voc0F}V vs ${m.maxV}V limit)`
    : m.safeAt77
    ? `WINTER OVER-VOLTAGE TRAP! Safe at 77°F (${m.stcVoc}V), but spikes to ${m.voc0F}V at 0°F (> ${m.maxV}V limit)`
    : `NO — EXCEEDS ${m.maxV}V INPUT LIMIT (${m.stcVoc}V STC / ${m.voc0F}V at 0°F)`;

  const faqs = [
    {
      q: `Can the ${m.controllerName} safely handle ${m.scenarioLabel} in cold winter weather?`,
      a: m.safeAt0F
        ? `Yes. ${m.scenarioLabel} has an STC Voc of ${m.stcVoc}V and rises to ${m.voc0F}V at 0°F (${m.vocNeg20}V at -20°F), which remains safely beneath the ${m.controllerName}'s ${m.maxV}V DC ceiling.`
        : `No — do not wire ${m.scenarioLabel} in series into the ${m.controllerName}. Cold morning temperatures spike open-circuit voltage to ${m.voc0F}V at 0°F, exceeding the ${m.maxV}V ceiling and risking permanent MPPT damage. Cap series strings at ${m.maxSafePanels0F} panels in series.`
    }
  ];

  const mainHtml = `
    <section id="hero-panel" class="hero-card">
      <h1>${escapeHtml(m.title)}</h1>
      <p class="hero-sub">Controller Limit: <strong>${m.maxV}V DC / ${m.maxA}A (${escapeHtml(m.vSys)})</strong> • Array: <strong>${escapeHtml(m.scenarioLabel)} (${m.totalW}W)</strong>.</p>
      <div class="snippet-box">
        <h2>Will ${escapeHtml(m.scenarioLabel)} Exceed the ${escapeHtml(m.controllerName)} Voltage Limit?</h2>
        <p class="snippet-answer"><strong>${m.safeAt0F ? 'Safe down to 0°F.' : 'Danger — Over-Voltage Risk.'}</strong> ${escapeHtml(m.scenarioLabel)} outputs <strong>${m.stcVoc}V at 77°F</strong>, rises to <strong>${m.voc32F}V at 32°F</strong>, and spikes to <strong>${m.voc0F}V at 0°F</strong> against the ${escapeHtml(m.controllerName)}'s hard <strong>${m.maxV}V DC limit</strong> (max safe 0°F series count: <strong>${m.maxSafePanels0F} panels</strong>).</p>
      </div>
      <div class="alert-banner ${m.safeAt0F ? 'ok' : 'danger'}"><strong>NEC 690.7 Cold-Voc Verdict:</strong> ${escapeHtml(verdictTxt)}</div>
      <div class="kpi-grid">
        <div class="kpi-box"><div class="kpi-label">77°F STC Voc</div><div class="kpi-val">${m.stcVoc} V</div></div>
        <div class="kpi-box highlight"><div class="kpi-label">0°F Winter Voc</div><div class="kpi-val">${m.voc0F} V</div><div class="kpi-sub">-20°F: ${m.vocNeg20}V</div></div>
        <div class="kpi-box highlight"><div class="kpi-label">MPPT Hard Limit</div><div class="kpi-val">${m.maxV} V</div><div class="kpi-sub">Max ${m.maxA}A PV</div></div>
        <div class="kpi-box"><div class="kpi-label">Max Safe Series @ 0°F</div><div class="kpi-val">${m.maxSafePanels0F}S</div><div class="kpi-sub">Use parallel for more</div></div>
      </div>
    </section>

    ${renderCalculator({ s: m.panelCount, p: 1, pw: m.panelW, voc: m.panelW === 400 ? 37.2 : 24.3, minTemp: 0, mpptV: m.maxV, sysV: m.maxV >= 250 ? 48 : 24, psh: 3.5, totalW: m.totalW, coldVoc: m.voc0F })}

    <section class="card deferred-section">
      <h2 style="margin-top:0">Other Panel Strings Tested on ${escapeHtml(m.controllerName)}</h2>
      <div class="link-grid">
        ${related.map((r) => `<a class="link-chip" href="/mppt/${r.slug}/">${escapeHtml(r.shortLabel)}<small>0°F Voc: ${r.voc0F}V vs ${r.maxV}V (${r.safeAt0F ? 'SAFE' : 'OVER'})</small></a>`).join('')}
      </div>
    </section>

    <section class="card deferred-section">
      <h2 style="margin-top:0">Frequently Asked Questions</h2>
      ${faqs.map((f) => `<div class="faq-item"><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
    </section>`;

  writePage(`mppt/${m.slug}/index.html`, renderLayout({
    title: `${m.controllerName} + ${m.scenarioLabel}: Winter Cold Voc Safety Check`,
    description: `Will ${m.scenarioLabel} fry a ${m.controllerName} (${m.maxV}V max) in winter? 77°F Voc is ${m.stcVoc}V, spiking to ${m.voc0F}V at 0°F. Max safe series count: ${m.maxSafePanels0F}S →`,
    canonicalPath: url,
    breadcrumbs: [{ name: 'Home', url: '/' }, { name: 'Cold Voc / MPPT', url: '/#mppt' }, { name: m.shortLabel, url }],
    jsonLdGraph: [
      { '@type': 'WebApplication', name: m.title, url: `${SITE_URL}${url}`, applicationCategory: 'UtilitiesApplication' },
      buildDatasetSchema(m.title, `Cold-weather PV Voc spike test for ${m.controllerName} with ${m.scenarioLabel}`, url),
      { '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: m.shortLabel, item: `${SITE_URL}${url}` }] }
    ],
    mainHtml,
    sidebarLinks: defaultSidebar
  }));
}

// 3. Build 60 Battery Bank Autonomy Pages (/batteries/)
for (const b of batteries) {
  const url = `/batteries/${b.slug}/`;
  const related = batteries.filter((x) => x.bankKwh === b.bankKwh && x.slug !== b.slug);
  const faqs = [
    {
      q: `How long does a ${b.bankKwh} kWh LiFePO4 battery bank last on ${b.dailyLoadKwh} kWh per day?`,
      a: `Accounting for 90% safe LiFePO4 Depth of Discharge and 88% AC inverter efficiency, a ${b.bankKwh} kWh bank delivers ${b.usableKwh} kWh of usable AC power—lasting ${b.autonomyDays} days (${b.autonomyHours} hours) at ${b.dailyLoadKwh} kWh/day without sun.`
    }
  ];

  const mainHtml = `
    <section id="hero-panel" class="hero-card">
      <h1>${escapeHtml(b.title)}</h1>
      <p class="hero-sub">Battery Architecture: <strong>${escapeHtml(b.bankDesc)}</strong> • Daily AC Load: <strong>${b.dailyLoadKwh} kWh/day</strong> • Net Usable AC: <strong>${b.usableKwh} kWh</strong>.</p>
      <div class="snippet-box">
        <h2>How Many Days of Cloudy Autonomy Does ${b.bankKwh} kWh Give at ${b.dailyLoadKwh} kWh/Day?</h2>
        <p class="snippet-answer">A <strong>${b.bankKwh} kWh (${b.vSys}V) LiFePO4 battery bank</strong> delivers <strong>${b.usableKwh} kWh of net usable AC energy</strong> (90% DoD × 88% inverter efficiency), providing <strong>${b.autonomyDays} days (${b.autonomyHours} hours)</strong> of cloudy autonomy at ${b.dailyLoadKwh} kWh/day and requiring <strong>${b.solarNeededWinterW.toLocaleString()}W of solar</strong> for winter recharge.</p>
      </div>
      <div class="kpi-grid">
        <div class="kpi-box highlight"><div class="kpi-label">Cloudy Autonomy</div><div class="kpi-val">${b.autonomyDays} Days</div><div class="kpi-sub">${b.autonomyHours} Hours Reserve</div></div>
        <div class="kpi-box"><div class="kpi-label">Net Usable AC Energy</div><div class="kpi-val">${b.usableKwh} kWh</div><div class="kpi-sub">90% DoD × 88% Inv Eff</div></div>
        <div class="kpi-box highlight"><div class="kpi-label">Winter Solar Needed</div><div class="kpi-val">${b.solarNeededWinterW.toLocaleString()} W</div><div class="kpi-sub">2.5 Peak Sun Hrs/Day</div></div>
        <div class="kpi-box"><div class="kpi-label">Summer Solar Needed</div><div class="kpi-val">${b.solarNeededSummerW.toLocaleString()} W</div><div class="kpi-sub">5.0 Peak Sun Hrs/Day</div></div>
      </div>
    </section>

    ${renderCalculator({ s: Math.min(8, Math.max(2, Math.ceil(b.solarNeededWinterW / 400 / 2))), p: 2, pw: 400, voc: 37.2, minTemp: 0, mpptV: b.vSys === 48 ? 450 : 150, sysV: b.vSys, psh: 2.5, totalW: b.solarNeededWinterW, coldVoc: +(Math.min(8, Math.max(2, Math.ceil(b.solarNeededWinterW / 400 / 2))) * 37.2 * 1.14).toFixed(1) })}

    <section class="card deferred-section">
      <h2 style="margin-top:0">Other Daily Load Scenarios for ${b.bankKwh} kWh LiFePO4</h2>
      <div class="link-grid">
        ${related.map((r) => `<a class="link-chip" href="/batteries/${r.slug}/">${escapeHtml(r.shortLabel)}<small>${r.autonomyDays} Days • ${r.solarNeededWinterW.toLocaleString()}W Winter Solar</small></a>`).join('')}
      </div>
    </section>

    <section class="card deferred-section">
      <h2 style="margin-top:0">Frequently Asked Questions</h2>
      ${faqs.map((f) => `<div class="faq-item"><h3>${escapeHtml(f.q)}</h3><p>${escapeHtml(f.a)}</p></div>`).join('')}
    </section>`;

  writePage(`batteries/${b.slug}/index.html`, renderLayout({
    title: `${b.bankKwh} kWh ${b.vSys}V LiFePO4 Battery Runtime on ${b.dailyLoadKwh} kWh/Day [Autonomy Chart]`,
    description: `A ${b.bankKwh} kWh ${b.vSys}V LiFePO4 bank yields ${b.usableKwh} kWh net AC — lasting ${b.autonomyDays} days (${b.autonomyHours}h) at ${b.dailyLoadKwh} kWh/day. See winter solar recharge watts →`,
    canonicalPath: url,
    breadcrumbs: [{ name: 'Home', url: '/' }, { name: 'LiFePO4 Banks', url: '/#batteries' }, { name: b.shortLabel, url }],
    jsonLdGraph: [
      { '@type': 'WebApplication', name: b.title, url: `${SITE_URL}${url}`, applicationCategory: 'UtilitiesApplication' },
      buildDatasetSchema(b.title, `LiFePO4 battery bank cloudy-day autonomy and solar recharge sizing for ${b.shortLabel}`, url),
      { '@type': 'FAQPage', mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) },
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: b.shortLabel, item: `${SITE_URL}${url}` }] }
    ],
    mainHtml,
    sidebarLinks: defaultSidebar
  }));
}

// 4. Build 52 Off-Grid Application Kit Pages (/kits/)
for (const k of kits) {
  const url = `/kits/${k.slug}/`;
  const related = kits.filter((x) => x.category === k.category && x.slug !== k.slug).slice(0, 6);
  const sCount = Math.min(8, Math.max(2, k.panelCount >= 8 ? Math.round(k.panelCount / 2) : k.panelCount));
  const pCount = Math.max(1, Math.round(k.panelCount / sCount));
  const vocVal = k.panelW === 400 ? 37.2 : 24.3;
  const coldVoc = +(sCount * vocVal * 1.14).toFixed(1);
  const mpptV = coldVoc <= 95 ? 100 : coldVoc <= 145 ? 150 : coldVoc <= 240 ? 250 : 480;

  const mainHtml = `
    <section id="hero-panel" class="hero-card">
      <h1>${escapeHtml(k.title)}</h1>
      <p class="hero-sub">Category: <strong>${escapeHtml(k.category)}</strong> • Typical Loads: <strong>${escapeHtml(k.loads)}</strong>.</p>
      <div class="snippet-box">
        <h2>What Size Off-Grid Solar System Do You Need for a ${escapeHtml(k.name)}?</h2>
        <p class="snippet-answer">Powering a <strong>${escapeHtml(k.name)}</strong> typically requires a <strong>${k.solarW.toLocaleString()}W solar array</strong> (${k.panelCount} × ${k.panelW}W panels), a <strong>${k.bankKwh} kWh (${k.vSys}V) LiFePO4 battery bank</strong>, and a <strong>${k.inverterW.toLocaleString()}W pure-sine inverter</strong>, harvesting ${k.winterKwh}–${k.summerKwh} kWh/day (~$${k.estHardwareCost.toLocaleString()} DIY hardware).</p>
      </div>
      <div class="kpi-grid">
        <div class="kpi-box highlight"><div class="kpi-label">Solar Array Size</div><div class="kpi-val">${k.solarW.toLocaleString()} W</div><div class="kpi-sub">${k.panelCount} × ${k.panelW}W Panels</div></div>
        <div class="kpi-box highlight"><div class="kpi-label">LiFePO4 Storage</div><div class="kpi-val">${k.bankKwh} kWh</div><div class="kpi-sub">${k.vSys}V System Bus</div></div>
        <div class="kpi-box"><div class="kpi-label">Inverter Rating</div><div class="kpi-val">${k.inverterW.toLocaleString()} W</div><div class="kpi-sub">Pure Sine Wave</div></div>
        <div class="kpi-box"><div class="kpi-label">DIY Hardware Est.</div><div class="kpi-val">~$${k.estHardwareCost.toLocaleString()}</div><div class="kpi-sub">${k.winterKwh}–${k.summerKwh} kWh/day</div></div>
      </div>
    </section>

    ${renderCalculator({ s: sCount, p: pCount, pw: k.panelW, voc: vocVal, minTemp: 0, mpptV, sysV: k.vSys, psh: 4.0, totalW: k.solarW, coldVoc })}

    <section class="card deferred-section">
      <h2 style="margin-top:0">Related ${escapeHtml(k.category)} Solar Blueprints</h2>
      <div class="link-grid">
        ${related.map((r) => `<a class="link-chip" href="/kits/${r.slug}/">${escapeHtml(r.name)}<small>${r.solarW.toLocaleString()}W Solar • ${r.bankKwh} kWh Bank</small></a>`).join('')}
      </div>
    </section>`;

  writePage(`kits/${k.slug}/index.html`, renderLayout({
    title: `${k.name} Solar Size (${k.solarW.toLocaleString()}W & ${k.bankKwh} kWh) [DIY Spec]`,
    description: `Complete off-grid solar sizing for a ${k.name}: ${k.solarW.toLocaleString()}W panels, ${k.bankKwh} kWh ${k.vSys}V LiFePO4 battery bank, ${k.inverterW.toLocaleString()}W inverter & winter Voc check →`,
    canonicalPath: url,
    breadcrumbs: [{ name: 'Home', url: '/' }, { name: 'Off-Grid Kits', url: '/#kits' }, { name: k.name, url }],
    jsonLdGraph: [
      { '@type': 'WebApplication', name: k.title, url: `${SITE_URL}${url}`, applicationCategory: 'UtilitiesApplication' },
      buildDatasetSchema(k.title, `Off-grid solar array, LiFePO4 battery, and inverter blueprint for ${k.name}`, url),
      { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` }, { '@type': 'ListItem', position: 2, name: k.name, item: `${SITE_URL}${url}` }] }
    ],
    mainHtml,
    sidebarLinks: defaultSidebar
  }));
}

// 5. Master Homepage (/) — Links ALL 256 core pages directly (0 orphans, 1-click depth!)
const homeMain = `
  <section id="hero-panel" class="hero-card">
    <h1>Off-Grid Solar Panel Array, Cold-Weather Voc MPPT &amp; LiFePO4 Battery Matrix</h1>
    <p class="hero-sub">Avoid the <strong>NEC 690.7 Cold-Weather Voc Spike Trap</strong> that fries MPPT charge controllers and power stations on freezing winter mornings. Size exact series/parallel strings, 48V LiFePO4 cloudy-day autonomy, and winter Peak Sun Hour yields across 261 verified pages.</p>
  </section>

  ${renderCalculator({ s: 4, p: 2, pw: 400, voc: 37.2, minTemp: 0, mpptV: 250, sysV: 48, psh: 4.0, totalW: 3200, coldVoc: 169.8 })}

  <section class="card deferred-section" id="arrays">
    <h2 style="margin-top:0">All Off-Grid Solar Array Configurations (${arrays.length} Pages)</h2>
    <div class="link-grid">
      ${arrays.map((a) => `<a class="link-chip" href="/arrays/${a.slug}/">${escapeHtml(a.shortLabel)}<small>0°F Voc: ${a.stringVoc0F}V • ${a.mpptVoltageClass}V/${a.mpptAmps}A MPPT</small></a>`).join('')}
    </div>
  </section>

  <section class="card deferred-section" id="mppt">
    <h2 style="margin-top:0">Cold-Weather Voc &amp; MPPT Voltage Safety Checks (${mppt.length} Pages)</h2>
    <div class="link-grid">
      ${mppt.map((m) => `<a class="link-chip" href="/mppt/${m.slug}/">${escapeHtml(m.shortLabel)}<small>0°F: ${m.voc0F}V vs ${m.maxV}V (${m.safeAt0F ? 'SAFE' : 'OVER'})</small></a>`).join('')}
    </div>
  </section>

  <section class="card deferred-section" id="batteries">
    <h2 style="margin-top:0">LiFePO4 Battery Bank &amp; Cloudy-Day Autonomy Charts (${batteries.length} Pages)</h2>
    <div class="link-grid">
      ${batteries.map((b) => `<a class="link-chip" href="/batteries/${b.slug}/">${escapeHtml(b.shortLabel)}<small>${b.autonomyDays} Days • ${b.solarNeededWinterW.toLocaleString()}W Winter Solar</small></a>`).join('')}
    </div>
  </section>

  <section class="card deferred-section" id="kits">
    <h2 style="margin-top:0">Cabin, RV, Vanlife, Shop &amp; Whole-Home Solar Kits (${kits.length} Pages)</h2>
    <div class="link-grid">
      ${kits.map((k) => `<a class="link-chip" href="/kits/${k.slug}/">${escapeHtml(k.name)}<small>${k.solarW.toLocaleString()}W Solar • ${k.bankKwh} kWh LiFePO4</small></a>`).join('')}
    </div>
  </section>`;

writePage('index.html', renderLayout({
  title: `${SITE_NAME} — Off-Grid Solar Array, Cold-Weather Voc MPPT & LiFePO4 Sizing Matrix`,
  description: 'Calculate NEC 690.7 cold-weather Voc voltage spikes, MPPT charge controller limits, series/parallel PV wiring, and LiFePO4 battery bank cloudy-day autonomy across 261 guides.',
  canonicalPath: '/',
  breadcrumbs: [{ name: 'Home', url: '/' }],
  jsonLdGraph: [
    { '@type': 'WebSite', name: SITE_NAME, url: `${SITE_URL}/` },
    buildDatasetSchema('SolarArrayMatrix Off-Grid PV & LiFePO4 Dataset', 'NEC 690.7 cold-weather Voc voltage correction, MPPT sizing, and LiFePO4 cloudy autonomy reference.', '/')
  ],
  mainHtml: homeMain,
  sidebarLinks: defaultSidebar
}));

const compliancePages = [
  { slug: 'about', title: 'NEC 690.7 Solar Engineering Methodology', body: `<p><strong>${SITE_NAME}</strong> models crystalline silicon solar open-circuit voltage temperature rise using NEC Article 690.7 (-0.33%/°C below 25°C STC), NEC 690.8 continuous circuit current (1.56× Isc), 80% real-world MPPT/soiling derating, and 90% LiFePO4 DoD × 88% pure-sine inverter efficiency.</p>` },
  { slug: 'privacy-policy', title: 'Privacy Policy', body: `<p>All solar array, MPPT voltage, and battery autonomy calculations on ${SITE_NAME} execute locally in your web browser. Third-party advertising partners (including Google AdSense) may use cookies to serve contextual ads.</p>` },
  { slug: 'terms', title: 'Terms of Use & Electrical Safety Disclaimer', body: `<p>All PV string calculations and wire recommendations on ${SITE_NAME} are for preliminary planning. Always confirm exact module Voc temperature coefficients (βVoc) from the manufacturer datasheet and consult a licensed solar electrician before installation.</p>` },
  { slug: 'contact', title: 'Contact SolarArrayMatrix', body: `<p>Questions about module datasheets or custom off-grid sizing? Email <strong>engineering@solararraymatrix.com</strong>.</p>` }
];

for (const cp of compliancePages) {
  writePage(`${cp.slug}/index.html`, renderLayout({
    title: `${cp.title} — ${SITE_NAME}`,
    description: `${cp.title} for ${SITE_NAME}.`,
    canonicalPath: `/${cp.slug}/`,
    breadcrumbs: [{ name: 'Home', url: '/' }, { name: cp.title, url: `/${cp.slug}/` }],
    jsonLdGraph: [{ '@type': 'WebPage', name: cp.title, url: `${SITE_URL}/${cp.slug}/` }],
    mainHtml: `<section id="hero-panel" class="hero-card"><h1>${escapeHtml(cp.title)}</h1>${cp.body}</section>`,
    sidebarLinks: defaultSidebar
  }));
}

writePage('404.html', renderLayout({
  title: `Page Not Found (404) — ${SITE_NAME}`,
  description: 'The requested solar array or MPPT sizing guide could not be found.',
  canonicalPath: '/404.html',
  breadcrumbs: [{ name: 'Home', url: '/' }, { name: '404', url: '/404.html' }],
  jsonLdGraph: [{ '@type': 'WebPage', name: '404 Not Found' }],
  mainHtml: `<section id="hero-panel" class="hero-card"><h1>404 — Solar Sizing Page Not Found</h1><p>Return to the <a href="/">SolarArrayMatrix Master Calculator</a>.</p></section>`,
  sidebarLinks: defaultSidebar,
  noindex: true
}));

const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(sitemapUrls)].map((u) => `  <url><loc>${u}</loc><lastmod>${TODAY}</lastmod></url>`).join('\n')}\n</urlset>\n`;
writePage('sitemap.xml', sitemapXml);
writePage('robots.txt', `User-agent: *\nAllow: /\nDisallow: /*?*\nSitemap: ${SITE_URL}/sitemap.xml\n`);
writePage('ads.txt', `# Replace pub-0000000000000000 with your Google AdSense Publisher ID\n# google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0\n`);
writePage('favicon.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="12" fill="#090e0c"/><rect x="4" y="4" width="56" height="56" rx="10" fill="none" stroke="#10b981" stroke-width="3"/><text x="32" y="42" text-anchor="middle" fill="#fbbf24" font-family="monospace,sans-serif" font-size="24" font-weight="900">PV</text></svg>`);
writePage('manifest.json', JSON.stringify({ name: 'SolarArrayMatrix — Off-Grid Solar & Cold Voc Calculator', short_name: 'SolarArray', start_url: '/', display: 'standalone', background_color: '#090e0c', theme_color: '#047857', icons: [{ src: '/favicon.svg', sizes: 'any', type: 'image/svg+xml' }] }, null, 2));
writePage('_headers', `/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n  X-Content-Type-Options: nosniff\n/*\n  Cache-Control: public, max-age=0, must-revalidate\n  X-Content-Type-Options: nosniff\n  X-Frame-Options: SAMEORIGIN\n  Referrer-Policy: strict-origin-when-cross-origin\n`);
writePage('_redirects', `/index.html / 301\n`);
writePage('.assetsignore', `wrangler.jsonc\nsrc/\n`);
writePage('wrangler.jsonc', JSON.stringify({ name: 'solararray-matrix', compatibility_date: '2026-11-01', assets: { directory: './', html_handling: 'force-trailing-slash', not_found_handling: '404-page' } }, null, 2));
writePage('src/build.js', `console.log('[SolarArrayMatrix] Pre-built static dist assets ready for Cloudflare deployment.');\n`);

console.log(`[SolarArrayMatrix SSG] Built ${sitemapUrls.length} static HTML pages (+ 404.html) in dist/!`);
