'use strict';
(() => {
  const T = window.__TAURI__;
  const { invoke, convertFileSrc } = T.core;
  const appWindow = T.window.getCurrentWindow();

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;

  /** Latest snapshot from Rust. */
  let S = null;
  let lang = 'en';
  let page = 'wallpaper';

  // ───────────────────────── i18n ─────────────────────────
  const t = (key, vars) => {
    let s = I18N[lang]?.[key] ?? I18N.en[key] ?? key;
    if (vars) for (const k in vars) s = s.replaceAll(`{${k}}`, vars[k]);
    return s;
  };

  function resolveLang(cfg) {
    if (cfg.language === 'en' || cfg.language === 'vi') return cfg.language;
    return (navigator.language || 'en').toLowerCase().startsWith('vi') ? 'vi' : 'en';
  }

  function translateStatic() {
    root.lang = lang;
    for (const el of $$('[data-i18n]')) el.textContent = t(el.dataset.i18n);
    for (const el of $$('[data-i18n-tip]')) el.dataset.tip = t(el.dataset.i18nTip);
    for (const el of $$('[data-i18n-label]')) el.setAttribute('aria-label', t(el.dataset.i18nLabel));
    for (const el of $$('[data-nav-tip]')) el.dataset.tip = t(el.dataset.navTip);
    $('#dlg-cancel').textContent = t('dlg.cancel');
    syncMaxLabel();
  }

  // ───────────────────────── Colour helpers ─────────────────────────
  const hex2rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const rgb2hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
  const lum = (c) => {
    const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
    return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
  };
  const contrast = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const mix = (a, b, p) => a.map((v, i) => Math.round(v + (b[i] - v) * p));
  const WHITE = [255, 255, 255], BLACK = [0, 0, 0];

  const PALETTE = [
    '#FFB900', '#FF8C00', '#F7630C', '#CA5010', '#DA3B01', '#EF6950', '#D13438', '#FF4343',
    '#E74856', '#E81123', '#EA005E', '#C30052', '#E3008C', '#BF0077', '#C239B3', '#9A0089',
    '#0078D4', '#0063B1', '#8E8CD8', '#6B69D6', '#8764B8', '#744DA9', '#B146C2', '#881798',
    '#0099BC', '#2D7D9A', '#00B7C3', '#038387', '#00B294', '#018574', '#00CC6A', '#10893E',
    '#7A7574', '#5D5A58', '#68768A', '#515C6B', '#567C73', '#486860', '#498205', '#107C10',
    '#767676', '#4C4A48', '#69797E', '#4A5459', '#647C64', '#525E54', '#847545', '#7E735F',
  ];

  // ───────────────────────── Appearance ─────────────────────────
  const effectiveTheme = () => (S.config.app_theme === 'system' ? S.theme : S.config.app_theme);

  function resolveAccent() {
    const c = S.config;
    let hex = null;
    if (c.accent_mode === 'auto') hex = S.wallpaper_accent || S.system_accent;
    else if (c.accent_mode === 'system') hex = S.system_accent;
    else hex = c.accent_color;
    return /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#0078D4';
  }

  function applyAccent(theme) {
    const base = hex2rgb(resolveAccent());
    const dark = theme === 'dark';
    const toward = dark ? WHITE : BLACK;
    const surface = dark ? [32, 32, 32] : [243, 243, 243];
    // Text-safe variant (links, indicators): push toward white/black until it reads on the surface.
    let txt = base;
    for (let i = 0; i < 16 && contrast(txt, surface) < 4.5; i++) txt = mix(txt, toward, 0.08);
    const on = contrast(base, WHITE) >= 3.6 ? WHITE : BLACK;
    const st = root.style;
    st.setProperty('--accent', rgb2hex(base));
    st.setProperty('--accent-h', rgb2hex(mix(base, toward, 0.12)));
    st.setProperty('--accent-p', rgb2hex(mix(base, toward, 0.24)));
    st.setProperty('--accent-t', rgb2hex(txt));
    st.setProperty('--on-accent', rgb2hex(on));
    st.setProperty('--accent-soft', `rgba(${base.join(',')}, .18)`);
  }

  function applyAppearance() {
    const theme = effectiveTheme();
    root.dataset.theme = theme;
    root.dataset.fs = S.config.font_size;
    root.dataset.effect = S.backdrop.effective;
    applyAccent(theme);
  }

  // ───────────────────────── Toast ─────────────────────────
  const toastEl = $('#toast');
  const toastIcon = $('.t-ic use', toastEl);
  let toastTimer = 0;
  const TOAST_MS = { success: 2200, info: 2800, error: 5000 };

  function toast(msg, kind = 'success') {
    clearTimeout(toastTimer);
    toastEl.dataset.kind = kind;
    $('.t-msg', toastEl).textContent = msg;
    toastIcon.setAttribute('href', kind === 'success' ? '#i-check' : kind === 'error' ? '#i-error' : '#i-info');
    toastEl.classList.add('show');
    armToast(TOAST_MS[kind] ?? 2800);
  }
  const armToast = (ms) => { toastTimer = setTimeout(hideToast, ms); };
  const hideToast = () => { clearTimeout(toastTimer); toastEl.classList.remove('show'); };
  toastEl.addEventListener('mouseenter', () => clearTimeout(toastTimer));
  toastEl.addEventListener('mouseleave', () => { if (toastEl.classList.contains('show')) armToast(1500); });
  toastEl.addEventListener('click', hideToast);

  const errText = (e) => {
    const code = String(e?.message ?? e ?? '');
    return I18N.en[code] ? t(code) : t('E_GENERIC');
  };

  // ───────────────────────── Tooltip ─────────────────────────
  const tip = $('#tip');
  let tipTimer = 0, tipTarget = null;
  const collapsedNav = () => matchMedia('(max-width: 899px)').matches;

  function tipText(el) {
    if (!el.dataset.tip) return '';
    if (el.hasAttribute('data-nav-tip') && !collapsedNav()) return '';
    return el.dataset.tip;
  }

  function showTip(el) {
    const text = tipText(el);
    if (!text) return;
    tip.textContent = text;
    tip.style.left = '0px'; tip.style.top = '0px';
    const r = el.getBoundingClientRect();
    const w = tip.offsetWidth, h = tip.offsetHeight;
    const vw = document.documentElement.clientWidth, vh = document.documentElement.clientHeight;
    const gap = 8, pad = 8;
    let x, y;
    if (el.hasAttribute('data-nav-tip')) {            // side tooltip for the rail
      x = r.right + gap;
      y = r.top + (r.height - h) / 2;
    } else {
      x = r.left + (r.width - w) / 2;
      y = r.bottom + gap;
      if (y + h > vh - pad) y = r.top - gap - h;      // flip above when there is no room below
    }
    x = Math.max(pad, Math.min(x, vw - w - pad));
    y = Math.max(pad, Math.min(y, vh - h - pad));
    tip.style.left = `${Math.round(x)}px`;
    tip.style.top = `${Math.round(y)}px`;
    tip.classList.add('show');
  }
  function hideTip() { clearTimeout(tipTimer); tipTarget = null; tip.classList.remove('show'); }

  document.addEventListener('mouseover', (e) => {
    const el = e.target.closest?.('[data-tip]');
    if (el === tipTarget) return;
    hideTip();
    if (!el || !tipText(el)) return;
    tipTarget = el;
    tipTimer = setTimeout(() => showTip(el), 450);
  });
  document.addEventListener('mouseleave', hideTip);
  document.addEventListener('mousedown', hideTip, true);
  document.addEventListener('scroll', hideTip, true);
  window.addEventListener('blur', hideTip);
  window.addEventListener('resize', hideTip);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') hideTip(); });

  // ───────────────────────── Dialog ─────────────────────────
  const dlg = $('#dlg'), dlgInput = $('#dlg-input'), dlgOk = $('#dlg-ok');

  function ask({ title, text, input, value = '', ok, danger = false }) {
    return new Promise((resolve) => {
      $('#dlg-title').textContent = title;
      const p = $('#dlg-text');
      p.textContent = text || '';
      p.hidden = !text;
      dlgInput.hidden = !input;
      dlgInput.value = value;
      dlgInput.placeholder = input || '';
      dlgOk.textContent = ok;
      dlgOk.classList.toggle('danger', danger);
      dlgOk.classList.toggle('accent', !danger);
      dlgOk.disabled = !!input && !value.trim();
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        dlg.close();
        resolve(v);
      };
      dlgInput.oninput = () => { dlgOk.disabled = !dlgInput.value.trim(); };
      $('#dlg-form').onsubmit = (e) => {
        e.preventDefault();
        if (dlgOk.disabled) return;
        finish(input ? dlgInput.value.trim() : true);
      };
      $('#dlg-cancel').onclick = () => finish(null);
      dlg.oncancel = (e) => { e.preventDefault(); finish(null); };
      dlg.showModal();
      if (input) { dlgInput.focus(); dlgInput.select(); } else dlgOk.focus();
    });
  }

  // ───────────────────────── Backend calls ─────────────────────────
  async function call(cmd, args) {
    try {
      const r = await invoke(cmd, args);
      if (r && r.config) apply(r);
      return r ?? true;
    } catch (e) {
      toast(errText(e), 'error');
      return null;
    }
  }
  const refresh = () => call('get_state');

  async function patch(p) {
    Object.assign(S.config, p);
    if (p.language) { lang = resolveLang(S.config); translateStatic(); sigs.clear(); }
    applyAppearance();
    renderAll();
    if (!(await call('update_settings', { patch: p }))) await refresh();
  }

  // ───────────────────────── Rendering ─────────────────────────
  const sigs = new Map();
  /** Run `fn` only when `sig` changed since the last time for this key. */
  const changed = (key, sig) => {
    if (sigs.get(key) === sig) return false;
    sigs.set(key, sig);
    return true;
  };

  const activeSet = () => S.config.sets.find((s) => s.id === S.config.active_set) ?? S.config.sets[0];

  function apply(snap) {
    const prevLang = lang;
    S = snap;
    lang = resolveLang(S.config);
    if (lang !== prevLang) { translateStatic(); sigs.clear(); }
    applyAppearance();
    renderAll();
  }

  function renderAll() {
    renderNav();
    if (page === 'wallpaper') renderWallpaper();
    if (page === 'sets') renderSets();
    if (page === 'settings') renderSettings();
    renderStatus();
  }

  function showPage(name) {
    page = name;
    for (const el of $$('.page')) el.hidden = el.id !== `page-${name}`;
    $('#content').scrollTop = 0;
    hideTip();
    sigs.delete('wp'); sigs.delete('sets'); sigs.delete('settings');
    renderAll();
  }

  function renderNav() {
    for (const b of $$('.nav-item')) {
      if (b.dataset.page === page) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }
  }

  // Wallpaper page
  const thumbUrl = (slot) => convertFileSrc(slot.thumb);

  function renderWallpaper() {
    const set = activeSet();
    const cfg = S.config;
    const sel = $('#set-select');
    const optSig = cfg.sets.map((s) => s.id + s.name).join('|');
    if (changed('setopts', optSig + lang)) {
      sel.replaceChildren(...cfg.sets.map((s) => new Option(setLabel(s), s.id)));
    }
    sel.value = cfg.active_set;

    for (const slotEl of $$('.slot')) {
      const kind = slotEl.dataset.slot;
      const slot = set?.[kind] ?? null;
      const img = $('img', slotEl);
      const sig = slot ? slot.thumb : '';
      if (changed(`slot-${kind}`, sig)) {
        if (slot) img.src = thumbUrl(slot); else img.removeAttribute('src');
      }
      img.hidden = !slot;
      $('.empty', slotEl).hidden = !!slot;
      $('[data-role="meta"]', slotEl).textContent = slot ? `${slot.width} × ${slot.height}` : t('wp.none');
      $('.accent-pill', slotEl).hidden = S.theme !== kind;
      $('[data-act="remove"]', slotEl).disabled = !slot;
      $('[data-act="choose"] span', slotEl).textContent = slot ? t('wp.replace') : t('wp.choose');
    }
    $('#btn-apply').disabled = !set?.[S.theme];
    syncControls();
  }

  const setLabel = (s) => s.name || '—';

  // Sets page
  function renderSets() {
    const cfg = S.config;
    const sig = JSON.stringify([cfg.active_set, cfg.sets.map((s) => [s.id, s.name, s.light?.thumb, s.dark?.thumb]), lang]);
    if (!changed('sets', sig)) return;
    const grid = $('#set-grid');
    grid.replaceChildren(...cfg.sets.map(setCard));
  }

  function el(tag, cls, children = []) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const c of [].concat(children)) if (c != null) n.append(c);
    return n;
  }
  function icon(id, cls = '') {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('class', `ic ${cls}`.trim());
    const use = document.createElementNS(ns, 'use');
    use.setAttribute('href', `#i-${id}`);
    svg.append(use);
    return svg;
  }
  function iconButton(id, label, onClick, extra = '') {
    const b = el('button', `btn icon ${extra}`.trim(), icon(id));
    b.dataset.tip = label;
    b.setAttribute('aria-label', label);
    b.onclick = onClick;
    return b;
  }

  function half(kind, slot) {
    const h = el('div', `half ${kind}${slot ? ' has-img' : ''}`, icon(kind === 'light' ? 'sun' : 'moon'));
    if (slot) {
      const img = document.createElement('img');
      img.alt = ''; img.draggable = false; img.decoding = 'async';
      img.src = thumbUrl(slot);
      h.prepend(img);
    }
    return h;
  }

  function setCard(set) {
    const active = set.id === S.config.active_set;
    const count = (set.light ? 1 : 0) + (set.dark ? 1 : 0);

    const prev = el('button', 'set-prev', [half('dark', set.dark), half('light', set.light)]);
    prev.dataset.tip = t('sets.edit');
    prev.setAttribute('aria-label', `${t('sets.edit')}: ${set.name}`);
    prev.onclick = async () => {
      if (!active && !(await call('activate_set', { id: set.id }))) return;
      showPage('wallpaper');
    };

    const name = el('div', 'set-name', [el('b', 'ellipsis'), el('span')]);
    name.firstChild.textContent = set.name;
    name.lastChild.textContent = t('sets.count', { n: count });
    const body = el('div', 'set-body', [name]);

    const applyBtn = el('button', `btn sm${active ? '' : ' accent'}`);
    applyBtn.textContent = active ? t('sets.active') : t('sets.apply');
    applyBtn.disabled = active;
    applyBtn.onclick = async () => { if (await call('activate_set', { id: set.id })) toast(t('ok.setApplied')); };

    const actions = el('div', 'set-actions', [
      applyBtn, el('span', 'grow'),
      iconButton('edit', t('sets.rename'), () => renameSet(set)),
      iconButton('copy', t('sets.dup'), () => duplicateSet(set)),
      iconButton('trash', t('sets.del'), () => deleteSet(set)),
    ]);
    return el('article', `set-card card${active ? ' active' : ''}`, [prev, body, actions]);
  }

  async function newSet() {
    const name = await ask({ title: t('dlg.newTitle'), input: t('dlg.name'), ok: t('dlg.create') });
    if (name && (await call('create_set', { name }))) { toast(t('ok.created')); showPage('wallpaper'); }
  }
  async function renameSet(set) {
    const name = await ask({ title: t('dlg.renameTitle'), input: t('dlg.name'), value: set.name, ok: t('dlg.save') });
    if (name && name !== set.name && (await call('rename_set', { id: set.id, name }))) toast(t('ok.renamed'));
  }
  async function duplicateSet(set) {
    if (await call('duplicate_set', { id: set.id, name: t('sets.copyOf', { name: set.name }).slice(0, 40) })) toast(t('ok.duplicated'));
  }
  async function deleteSet(set) {
    const yes = await ask({ title: t('dlg.delTitle'), text: t('dlg.delText', { name: set.name }), ok: t('sets.del'), danger: true });
    if (yes && (await call('delete_set', { id: set.id }))) toast(t('ok.deleted'));
  }

  // Settings page
  const EFFECTS = ['mica', 'mica_alt', 'acrylic', 'smoke'];

  function buildEffects() {
    const wrap = $('#effects');
    wrap.replaceChildren(...EFFECTS.map((id) => {
      const card = el('button', 'fx', [
        el('div', 'mini', el('div', 'w')),
        el('div', 'fx-name', [el('span')]),
        el('div', 'fx-desc'),
        el('div', 'fx-note'),
        el('span', 'badge', icon('check')),
      ]);
      card.dataset.v = id;
      card.setAttribute('role', 'radio');
      $('.mini', card).dataset.fx = id;
      if (id === 'mica') {
        const pill = el('span', 'pill soft-pill');
        pill.dataset.role = 'default';
        $('.fx-name', card).append(pill);
      }
      card.onclick = () => { if (S.config.backdrop !== id) patch({ backdrop: id }); };
      return card;
    }));
  }

  function buildPalette() {
    $('#palette').replaceChildren(...PALETTE.map((hex) => {
      const b = el('button', 'sw');
      b.style.background = hex;
      b.dataset.v = hex;
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-label', hex);
      b.onclick = () => patch({ accent_mode: 'custom', accent_color: hex });
      return b;
    }));
  }

  function renderSettings() {
    const cfg = S.config;
    $('#ver').textContent = `v${S.version}`;

    // Accent description + palette
    const accentDesc = { auto: 'st.accentAuto', system: 'st.accentSystem', custom: 'st.accentCustom' };
    $('#accent-desc').textContent = t(accentDesc[cfg.accent_mode]);
    $('#palette').hidden = cfg.accent_mode !== 'custom';
    for (const sw of $$('.sw')) sw.setAttribute('aria-checked', String(sw.dataset.v.toLowerCase() === cfg.accent_color.toLowerCase()));

    // Background effect cards
    for (const card of $$('.fx')) {
      const id = card.dataset.v;
      const supported = S.backdrop.support[id];
      card.setAttribute('aria-checked', String(cfg.backdrop === id));
      card.setAttribute('aria-disabled', String(!supported));
      $('.fx-name span', card).textContent = t(`fx.${id}`);
      $('.fx-desc', card).textContent = t(`fx.${id}.d`);
      $('.fx-note', card).textContent = supported ? '' : t('fx.needs11');
      $('.fx-note', card).hidden = supported;
      const def = $('[data-role="default"]', card);
      if (def) def.textContent = t('fx.default');
    }
    syncControls();
  }

  /** Keep every generic control in sync with the config. */
  function syncControls() {
    const cfg = S.config;
    for (const seg of $$('[data-seg]')) {
      const val = cfg[seg.dataset.seg];
      for (const b of $$('button', seg)) b.setAttribute('aria-checked', String(b.dataset.v === val));
    }
    for (const input of $$('input[data-key]')) input.checked = !!cfg[input.dataset.key];
    for (const sel of $$('select[data-key]')) sel.value = cfg[sel.dataset.key];
    $('input[data-key="remember_size"]').disabled = cfg.start_maximized;
    $('#accent-dot').style.setProperty('background', resolveAccent());
  }

  function buildFit() {
    const fits = ['fill', 'fit', 'stretch', 'tile', 'center', 'span'];
    const sel = $('#fit-select');
    sel.replaceChildren(...fits.map((f) => new Option(t(`fit.${f}`), f)));
    sel.value = S.config.fit;
  }

  // Status bar
  const rtf = () => new Intl.RelativeTimeFormat(lang, { numeric: 'auto', style: 'short' });
  function ago(ms) {
    const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
    if (s < 45) return t('sb.now');
    if (s < 3600) return rtf().format(-Math.round(s / 60), 'minute');
    if (s < 86400) return rtf().format(-Math.round(s / 3600), 'hour');
    return rtf().format(-Math.round(s / 86400), 'day');
  }
  function renderStatus() {
    const dark = S.theme === 'dark';
    $('#sb-mode use').setAttribute('href', dark ? '#i-moon' : '#i-sun');
    $('#sb-mode span').textContent = t(dark ? 'sb.dark' : 'sb.light');
    $('#sb-set').textContent = t('sb.set', { name: activeSet()?.name ?? '—' });
    $('#sb-time').textContent = S.last_applied_ms ? t('sb.applied', { time: ago(S.last_applied_ms) }) : t('sb.never');
  }
  setInterval(() => { if (S && !document.hidden) renderStatus(); }, 30000);

  // ───────────────────────── Window chrome ─────────────────────────
  let maximized = false;
  function syncMaxLabel() {
    const label = t(maximized ? 'win.restore' : 'win.max');
    const b = $('#wc-max');
    b.dataset.tip = label;
    b.setAttribute('aria-label', label);
  }
  async function syncMax() {
    try { maximized = await appWindow.isMaximized(); } catch { return; }
    root.toggleAttribute('data-max', maximized);
    syncMaxLabel();
  }
  $('#wc-min').onclick = () => appWindow.minimize();
  $('#wc-max').onclick = () => appWindow.toggleMaximize();
  $('#wc-close').onclick = () => appWindow.close();
  let resizeRaf = 0;
  appWindow.onResized(() => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(syncMax); });

  // Keep the page feeling like an app, not a web page.
  addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '-', '=', '0'].includes(e.key)) e.preventDefault();
    if (e.key === 'F5' || (e.ctrlKey && e.key.toLowerCase() === 'r')) e.preventDefault();
  });

  // ───────────────────────── Wiring ─────────────────────────
  for (const b of $$('.nav-item')) b.onclick = () => showPage(b.dataset.page);
  $('#btn-new-set').onclick = newSet;
  $('#btn-apply').onclick = async () => { if (await call('apply_now')) toast(t('ok.applied')); };
  $('#set-select').onchange = (e) => call('activate_set', { id: e.target.value });

  for (const seg of $$('[data-seg]')) {
    seg.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]');
      if (b && S.config[seg.dataset.seg] !== b.dataset.v) patch({ [seg.dataset.seg]: b.dataset.v });
    });
  }
  for (const input of $$('input[data-key]')) input.onchange = () => patch({ [input.dataset.key]: input.checked });
  for (const sel of $$('select[data-key]')) sel.onchange = () => patch({ [sel.dataset.key]: sel.value });

  const autostart = $('#autostart');
  autostart.onchange = async () => {
    const want = autostart.checked;
    try { autostart.checked = await invoke('set_autostart', { enabled: want }); }
    catch (e) { autostart.checked = !want; toast(errText(e), 'error'); }
  };

  $('#btn-reset').onclick = async () => {
    const yes = await ask({ title: t('st.resetTitle'), text: t('st.resetText'), ok: t('st.reset') });
    if (yes && (await call('reset_settings'))) { buildFit(); toast(t('ok.reset')); }
  };

  for (const slotEl of $$('.slot')) {
    const kind = slotEl.dataset.slot;
    $('[data-act="choose"]', slotEl).onclick = () => chooseImage(kind);
    $('[data-act="remove"]', slotEl).onclick = async () => {
      if (await call('clear_wallpaper', { theme: kind })) toast(t('ok.removed'));
    };
  }

  async function chooseImage(kind) {
    let path;
    try {
      path = await T.dialog.open({
        multiple: false, directory: false, title: t('pick.title'),
        filters: [{ name: t('pick.images'), extensions: ['jpg', 'jpeg', 'png', 'bmp'] }],
      });
    } catch (e) { toast(errText(e), 'error'); return; }
    if (path) await useImage(kind, path);
  }
  async function useImage(kind, source) {
    if (await call('set_wallpaper', { theme: kind, source })) toast(t('ok.added'));
  }

  // Drag & drop from Explorer (positions arrive in physical pixels).
  const slotAt = (pos) => {
    const x = pos.x / devicePixelRatio, y = pos.y / devicePixelRatio;
    return $$('.slot').find((s) => { const r = s.getBoundingClientRect(); return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom; });
  };
  const clearDrop = () => $$('.slot').forEach((s) => s.classList.remove('drop-over'));
  const onDragMove = (e) => {
    clearDrop();
    if (page !== 'wallpaper') return;
    slotAt(e.payload.position)?.classList.add('drop-over');
  };
  T.event.listen('tauri://drag-enter', onDragMove);
  T.event.listen('tauri://drag-over', onDragMove);
  T.event.listen('tauri://drag-leave', clearDrop);
  T.event.listen('tauri://drag-drop', (e) => {
    clearDrop();
    if (page !== 'wallpaper') return;
    const target = slotAt(e.payload.position);
    const file = e.payload.paths?.[0];
    if (target && file) useImage(target.dataset.slot, file);
  });

  // Events from Rust
  T.event.listen('theme-changed', refresh);
  T.event.listen('wallpaper-applied', refresh);
  T.event.listen('state-changed', refresh);

  // ───────────────────────── Boot ─────────────────────────
  async function boot() {
    buildEffects();
    buildPalette();
    try {
      S = await invoke('get_state');
    } catch (e) {
      lang = resolveLang({ language: 'system' });
      translateStatic();
      document.body.classList.remove('booting');
      toast(errText(e), 'error');
      invoke('ui_ready').catch(() => {});
      return;
    }
    lang = resolveLang(S.config);
    translateStatic();
    buildFit();
    applyAppearance();
    showPage('wallpaper');
    $('#autostart').checked = await invoke('get_autostart').catch(() => false);
    await syncMax();
    document.body.classList.remove('booting');
    // Show the window only after the first painted frame, so nothing flashes.
    requestAnimationFrame(() => requestAnimationFrame(() => invoke('ui_ready').catch(() => {})));
  }
  boot();
})();
