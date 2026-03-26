// ============================================================
//  popup.js — v5h
//  - Fenêtre dédiée always-on-top (ouverte par background.js)
//  - Bouton ✕ ferme window
//  - Saisie manuelle du nombre de répétitions
// ============================================================

// ── Refs DOM ─────────────────────────────────────────────────
const btnClose      = document.getElementById('btn-close');
const btnTranslate  = document.getElementById('btn-translate');
const btnRemove     = document.getElementById('btn-remove');
const statusBar     = document.getElementById('status-bar');
const statusText    = document.getElementById('status-text');
const progressFill  = document.getElementById('progress-fill');
const pctEl         = document.getElementById('pct');
const cntTotal      = document.getElementById('cnt-total');
const cntDone       = document.getElementById('cnt-done');
const cntErrors     = document.getElementById('cnt-errors');
const logBox        = document.getElementById('log-box');

const prevOrig           = document.getElementById('prev-orig');
const prevTrad           = document.getElementById('prev-trad');
const colorDot           = document.getElementById('color-dot');
const colorPrevText      = document.getElementById('color-preview-text');
const colorDotTr         = document.getElementById('color-dot-tr');
const colorPrevTextTr    = document.getElementById('color-preview-text-tr');
const layoutEnabled      = document.getElementById('layout-enabled');
const hideElementsEnabled  = document.getElementById('hide-elements-enabled');
const primaryVisible       = document.getElementById('primary-visible');
const hideElementsIdsInput = document.getElementById('hide-elements-ids');
const repCustomInput     = document.getElementById('rep-custom');
const btnSave            = document.getElementById('btn-save');
const saveConfirm        = document.getElementById('save-confirm');

const SIZES_ORIG = { S: 80,  M: 100, L: 130, XL: 160 };
const SIZES_TRAD = { S: 75,  M: 90,  L: 115, XL: 140 };

let settings = {
  inactiveOriginalSize:           100,
  inactiveTranslationSize:        90,
  activeColor:                    '#6d1a36',   // Bordeaux
  activeTranslationColor:         '#7b2d00',   // Brique
  activeOriginalSize:             200,         // XXXL
  activeTranslationSize:          170,         // XXL
  repeatCount:                    1,
  segmentCount:                   1,
  repeatDelay:                    1000,
  layoutEnabled:                  true,
  layoutPrimary:                  25,
  layoutSecondary:                70,
  hideElementsEnabled:            true,
  hideElementsIds:                'header,companion',
  hideElementsInterval:           2,
  primaryVisible:                 true,
};

// ── Bouton fermer ─────────────────────────────────────────────
btnClose.addEventListener('click', () => window.close());

// ══════════════════════════════════════════════════════════════
//  TABS
// ══════════════════════════════════════════════════════════════
document.querySelectorAll('.tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.panel').forEach(p => p.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById('panel-' + tab.dataset.tab).classList.add('active');
  });
});

// ══════════════════════════════════════════════════════════════
//  TAILLE S/M/L/XL
// ══════════════════════════════════════════════════════════════
function initSizeGroup(groupId, sizesMap, previewEl) {
  document.getElementById(groupId).querySelectorAll('.sz-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.getElementById(groupId).querySelectorAll('.sz-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const px = sizesMap[btn.textContent.trim()];
      if (px && previewEl) previewEl.style.fontSize = px + '%';
    });
  });
}
initSizeGroup('sz-orig', SIZES_ORIG, prevOrig);
initSizeGroup('sz-trad', SIZES_TRAD, prevTrad);

// Tailles segment ACTIF — valeurs libres, preview indépendants
const prevActiveOrig = document.getElementById('prev-active-orig');
const prevActiveTrad = document.getElementById('prev-active-trad');

const SIZES_ACTIVE_ORIG = { 'S':80, 'M-':90, 'M':100, 'L':120, 'XL':140, 'XXL':170, 'XXXL':200, 'XXXXL':240 };
const SIZES_ACTIVE_TRAD = { 'S':75, 'M-':85, 'M':90,  'L':110, 'XL':130, 'XXL':160, 'XXXL':190, 'XXXXL':220 };

initSizeGroup('sz-active-orig', SIZES_ACTIVE_ORIG, prevActiveOrig);
initSizeGroup('sz-active-trad', SIZES_ACTIVE_TRAD, prevActiveTrad);

// ══════════════════════════════════════════════════════════════
//  PALETTE — couleur texte ORIGINAL actif
// ══════════════════════════════════════════════════════════════
let currentColor = '#000000';

function selectPaletteColor(hex) {
  currentColor = hex;
  document.querySelectorAll('#palette .palette-item').forEach(item =>
    item.classList.toggle('selected', item.dataset.color === hex));
  colorDot.style.background = hex;
  colorPrevText.style.color  = hex;
  prevOrig.style.color       = hex;
}
document.querySelectorAll('#palette .palette-item').forEach(item =>
  item.addEventListener('click', () => selectPaletteColor(item.dataset.color)));

// ══════════════════════════════════════════════════════════════
//  PALETTE — couleur texte TRADUIT actif
// ══════════════════════════════════════════════════════════════
let currentColorTr = '#000000';

function selectPaletteColorTr(hex) {
  currentColorTr = hex;
  document.querySelectorAll('#palette-tr .palette-item').forEach(item =>
    item.classList.toggle('selected', item.dataset.color === hex));
  colorDotTr.style.background  = hex;
  colorPrevTextTr.style.color  = hex;
  prevTrad.style.color         = hex;
}
document.querySelectorAll('#palette-tr .palette-item').forEach(item =>
  item.addEventListener('click', () => selectPaletteColorTr(item.dataset.color)));

// ══════════════════════════════════════════════════════════════
//  RÉPÉTITION — boutons prédéfinis + saisie manuelle
// ══════════════════════════════════════════════════════════════

function updateRepInfo() {
  const box = document.getElementById('rep-info-box');
  if (!box) return;
  const N = getSegmentCount();
  const R = getRepeatCount();
  if (N === 1 && R === 1) {
    box.textContent = '📖 Lecture normale — 1 segment à la fois, sans retour';
  } else if (N === 1) {
    box.textContent = `🔁 Segment 1 × ${R}, segment 2 × ${R}, segment 3 × ${R} …`;
  } else if (R === 1) {
    box.textContent = `📖 Fenêtre de ${N} segments — lecture normale sans retour`;
  } else {
    box.textContent =
      `🔁 Lit [1‥${N}] × ${R}, puis [2‥${N+1}] × ${R}, puis [3‥${N+2}] × ${R} …`;
  }
}

// Boutons fenêtre (segmentCount)
const segCustomInput = document.getElementById('seg-custom');

document.querySelectorAll('#segment-count-btns .rep-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#segment-count-btns .rep-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    if (segCustomInput) { segCustomInput.value = ''; segCustomInput.classList.remove('active-custom'); }
    updateRepInfo();
  });
});

if (segCustomInput) {
  segCustomInput.addEventListener('input', () => {
    const v = parseInt(segCustomInput.value);
    if (!isNaN(v) && v >= 1) {
      document.querySelectorAll('#segment-count-btns .rep-btn').forEach(b => b.classList.remove('active'));
      segCustomInput.classList.add('active-custom');
    } else {
      segCustomInput.classList.remove('active-custom');
    }
    updateRepInfo();
  });
}

function getSegmentCount() {
  const custom = parseInt(segCustomInput?.value);
  if (!isNaN(custom) && custom >= 1) return custom;
  const activeBtn = document.querySelector('#segment-count-btns .rep-btn.active');
  return activeBtn ? parseInt(activeBtn.dataset.val) : 1;
}

// Boutons répétitions (repeatCount)
document.querySelectorAll('#repeat-btns .rep-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#repeat-btns .rep-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    repCustomInput.value = '';
    repCustomInput.classList.remove('active-custom');
    updateRepInfo();
  });
});

repCustomInput.addEventListener('input', () => {
  const v = parseInt(repCustomInput.value);
  if (!isNaN(v) && v >= 1) {
    document.querySelectorAll('#repeat-btns .rep-btn').forEach(b => b.classList.remove('active'));
    repCustomInput.classList.add('active-custom');
  } else {
    repCustomInput.classList.remove('active-custom');
  }
  updateRepInfo();
});

// Retourne le repeatCount effectif (custom prioritaire sur boutons)
function getRepeatCount() {
  const custom = parseInt(repCustomInput.value);
  if (!isNaN(custom) && custom >= 1) return custom;
  const activeBtn = document.querySelector('#repeat-btns .rep-btn.active');
  return activeBtn ? parseInt(activeBtn.dataset.val) : 1;
}

// ══════════════════════════════════════════════════════════════
//  DISPOSITION ÉCRAN — détection largeur + presets
// ══════════════════════════════════════════════════════════════

// Largeur physique détectée depuis la page YouTube (via scripting)
let _screenW = window.screen.width || 1920;

// Calcule les px pour primary et secondary depuis des pourcentages
// Marge fixe de 2% de chaque côté + 2% entre les deux = 6% total pris
function computeWidths(pctPrimary, pctSecondary) {
  const margin    = Math.round(_screenW * 0.01);   // ~1% de l'écran par côté
  const gap       = Math.round(_screenW * 0.01);   // ~1% entre les deux
  const available = _screenW - margin * 2 - gap;
  const total     = pctPrimary + pctSecondary;
  const wPrimary  = Math.round(available * pctPrimary  / total);
  const wSecondary= Math.round(available * pctSecondary / total);
  return { wPrimary, wSecondary, margin, gap };
}

function updateScreenInfo() {
  const el = document.getElementById('screen-info');
  if (!el) return;
  el.textContent = `📐 Écran détecté : ${_screenW}px de large`;
}

function updatePresetSizes() {
  document.querySelectorAll('.layout-preset').forEach(preset => {
    const p = parseInt(preset.dataset.primary);
    const s = parseInt(preset.dataset.secondary);
    const { wPrimary, wSecondary } = computeWidths(p, s);
    const sizesEl = preset.querySelector('.layout-sizes');
    if (sizesEl) sizesEl.textContent = `🎬 ${wPrimary}px · 📄 ${wSecondary}px`;
  });
}

function getSelectedPreset() {
  const active = document.querySelector('.layout-preset.active');
  if (!active) return null;
  return {
    primary:   parseInt(active.dataset.primary),
    secondary: parseInt(active.dataset.secondary),
  };
}

function updateLayoutResult() {
  const resultEl = document.getElementById('layout-result');
  if (!resultEl) return;
  const preset = getSelectedPreset();
  if (!preset || !layoutEnabled?.checked) {
    resultEl.textContent = layoutEnabled?.checked
      ? 'Sélectionnez un découpage ci-dessus'
      : 'Activez la disposition pour l\'appliquer';
    resultEl.classList.remove('active');
    return;
  }
  const { wPrimary, wSecondary, margin, gap } = computeWidths(preset.primary, preset.secondary);
  resultEl.innerHTML =
    `<b>#primary</b> → ${wPrimary}px &nbsp;|&nbsp; <b>#secondary</b> → ${wSecondary}px<br>` +
    `Marges : ${margin}px · Écart : ${gap}px`;
  resultEl.classList.add('active');
}

// Clic sur un preset
document.querySelectorAll('.layout-preset').forEach(preset => {
  preset.addEventListener('click', () => {
    document.querySelectorAll('.layout-preset').forEach(p => p.classList.remove('active'));
    preset.classList.add('active');
    updateLayoutResult();
  });
});

// Toggle activer
if (layoutEnabled) {
  layoutEnabled.addEventListener('change', () => {
    updateLayoutResult();
  });
}

// Détecter la vraie largeur écran depuis la page YouTube active
async function detectScreenWidth() {
  try {
    const tab = await getYouTubeTab();
    if (tab) {
      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => window.screen.width,
      });
      if (results?.[0]?.result) {
        _screenW = results[0].result;
      }
    }
  } catch (_) {}
  updateScreenInfo();
  updatePresetSizes();
  updateLayoutResult();
}

// Lancer la détection dès l'ouverture du popup
detectScreenWidth();

// ══════════════════════════════════════════════════════════════
//  CHARGER / APPLIQUER SETTINGS
// ══════════════════════════════════════════════════════════════
function getSizeLabel(val, sizesMap) {
  for (const [label, px] of Object.entries(sizesMap)) if (px === val) return label;
  return 'M';
}

function applySettingsToUI(s) {
  // Taille originale
  const ol = getSizeLabel(s.inactiveOriginalSize, SIZES_ORIG);
  document.querySelectorAll('#sz-orig .sz-btn').forEach(b =>
    b.classList.toggle('active', b.textContent.trim() === ol));
  prevOrig.style.fontSize = s.inactiveOriginalSize + '%';

  // Taille traduite
  const tl = getSizeLabel(s.inactiveTranslationSize, SIZES_TRAD);
  document.querySelectorAll('#sz-trad .sz-btn').forEach(b =>
    b.classList.toggle('active', b.textContent.trim() === tl));
  prevTrad.style.fontSize = s.inactiveTranslationSize + '%';

  // Taille original ACTIF
  const aol = getSizeLabel(s.activeOriginalSize || 100, SIZES_ACTIVE_ORIG);
  document.querySelectorAll('#sz-active-orig .sz-btn').forEach(b =>
    b.classList.toggle('active', b.textContent.trim() === aol));
  if (prevActiveOrig) prevActiveOrig.style.fontSize = (s.activeOriginalSize || 100) + '%';

  // Taille traduit ACTIF
  const atl = getSizeLabel(s.activeTranslationSize || 90, SIZES_ACTIVE_TRAD);
  document.querySelectorAll('#sz-active-trad .sz-btn').forEach(b =>
    b.classList.toggle('active', b.textContent.trim() === atl));
  if (prevActiveTrad) prevActiveTrad.style.fontSize = (s.activeTranslationSize || 90) + '%';

  // Couleurs
  selectPaletteColor(s.activeColor || '#000000');
  selectPaletteColorTr(s.activeTranslationColor || '#000000');

  // Répétitions : chercher bouton prédéfini ou mettre en custom
  const count = s.repeatCount || 1;
  const presetBtn = document.querySelector(`#repeat-btns .rep-btn[data-val="${count}"]`);
  if (presetBtn) {
    document.querySelectorAll('#repeat-btns .rep-btn').forEach(b => b.classList.remove('active'));
    presetBtn.classList.add('active');
    repCustomInput.value = '';
    repCustomInput.classList.remove('active-custom');
  } else {
    document.querySelectorAll('#repeat-btns .rep-btn').forEach(b => b.classList.remove('active'));
    repCustomInput.value = count;
    repCustomInput.classList.add('active-custom');
  }

  // Fenêtre segments
  const sc = s.segmentCount || 1;
  const scBtn = document.querySelector(`#segment-count-btns .rep-btn[data-val="${sc}"]`);
  if (scBtn) {
    document.querySelectorAll('#segment-count-btns .rep-btn').forEach(b => b.classList.remove('active'));
    scBtn.classList.add('active');
    if (segCustomInput) { segCustomInput.value = ''; segCustomInput.classList.remove('active-custom'); }
  } else if (segCustomInput) {
    document.querySelectorAll('#segment-count-btns .rep-btn').forEach(b => b.classList.remove('active'));
    segCustomInput.value = sc;
    segCustomInput.classList.add('active-custom');
  }

  updateRepInfo();

  // Délai
  const delayEl = document.getElementById('repeat-delay');
  if (delayEl) delayEl.value = s.repeatDelay || 1000;


  // Layout
  if (layoutEnabled) layoutEnabled.checked = !!s.layoutEnabled;
  if (s.layoutPrimary && s.layoutSecondary) {
    document.querySelectorAll('.layout-preset').forEach(p => {
      p.classList.toggle('active',
        parseInt(p.dataset.primary)   === s.layoutPrimary &&
        parseInt(p.dataset.secondary) === s.layoutSecondary
      );
    });
  }
  updateLayoutResult();

  // Hide elements
  if (hideElementsEnabled)  hideElementsEnabled.checked  = !!s.hideElementsEnabled;
  if (hideElementsIdsInput) hideElementsIdsInput.value   = s.hideElementsIds || 'header,companion';
  const heInt = s.hideElementsInterval || 2;
  document.querySelectorAll('#hide-elements-interval-btns .rep-btn').forEach(b =>
    b.classList.toggle('active', parseInt(b.dataset.val) === heInt));

  // Primary visible
  if (primaryVisible) primaryVisible.checked = s.primaryVisible !== false;
}

// Listener boutons intervalle éléments
document.querySelectorAll('#hide-elements-interval-btns .rep-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('#hide-elements-interval-btns .rep-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
  });
});

function getHideElementsInterval() {
  const active = document.querySelector('#hide-elements-interval-btns .rep-btn.active');
  return active ? parseInt(active.dataset.val) : 2;
}

function loadSettings() {
  chrome.storage.sync.get('settings', ({ settings: saved }) => {
    if (saved) settings = { ...settings, ...saved };
    applySettingsToUI(settings);
  });
}


// Toggle #primary — applique immédiatement
if (primaryVisible) {
  primaryVisible.addEventListener('change', async () => {
    const tab = await getYouTubeTab();
    if (!tab) return;
    try {
      await ensureContentScript(tab.id);
      await chrome.tabs.sendMessage(tab.id, {
        action: 'setPrimaryVisible',
        visible: primaryVisible.checked,
      });
    } catch (_) {}
  });
}

// ── Appliquer & Enregistrer ───────────────────────────────────
btnSave.addEventListener('click', async () => {
  const activeOrig     = document.querySelector('#sz-orig .sz-btn.active');
  const activeTrad     = document.querySelector('#sz-trad .sz-btn.active');
  const activeActOrig  = document.querySelector('#sz-active-orig .sz-btn.active');
  const activeActTrad  = document.querySelector('#sz-active-trad .sz-btn.active');
  const delayEl        = document.getElementById('repeat-delay');

  settings = {
    inactiveOriginalSize:           activeOrig    ? SIZES_ORIG[activeOrig.textContent.trim()]           : 100,
    inactiveTranslationSize:        activeTrad    ? SIZES_TRAD[activeTrad.textContent.trim()]           : 90,
    activeOriginalSize:     activeActOrig ? SIZES_ACTIVE_ORIG[activeActOrig.textContent.trim()] : 100,
    activeTranslationSize:  activeActTrad ? SIZES_ACTIVE_TRAD[activeActTrad.textContent.trim()] : 90,
    activeColor:            currentColor,
    activeTranslationColor: currentColorTr,
    repeatCount:            getRepeatCount(),
    segmentCount:           getSegmentCount(),
    repeatDelay:            delayEl ? parseInt(delayEl.value) : 1000,
    layoutEnabled:          layoutEnabled ? layoutEnabled.checked : false,
    layoutPrimary:          getSelectedPreset()?.primary   ?? 48,
    layoutSecondary:        getSelectedPreset()?.secondary ?? 48,
    primaryVisible:         primaryVisible       ? primaryVisible.checked        : true,
    hideElementsEnabled:    hideElementsEnabled  ? hideElementsEnabled.checked  : false,
    hideElementsIds:        hideElementsIdsInput ? hideElementsIdsInput.value.trim() : 'header,companion',
    hideElementsInterval:   getHideElementsInterval(),
  };

  await chrome.storage.sync.set({ settings });

  const tab = await getYouTubeTab();
  if (tab) {
    try {
      await ensureContentScript(tab.id);
      await chrome.tabs.sendMessage(tab.id, { action: 'applySettings', settings });
    } catch (_) {}
  }

  saveConfirm.classList.add('show');
  setTimeout(() => saveConfirm.classList.remove('show'), 2200);
});

// ══════════════════════════════════════════════════════════════
//  UI HELPERS
// ══════════════════════════════════════════════════════════════
function setStatus(text, cls = 'idle') {
  statusBar.className = 'status-bar ' + cls;
  statusText.textContent = text;
}
function setProgress(pct) {
  const c = Math.min(100, Math.max(0, pct));
  progressFill.style.width = c + '%';
  pctEl.textContent = c + '%';
}
function setCounters(total, done, errors) {
  cntTotal.textContent  = total  ?? '—';
  cntDone.textContent   = done   ?? '—';
  cntErrors.textContent = errors ?? '—';
}
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function addLog(type, html) {
  const ph = logBox.querySelector('.log-line.info');
  if (ph?.querySelector('.log-text')?.textContent === 'En attente…') ph.remove();
  const line = document.createElement('div');
  line.className = 'log-line ' + type;
  line.innerHTML = '<span class="log-icon"></span><span class="log-text">' + html + '</span>';
  logBox.appendChild(line);
  while (logBox.children.length > 80) logBox.removeChild(logBox.firstChild);
  logBox.scrollTop = logBox.scrollHeight;
}
function clearLog() { logBox.innerHTML = ''; }

// ── Messages progress depuis content.js ──────────────────────
chrome.runtime.onMessage.addListener((msg) => {
  // ── Langue détectée ────────────────────────────────────────
  if (msg.action === 'detectedLang') {
    const LANG_NAMES = {
      en:'Anglais', fr:'Français', es:'Espagnol', de:'Allemand',
      it:'Italien', pt:'Portugais', ja:'Japonais', zh:'Chinois',
      ar:'Arabe', ru:'Russe', ko:'Coréen', nl:'Néerlandais',
    };
    const srcName = LANG_NAMES[msg.src] || msg.src?.toUpperCase() || '?';
    const tgtName = LANG_NAMES[msg.tgt] || msg.tgt?.toUpperCase() || '?';
    const el = document.getElementById('lang-detect-text');
    const ar = document.getElementById('lang-detect-arrow');
    if (el) el.textContent = srcName;
    if (ar) ar.textContent = '→ ' + tgtName;
    return;
  }

  if (msg.action !== 'progress') return;
  switch (msg.phase) {
    case 'start':
      setStatus('⏳ Traduction en cours…', 'running');
      setProgress(0); setCounters(msg.total, 0, 0);
      progressFill.classList.add('running'); clearLog();
      addLog('info', '🔍 <span class="src">' + msg.total + ' segment(s) détecté(s)</span>');
      break;
    case 'segment':
      if (msg.segStatus === 'pending') {
        addLog('info', '[' + (msg.index+1) + '/' + msg.total + '] <span class="src">' + escHtml(msg.text) + '</span>');
      } else if (msg.segStatus === 'done') {
        const last = [...logBox.querySelectorAll('.log-line.info')].pop();
        if (last) { last.className='log-line done'; last.querySelector('.log-text').innerHTML='[' + (msg.index+1) + '/' + msg.total + '] <span class="src">' + escHtml(msg.text) + '</span><br><span class="trad">→ ' + escHtml(msg.translated) + '</span>'; }
      } else if (msg.segStatus === 'error') {
        const last = [...logBox.querySelectorAll('.log-line.info')].pop();
        if (last) { last.className='log-line error'; last.querySelector('.log-text').innerHTML='[' + (msg.index+1) + '/' + msg.total + '] ⚠️ <span class="src">' + escHtml(msg.text) + '</span>' + (msg.error?'<br>'+escHtml(msg.error):''); }
      }
      break;
    case 'batch':
      setProgress(Math.min(msg.pct,99)); setCounters(msg.total,msg.done,msg.errors);
      if (msg.errors>0) progressFill.classList.add('error-mix');
      setStatus('⏳ '+msg.done+'/'+msg.total+' traduits'+(msg.errors>0?' · '+msg.errors+' erreur(s)':''),'running');
      break;
    case 'done': {
      setProgress(100); progressFill.classList.remove('running');
      setCounters(msg.total,msg.done,msg.errors);
      const e=msg.errors>0;
      setStatus(e?'⚠️ '+msg.done+'/'+msg.total+' · '+msg.errors+' erreur(s)':'✅ '+msg.done+' segment(s) traduits !',e?'error':'done');
      addLog(e?'warn':'done',e?'Terminé avec '+msg.errors+' erreur(s).':'🎉 Toutes les traductions sont terminées !');
      btnTranslate.disabled=false; btnRemove.disabled=false;
      break;
    }
    case 'empty':
      setProgress(0); progressFill.classList.remove('running');
      setStatus('⚠️ Aucun segment trouvé','empty');
      addLog('warn','Ouvrez la transcription : bouton <strong>···</strong> → <em>Ouvrir la transcription</em>');
      btnTranslate.disabled=false; btnRemove.disabled=false;
      break;
  }
});

// ══════════════════════════════════════════════════════════════
//  HELPERS ONGLET & CONTENT SCRIPT
// ══════════════════════════════════════════════════════════════
async function getYouTubeTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: false,
    url: '*://*.youtube.com/*' });
  // fallback : toutes les fenêtres
  if (!tab) {
    const tabs = await chrome.tabs.query({ url: '*://*.youtube.com/*' });
    return tabs[0] || null;
  }
  return tab;
}

async function ensureContentScript(tabId) {
  try { await chrome.tabs.sendMessage(tabId, { action: 'ping' }); }
  catch {
    await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    await chrome.scripting.insertCSS({ target: { tabId }, files: ['styles.css'] });
  }
}

// ── Bouton Afficher transcription ────────────────────────────
const btnShowTranscript = document.getElementById('btn-show-transcript');

btnShowTranscript.addEventListener('click', async () => {
  const tab = await getYouTubeTab();
  if (!tab) {
    setStatus('⚠️ Ouvrez une page YouTube', 'error');
    addLog('error', 'Aucune page YouTube détectée.');
    return;
  }

  btnShowTranscript.disabled = true;
  btnShowTranscript.classList.add('waiting');
  btnShowTranscript.textContent = '⏳ Ouverture… (2s)';

  try {
    // Étape 1 — cliquer sur #expand
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const el = document.querySelector('#expand');
        if (el) el.click();
      },
    });

    addLog('info', '📄 Clic sur #expand — attente 2 s…');

    // Attendre 2 secondes
    let remaining = 2;
    const countdown = setInterval(() => {
      remaining--;
      if (remaining > 0) {
        btnShowTranscript.textContent = `⏳ Ouverture… (${remaining}s)`;
      } else {
        clearInterval(countdown);
      }
    }, 1000);

    await new Promise(r => setTimeout(r, 2000));
    clearInterval(countdown);

    // Étape 2 — cliquer sur le bouton "Transcription"
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const el = document.querySelector(
          '#primary-button > ytd-button-renderer > yt-button-shape > button'
        );
        if (el) el.click();
      },
    });

    addLog('done', '✅ Transcription ouverte.');
    setStatus('✅ Transcription affichée', 'done');

    // Attendre 500ms que le transcript soit chargé puis injecter les boutons
    // directement via executeScript (pas besoin que content.js soit prêt)
    await new Promise(r => setTimeout(r, 500));
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        const YT_CONTROLS_ID = 'yt-plugin-controls';

        // Retirer l'ancien si présent
        const existing = document.getElementById(YT_CONTROLS_ID);
        if (existing) existing.remove();

        // Trouver le point d'insertion
        const header =
          document.querySelector('#contents > yt-section-list-renderer > div.ytSectionListRendererHeader') ||
          document.querySelector('yt-section-list-renderer div.ytSectionListRendererHeader') ||
          document.querySelector('#secondary #contents > *');

        if (!header) return;

        const bar = document.createElement('div');
        bar.id = YT_CONTROLS_ID;
        bar.style.cssText = 'display:flex;align-items:center;gap:8px;padding:8px 12px;background:#111;border-bottom:1px solid #2a2a2a;position:sticky;top:0;z-index:999;flex-wrap:wrap;flex-direction:column;';

        // Ligne 1 : boutons
        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;align-items:center;gap:8px;flex-wrap:wrap;width:100%;';

        // Ligne 2 : progressbar
        const progressWrap = document.createElement('div');
        progressWrap.style.cssText = 'width:100%;height:4px;background:#2a2a2a;border-radius:2px;overflow:hidden;cursor:pointer;';
        const progressFill = document.createElement('div');
        progressFill.style.cssText = 'height:100%;width:0%;background:#1a73e8;border-radius:2px;transition:width 0.25s linear;';
        progressWrap.appendChild(progressFill);

        // Fonction utilitaire : timestamp string → secondes
        function tsToSec(el) {
          if (!el) return null;
          const parts = el.textContent.trim().split(':').map(Number);
          if (parts.length === 2) return parts[0] * 60 + parts[1];
          if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
          return null;
        }

        function getSegTimestamp(container) {
          return container?.querySelector('.ytwTranscriptSegmentViewModelTimestamp[aria-hidden="true"]') ||
                 container?.querySelector('[class*="timestamp"]');
        }

        // Mise à jour de la barre de progression
        function updateProgressBar() {
          const video = document.querySelector('video');
          if (!video) return;

          const containers = [...document.querySelectorAll('macro-markers-panel-item-view-model')];
          if (containers.length === 0) return;

          // Temps total = timestamp du dernier segment
          const lastSec = tsToSec(getSegTimestamp(containers[containers.length - 1]));
          if (!lastSec || lastSec <= 0) return;

          // Progression = currentTime / temps total
          const pct = Math.min(100, (video.currentTime / lastSec) * 100);
          progressFill.style.width = pct + '%';
        }

        // Clic sur la progressbar → seek
        progressWrap.addEventListener('click', (e) => {
          const video = document.querySelector('video');
          if (!video) return;
          const containers = [...document.querySelectorAll('macro-markers-panel-item-view-model')];
          if (containers.length === 0) return;
          const lastSec = tsToSec(getSegTimestamp(containers[containers.length - 1]));
          if (!lastSec) return;
          const ratio = e.offsetX / progressWrap.offsetWidth;
          video.currentTime = ratio * lastSec;
          video.play().catch(() => {});
        });

        // Ticker de mise à jour (~4x/sec)
        const _progressTicker = setInterval(updateProgressBar, 250);

        // Nettoyer le ticker si la barre est retirée du DOM
        const _barObserver = new MutationObserver(() => {
          if (!document.getElementById(YT_CONTROLS_ID)) {
            clearInterval(_progressTicker);
            _barObserver.disconnect();
          }
        });
        _barObserver.observe(document.body, { childList: true, subtree: true });

        // ── Style commun ──────────────────────────────────────────
        const btn = (text, bg, color) => {
          const b = document.createElement('button');
          b.textContent = text;
          b.style.cssText = `padding:5px 12px;border:none;border-radius:7px;font-size:12px;font-weight:700;cursor:pointer;background:${bg};color:${color};white-space:nowrap;`;
          return b;
        };

        // ── ▶ Play ────────────────────────────────────────────────
        const btnPlay = btn('▶ Play', '#1a73e8', '#fff');
        btnPlay.addEventListener('click', () => { const v = document.querySelector('video'); if (v) v.play().catch(() => {}); });

        // ── ⏸ Pause ───────────────────────────────────────────────
        const btnPause = btn('⏸ Pause', '#333', '#e8e8e8');
        btnPause.addEventListener('click', () => { const v = document.querySelector('video'); if (v) v.pause(); });

        // ── 🎬 Toggle vidéo ───────────────────────────────────────
        const btnToggleVideo = btn('🙈 Vidéo', '#2d4a00', '#a5d6a7');
        btnToggleVideo.addEventListener('click', () => {
          const p   = document.querySelector('#primary');
          const sec = document.querySelector('#secondary');
          if (!p) return;
          if (p.style.display === 'none') {
            // Réafficher — restaurer les largeurs
            p.style.removeProperty('display');
            p.style.removeProperty('width');
            if (sec) sec.style.removeProperty('width');
            btnToggleVideo.textContent = '🙈 Vidéo';
          } else {
            // Masquer — width 0 sur #primary, plein écran sur #secondary
            p.style.setProperty('display', 'none', 'important');
            p.style.setProperty('width', '0px', 'important');
            if (sec) sec.style.setProperty('width', window.screen.width + 'px', 'important');
            btnToggleVideo.textContent = '🎬 Vidéo';
          }
        });

        // ── ⏮ Segment précédent ───────────────────────────────────
        const btnPrevSeg = btn('⏮ Précédent', '#4a235a', '#e0b0ff');
        btnPrevSeg.addEventListener('click', () => {
          const containers = [...document.querySelectorAll('macro-markers-panel-item-view-model')];
          const activeIdx  = containers.findIndex(c => c.classList.contains('is-active'));
          if (activeIdx <= 0) return;
          const prev = containers[activeIdx - 1];
          const tsDiv = prev.querySelector('.ytwTranscriptSegmentViewModelTimestamp[aria-hidden="true"]');
          if (!tsDiv) return;
          const parts = tsDiv.textContent.trim().split(':').map(Number);
          let sec = 0;
          if (parts.length === 2) sec = parts[0] * 60 + parts[1];
          if (parts.length === 3) sec = parts[0] * 3600 + parts[1] * 60 + parts[2];
          const v = document.querySelector('video');
          if (v) { v.currentTime = sec; v.play().catch(() => {}); }
        });

        // ── 📖 Phrases bilingues ─────────────────────────────────
        const PHRASES_ID = 'yt-phrases-panel';
        let _phrasesActive   = false;
        let _phrasesInterval = null;
        let _phrasesLastKey  = ''; // clé pour éviter les rebuilds inutiles
        const btnPhrases = btn('📖 Phrases', '#1b4332', '#a7f3d0');

        // Découpe un texte en phrases sur . ? !
        function splitSentences(text) {
          return text.match(/[^.?!]+[.?!]*/g)?.map(s => s.trim()).filter(Boolean) || [text.trim()];
        }

        function buildPhrasesPanel() {
          // Trouver le segment actif (nouvelle UI et ancienne UI)
          const activeContainer =
            document.querySelector('macro-markers-panel-item-view-model.is-active') ||
            document.querySelector('ytd-transcript-segment-renderer[active]');
          if (!activeContainer) return;

          // Texte anglais
          const enSpan =
            activeContainer.querySelector('transcript-segment-view-model span:not(.yt-translation-fr)') ||
            activeContainer.querySelector('yt-formatted-string.segment-text') ||
            activeContainer.querySelector('span:not(.yt-translation-fr)');
          if (!enSpan) return;
          const enText = enSpan.textContent.trim();
          if (!enText) return;

          // Texte français
          const frSpan = activeContainer.querySelector('.yt-translation-fr');
          const frText = frSpan ? frSpan.textContent.trim() : '';

          // Anti-rebuild : ne reconstruire que si le contenu a changé
          const key = enText + '|||' + frText;
          if (key === _phrasesLastKey && document.getElementById(PHRASES_ID)) return;
          _phrasesLastKey = key;

          // Découper en phrases
          const enSentences = splitSentences(enText);
          const frSentences = frText ? splitSentences(frText) : [];

          // Créer ou recycler le panel
          let panel = document.getElementById(PHRASES_ID);
          if (!panel) {
            panel = document.createElement('div');
            panel.id = PHRASES_ID;
            panel.style.cssText = [
              'background:#0d1117',
              'border:1px solid #30363d',
              'border-radius:8px',
              'margin:6px 8px 4px',
              'padding:10px 14px',
              'font-size:13px',
              'line-height:1.75',
            ].join(';');
          }
          panel.innerHTML = '';

          enSentences.forEach((en, i) => {
            const fr = frSentences[i] || '';
            if (i > 0) {
              const sep = document.createElement('div');
              sep.style.cssText = 'border-top:1px solid #21262d;margin:6px 0;';
              panel.appendChild(sep);
            }
            const enLine = document.createElement('div');
            enLine.style.cssText = 'color:#e6edf3;font-weight:500;';
            enLine.textContent = en;
            panel.appendChild(enLine);

            if (fr) {
              const frLine = document.createElement('div');
              frLine.style.cssText = 'color:#1565c0;font-style:italic;font-weight:600;margin-top:2px;';
              frLine.textContent = fr;
              panel.appendChild(frLine);
            }
          });

          // Positionner le panel juste après le conteneur actif
          const parent = activeContainer.parentElement;
          if (!parent) return;
          const nextEl = activeContainer.nextElementSibling;
          if (nextEl && nextEl.id === PHRASES_ID) return; // déjà en place
          if (nextEl) parent.insertBefore(panel, nextEl);
          else parent.appendChild(panel);
        }

        function removePhrases() {
          if (_phrasesInterval) { clearInterval(_phrasesInterval); _phrasesInterval = null; }
          const p = document.getElementById(PHRASES_ID);
          if (p) p.remove();
          _phrasesLastKey = '';
        }

        btnPhrases.addEventListener('click', () => {
          _phrasesActive = !_phrasesActive;
          btnPhrases.style.background = _phrasesActive ? '#a7f3d0' : '#1b4332';
          btnPhrases.style.color      = _phrasesActive ? '#1b4332' : '#a7f3d0';
          if (_phrasesActive) {
            buildPhrasesPanel();
            // setInterval au lieu de MutationObserver pour éviter la boucle infinie
            // (insérer le panel dans le DOM déclencherait l'observer lui-même)
            _phrasesInterval = setInterval(buildPhrasesPanel, 400);
          } else {
            removePhrases();
          }
        });

        // ── 📐 Toggle hauteur panel #secondary ───────────────────
        let _panelHeightActive = false;
        const btnPanelHeight = btn('📐 Panel', '#5c3d00', '#fbbf24');
        btnPanelHeight.addEventListener('click', () => {
          _panelHeightActive = !_panelHeightActive;
          btnPanelHeight.style.background = _panelHeightActive ? '#fbbf24' : '#5c3d00';
          btnPanelHeight.style.color      = _panelHeightActive ? '#5c3d00' : '#fbbf24';
          const sec     = document.querySelector('#secondary');
          const spacer  = document.getElementById('secondary-split-scroll-spacer');
          const inner   = document.getElementById('secondary-inner');
          if (_panelHeightActive) {
            if (sec)    sec.style.setProperty('--ytd-watch-flexy-panel-max-height', '398px');
            if (spacer) spacer.style.setProperty('--ytd-watch-flexy-panel-max-height', '398px');
            if (inner)  inner.style.setProperty('--ytd-watch-flexy-panel-max-height', '398px');
          } else {
            if (sec)    sec.style.removeProperty('--ytd-watch-flexy-panel-max-height');
            if (spacer) spacer.style.removeProperty('--ytd-watch-flexy-panel-max-height');
            if (inner)  inner.style.removeProperty('--ytd-watch-flexy-panel-max-height');
          }
        });

        // ── 🎤 Prononciation ──────────────────────────────────────
        const PRONUN_ID  = 'yt-pronun-panel';
        let _recActive   = false;
        let _recognition = null;
        const btnPronun  = btn('🎤 Répéter', '#3d1a00', '#ffb347');

        // Score de similarité mot-à-mot (distance Levenshtein normalisée)
        function levenshtein(a, b) {
          const m = a.length, n = b.length;
          const dp = Array.from({ length: m+1 }, (_, i) => [i, ...Array(n).fill(0)]);
          for (let j = 0; j <= n; j++) dp[0][j] = j;
          for (let i = 1; i <= m; i++)
            for (let j = 1; j <= n; j++)
              dp[i][j] = a[i-1] === b[j-1] ? dp[i-1][j-1]
                : 1 + Math.min(dp[i-1][j], dp[i][j-1], dp[i-1][j-1]);
          return dp[m][n];
        }

        function wordSimilarity(a, b) {
          const maxLen = Math.max(a.length, b.length);
          return maxLen === 0 ? 1 : 1 - levenshtein(a, b) / maxLen;
        }

        function buildPronunPanel(expected, heard, score) {
          let panel = document.getElementById(PRONUN_ID);
          if (!panel) {
            panel = document.createElement('div');
            panel.id = PRONUN_ID;
            panel.style.cssText = [
              'background:#0d1117','border:1px solid #30363d',
              'border-radius:8px','margin:6px 8px 4px',
              'padding:10px 14px','font-size:13px','line-height:1.9',
            ].join(';');
          }
          panel.innerHTML = '';

          // Score global
          const scoreDiv = document.createElement('div');
          const scoreColor = score >= 80 ? '#2ecc71' : score >= 50 ? '#f5c518' : '#e74c3c';
          scoreDiv.style.cssText = `font-weight:700;font-size:14px;color:${scoreColor};margin-bottom:8px;`;
          scoreDiv.textContent = `Score : ${score}%`;
          panel.appendChild(scoreDiv);

          // Ligne "Attendu" — mots colorés
          const expWords  = expected.toLowerCase().replace(/[^a-z '\-]/g,'').split(/\s+/);
          const heardWords = heard.toLowerCase().replace(/[^a-z '\-]/g,'').split(/\s+/);

          const expLine = document.createElement('div');
          expLine.style.cssText = 'margin-bottom:4px;color:#888;font-size:11px;';
          expLine.textContent = '📋 Attendu :';
          panel.appendChild(expLine);

          const expRow = document.createElement('div');
          expRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px;';
          expWords.forEach((word, i) => {
            const best = heardWords.reduce((acc, hw) => {
              const s = wordSimilarity(word, hw); return s > acc ? s : acc;
            }, 0);
            const bg    = best >= 0.85 ? '#1a3d1a' : best >= 0.5 ? '#3d3000' : '#3d0a0a';
            const color = best >= 0.85 ? '#2ecc71' : best >= 0.5 ? '#f5c518' : '#e74c3c';
            const w = document.createElement('span');
            w.style.cssText = `background:${bg};color:${color};padding:1px 6px;border-radius:4px;font-size:12px;font-weight:600;`;
            w.textContent = word;
            expRow.appendChild(w);
          });
          panel.appendChild(expRow);

          // Ligne "Entendu"
          const heardLabel = document.createElement('div');
          heardLabel.style.cssText = 'color:#888;font-size:11px;margin-bottom:4px;';
          heardLabel.textContent = '🎤 Entendu :';
          panel.appendChild(heardLabel);

          const heardDiv = document.createElement('div');
          heardDiv.style.cssText = 'color:#e6edf3;font-size:13px;font-style:italic;';
          heardDiv.textContent = heard || '—';
          panel.appendChild(heardDiv);

          // Insérer après le segment actif
          const active = document.querySelector('macro-markers-panel-item-view-model.is-active');
          if (active) {
            const parent = active.parentElement;
            const next   = active.nextElementSibling;
            if (parent) {
              if (next && next.id !== PRONUN_ID) parent.insertBefore(panel, next);
              else if (!panel.parentElement || panel.parentElement !== parent) parent.appendChild(panel);
            }
          }
        }

        function removePronunPanel() {
          const p = document.getElementById(PRONUN_ID);
          if (p) p.remove();
        }

        function startRecognition() {
          const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
          if (!SpeechRec) {
            btnPronun.textContent = '🎤 Non supporté';
            return;
          }

          // Récupérer le texte du segment actif
          const active = document.querySelector('macro-markers-panel-item-view-model.is-active');
          if (!active) { btnPronun.textContent = '🎤 Répéter'; _recActive = false; return; }

          const enSpan = active.querySelector('transcript-segment-view-model span:not(.yt-translation-fr)');
          if (!enSpan) { _recActive = false; return; }
          const expected = enSpan.textContent.trim();

          // Pause vidéo pendant l'enregistrement
          const video = document.querySelector('video');
          if (video) video.pause();

          _recognition = new SpeechRec();
          _recognition.lang            = 'en-US';
          _recognition.continuous      = true;   // ne s'arrête pas seul
          _recognition.interimResults  = true;   // résultats en temps réel
          _recognition.maxAlternatives = 1;

          btnPronun.textContent = '🔴 Écoute… (clic pour arrêter)';
          btnPronun.style.background = '#7b0000';

          let _accumulated = ''; // accumule tous les résultats

          _recognition.onresult = (e) => {
            // Concaténer tous les résultats finaux + le dernier interim
            let heard = '';
            for (let i = 0; i < e.results.length; i++) {
              heard += e.results[i][0].transcript + ' ';
            }
            _accumulated = heard.trim();

            // Mettre à jour le panel en temps réel
            const expWords   = expected.toLowerCase().replace(/[^a-z '\-]/g,'').split(/\s+/);
            const heardWords = _accumulated.toLowerCase().replace(/[^a-z '\-]/g,'').split(/\s+/);
            const scores = expWords.map(ew =>
              heardWords.reduce((acc, hw) => Math.max(acc, wordSimilarity(ew, hw)), 0)
            );
            const score = Math.round((scores.reduce((a,b) => a+b, 0) / scores.length) * 100);
            buildPronunPanel(expected, _accumulated, score);
          };

          _recognition.onerror = (e) => {
            if (e.error === 'no-speech' || e.error === 'aborted') return; // ignorer
            btnPronun.textContent = '🎤 Répéter';
            btnPronun.style.background = '#3d1a00';
            btnPronun.style.color = '#ffb347';
            _recActive = false;
          };

          _recognition.onend = () => {
            // Ne réinitialiser que si arrêt volontaire (pas un timeout interne)
            if (_recActive) {
              // Chrome arrête parfois la reconnaissance après silence — relancer
              try { _recognition.start(); } catch (_) {}
            }
          };

          _recognition.start();
        }

        btnPronun.addEventListener('click', () => {
          if (_recActive) {
            // Arrêt manuel → stopper et afficher le résultat final
            _recActive = false;
            if (_recognition) { try { _recognition.stop(); } catch (_) {} }
            removePronunPanel();
            btnPronun.textContent = '🎤 Répéter';
            btnPronun.style.background = '#3d1a00';
            btnPronun.style.color = '#ffb347';
            // Relancer la vidéo
            const v = document.querySelector('video');
            if (v) v.play().catch(() => {});
          } else {
            _recActive = true;
            startRecognition();
          }
        });

        // ── Assembler la barre ────────────────────────────────────
        [btnPlay, btnPrevSeg, btnPause, btnPronun, btnPhrases, btnPanelHeight, btnToggleVideo].forEach(b => btnRow.appendChild(b));
        bar.appendChild(btnRow);
        bar.appendChild(progressWrap);
        header.parentElement.insertBefore(bar, header);
      },
    }).catch(() => {});

  } catch (err) {
    addLog('error', 'Erreur ouverture transcription : ' + err.message);
    setStatus('❌ ' + err.message, 'error');
  } finally {
    btnShowTranscript.disabled = false;
    btnShowTranscript.classList.remove('waiting');
    btnShowTranscript.textContent = '📄 Afficher transcription';
  }
});


btnTranslate.addEventListener('click', async () => {
  const tab = await getYouTubeTab();
  if (!tab) { setStatus('⚠️ Ouvrez une page YouTube','error'); addLog('error','Aucune page YouTube détectée.'); return; }
  btnTranslate.disabled=true; btnRemove.disabled=true;
  clearLog(); setStatus('🔍 Initialisation…','running'); setProgress(0); setCounters('…','…','…');
  progressFill.classList.add('running');
  addLog('info','Connexion au script de traduction…');
  try {
    await ensureContentScript(tab.id);
    addLog('info','Script chargé — recherche des segments…');
    chrome.tabs.sendMessage(tab.id, { action: 'translate' });
  } catch (err) {
    progressFill.classList.remove('running');
    setStatus('❌ Erreur inattendue','error'); addLog('error',err.message);
    btnTranslate.disabled=false; btnRemove.disabled=false;
  }
});

// ── Bouton Effacer ───────────────────────────────────────────
btnRemove.addEventListener('click', async () => {
  const tab = await getYouTubeTab();
  if (!tab) return;
  try {
    await ensureContentScript(tab.id);
    await chrome.tabs.sendMessage(tab.id, { action: 'remove' });
    clearLog(); setProgress(0); setCounters(null,null,null);
    progressFill.classList.remove('running','error-mix');
    setStatus('🗑 Traductions supprimées','idle');
    addLog('info','Toutes les traductions ont été effacées.');
  } catch (err) { setStatus('❌ '+err.message,'error'); }
});

btnRemove.addEventListener('click', async () => {
  const tab = await getYouTubeTab();
  if (!tab) return;
  try {
    await ensureContentScript(tab.id);
    await chrome.tabs.sendMessage(tab.id, { action: 'remove' });
    clearLog(); setProgress(0); setCounters(null,null,null);
    progressFill.classList.remove('running','error-mix');
    setStatus('🗑 Traductions supprimées','idle');
    addLog('info','Toutes les traductions ont été effacées.');
  } catch (err) { setStatus('❌ '+err.message,'error'); }
});

// ── ⬇️ Télécharger transcript HTML ────────────────────────────
const btnDownload = document.getElementById('btn-download');
btnDownload.addEventListener('click', async () => {
  const tab = await getYouTubeTab();
  if (!tab) { setStatus('⚠️ Ouvrez une page YouTube', 'error'); return; }

  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: () => {
        // Titre de la vidéo
        const title    = document.querySelector('#title > h1 > yt-formatted-string')?.textContent?.trim() || 'Transcript';
        const titleFr  = document.getElementById('yt-title-translation-fr')?.textContent?.trim() || '';
        const videoUrl = window.location.href;

        // Récupérer tous les segments
        const containers = [...document.querySelectorAll('macro-markers-panel-item-view-model')];
        const segments = [];

        containers.forEach(c => {
          // Timestamp
          const tsEl = c.querySelector('.ytwTranscriptSegmentViewModelTimestamp[aria-hidden="true"]');
          const ts   = tsEl ? tsEl.textContent.trim() : '';

          // Texte anglais
          const enEl = c.querySelector('transcript-segment-view-model span:not(.yt-translation-fr)');
          const en   = enEl ? enEl.textContent.trim() : '';

          // Traduction française
          const frEl = c.querySelector('.yt-translation-fr');
          const fr   = frEl ? frEl.textContent.trim() : '';

          if (en) segments.push({ ts, en, fr });
        });

        return { title, titleFr, videoUrl, segments };
      },
    });

    const data = results?.[0]?.result;
    if (!data || data.segments.length === 0) {
      setStatus('⚠️ Aucun segment trouvé', 'error'); return;
    }

    // Générer le HTML
    const esc = s => s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');

    const segRows = data.segments.map(({ ts, en, fr }) => `
    <div class="segment">
      <div class="seg-origine"><span class="ts">${esc(ts)}</span>${esc(en)}</div>
      ${fr ? `<div class="seg-traduit">${esc(fr)}</div>` : ''}
    </div>`).join('\n');

    const html = `<!DOCTYPE html>
<html lang="fr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(data.title)}</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: 'Segoe UI', sans-serif; color: #00060b; padding: 32px 24px; max-width: 860px; margin: 0 auto; line-height: 1.7; }
    h1 { font-size: 22px; font-weight: 700; margin-bottom: 4px; }
    .title-fr { font-size: 17px; font-weight: 600; color: #1565c0; font-style: italic; margin-bottom: 8px; }
    .video-url { font-size: 11px; color: #555; margin-bottom: 28px; word-break: break-all; }
    .video-url a { color: #1a73e8; text-decoration: none; }
    .video-url a:hover { text-decoration: underline; }
    .segment { padding: 10px 0; border-bottom: 1px solid #21262d; }
    .segment:last-child { border-bottom: none; }
    .seg-origine { font-size: 14px; font-weight: 500; }
    .seg-traduit { font-size: 14px; color: #1565c0; font-weight: 500; font-style: italic; margin-top: 3px; padding-left: 56px; }
    .ts { display: inline-block; min-width: 48px; color: #555; font-size: 11px; font-weight: 700; margin-right: 8px; font-family: monospace; }
    .stats { font-size: 11px; color: #444; margin-bottom: 20px; }
  </style>
</head>
<body>
  <h1>${esc(data.title)}</h1>
  ${data.titleFr ? `<div class="title-fr">${esc(data.titleFr)}</div>` : ''}
  <div class="video-url"><a href="${esc(data.videoUrl)}" target="_blank">${esc(data.videoUrl)}</a></div>
  <div class="stats">${data.segments.length} segment(s) · généré le ${new Date().toLocaleString('fr-FR')}</div>
  <div class="segments">
${segRows}
  </div>
</body>
</html>`;

    // Déclencher le téléchargement
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    const safeTitle = data.title.replace(/[^a-z0-9\-_àâéèêëîïôùûüç ]/gi, '').trim().slice(0, 60) || 'transcript';
    a.href     = url;
    a.download = safeTitle + '.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    setStatus(`✅ ${data.segments.length} segments exportés`, 'done');
    addLog('done', `⬇️ Fichier téléchargé : <strong>${esc(safeTitle)}.html</strong>`);

  } catch (err) {
    setStatus('❌ ' + err.message, 'error');
    addLog('error', 'Erreur export : ' + err.message);
  }
});

// ── Init ─────────────────────────────────────────────────────
loadSettings();
