// ============================================================
//  YouTube Transcript Translator — content.js  v5f
//  - Couleur texte traduit actif indépendante (activeTranslationColor)
//  - Répétition via video.timeupdate, armée immédiatement dans startRepeat()
//  - Option largeur #secondary (setSecondaryWidth)
// ============================================================

// ─────────────────────────────────────────────────────────────
//  GUARD — actif uniquement sur les pages /watch?v=
// ─────────────────────────────────────────────────────────────
function isWatchPage() {
  return window.location.pathname === '/watch' && window.location.search.includes('v=');
}

// Fonction de restauration complète — remet tout à zéro
function restoreAllCSS() {
  // Styles dynamiques du plugin
  if (_styleEl) { _styleEl.remove(); _styleEl = null; }

  // Layout #primary / #secondary
  if (_layoutTimer)    { clearInterval(_layoutTimer);    _layoutTimer    = null; }
  if (_layoutObserver) { _layoutObserver.disconnect();   _layoutObserver = null; }
  const primary   = document.querySelector('#primary');
  const secondary = document.querySelector('#secondary');
  if (primary)   primary.style.removeProperty('width');
  if (secondary) secondary.style.removeProperty('width');

  // Masquage éléments
  if (_hideElementsTimer)    { clearInterval(_hideElementsTimer);    _hideElementsTimer    = null; }
  if (_hideElementsObserver) { _hideElementsObserver.disconnect();   _hideElementsObserver = null; }
  _hideElementsIds.forEach(id => {
    const el = document.getElementById(id);
    if (el) el.style.removeProperty('display');
  });

  // #primary visibility
  if (_primaryTimer)    { clearInterval(_primaryTimer);    _primaryTimer    = null; }
  if (_primaryObserver) { _primaryObserver.disconnect();   _primaryObserver = null; }
  if (primary)   primary.style.removeProperty('display');

  // Traductions
  stopActiveObserver();
  removeTranslations();
  removeTitleTranslation();
}

const TRANSLATED_ATTR   = 'data-yt-translated';
const TRANSLATION_CLASS = 'yt-translation-fr';
const ACTIVE_CLASS      = 'yt-segment-active';
const ACTIVE_TR_CLASS   = 'yt-segment-active-tr';

const SEGMENT_SELECTORS = [
  'ytd-transcript-segment-renderer #snippet yt-formatted-string',
  'ytd-transcript-segment-renderer .segment-text',
  'ytd-transcript-body-renderer ytd-transcript-segment-renderer',
  'transcript-segment-view-model span',
  '#contents > div macro-markers-panel-item-view-model timeline-item-view-model div transcript-segment-view-model span',
  'macro-markers-panel-item-view-model transcript-segment-view-model span',
  '[class*="transcript"] [class*="segment"]',
  'ytd-transcript-segment-renderer'
];

// ── Paramètres par défaut ────────────────────────────────────
let _settings = {
  inactiveOriginalSize:     100,
  inactiveTranslationSize:  90,
  activeColor:              '#6d1a36',
  activeTranslationColor:   '#7b2d00',
  activeOriginalSize:       200,
  activeTranslationSize:    170,
  repeatCount:              1,
  segmentCount:             1,
  repeatDelay:              1000,
  layoutEnabled:            true,
  layoutPrimary:            25,
  layoutSecondary:          70,
  hideElementsEnabled:      true,
  hideElementsIds:          'header,companion',
  hideElementsInterval:     2,
  primaryVisible:           true,
};

let _observerPaused = false;

// ─────────────────────────────────────────────────────────────
//  STYLES DYNAMIQUES
// ─────────────────────────────────────────────────────────────
let _styleEl = null;
function applyStyles() {
  if (!_styleEl) {
    _styleEl = document.createElement('style');
    _styleEl.id = 'yt-translator-dynamic';
    document.head.appendChild(_styleEl);
  }
  const {
    inactiveOriginalSize, inactiveTranslationSize,
    activeColor, activeTranslationColor,
    activeOriginalSize, activeTranslationSize,
  } = _settings;
  _styleEl.textContent = `
    /* ── Segments INACTIFS — original ── */
    ytd-transcript-segment-renderer #snippet yt-formatted-string:not(.${ACTIVE_CLASS}),
    ytd-transcript-segment-renderer .segment-text:not(.${ACTIVE_CLASS}),
    transcript-segment-view-model span:not(.${TRANSLATION_CLASS}):not(.${ACTIVE_CLASS}) {
      font-size: ${inactiveOriginalSize}% !important;
    }
    /* ── Segments INACTIFS — traduction ── */
    .${TRANSLATION_CLASS}:not(.${ACTIVE_TR_CLASS}) {
      font-size: ${inactiveTranslationSize}% !important;
    }
    /* ── Segment ACTIF — original ── */
    .${ACTIVE_CLASS} {
      color: ${activeColor} !important;
      font-size: ${activeOriginalSize}% !important;
      font-weight: 600 !important;
    }
    /* ── Segment ACTIF — traduction ── */
    .${ACTIVE_TR_CLASS} {
      color: ${activeTranslationColor} !important;
      font-size: ${activeTranslationSize}% !important;
      border-left-color: ${activeTranslationColor} !important;
      background: ${activeTranslationColor}18 !important;
      font-weight: 600 !important;
    }
  `;
}

// ─────────────────────────────────────────────────────────────
//  DISPOSITION #primary / #secondary
//  Double mécanisme : setInterval + MutationObserver
//  pour résister aux recrétions DOM de YouTube (SPA).
// ─────────────────────────────────────────────────────────────
let _layoutTimer    = null;
let _layoutObserver = null;

function _applyLayoutOnce() {
  const primary   = document.querySelector('#primary');
  const secondary = document.querySelector('#secondary');

  if (!_settings.layoutEnabled) {
    if (primary)   primary.style.removeProperty('width');
    if (secondary) secondary.style.removeProperty('width');
    return;
  }

  const screenW    = window.screen.width;
  const margin     = Math.round(screenW * 0.01);
  const gap        = Math.round(screenW * 0.01);
  const available  = screenW - margin * 2 - gap;
  const total      = _settings.layoutPrimary + _settings.layoutSecondary;
  const wPrimary   = Math.round(available * _settings.layoutPrimary  / total);
  const wSecondary = Math.round(available * _settings.layoutSecondary / total);

  if (primary)   primary.style.setProperty('width',   wPrimary   + 'px', 'important');
  if (secondary) secondary.style.setProperty('width', wSecondary + 'px', 'important');
}

function applyLayout() {
  // Stopper les mécanismes précédents
  if (_layoutTimer)    { clearInterval(_layoutTimer);    _layoutTimer    = null; }
  if (_layoutObserver) { _layoutObserver.disconnect();   _layoutObserver = null; }

  // Appliquer immédiatement
  _applyLayoutOnce();

  if (!_settings.layoutEnabled) return;

  // setInterval toutes les 2 secondes (filet de sécurité)
  _layoutTimer = setInterval(_applyLayoutOnce, 2000);

  // MutationObserver : réapplique instantanément si YouTube recrée #primary/#secondary
  _layoutObserver = new MutationObserver(() => {
    _applyLayoutOnce();
  });
  _layoutObserver.observe(document.body, {
    childList: true,
    subtree:   true,
    attributeFilter: ['id', 'style', 'class'],
    attributes: true,
  });
}


// ─────────────────────────────────────────────────────────────
//  MASQUAGE / AFFICHAGE #primary
// ─────────────────────────────────────────────────────────────
let _primaryTimer    = null;
let _primaryObserver = null;

function _applyPrimaryVisibility() {
  const el = document.querySelector('#primary');
  if (!el) return;
  if (_settings.primaryVisible === false) {
    el.style.setProperty('display', 'none', 'important');
  } else {
    el.style.removeProperty('display');
  }
}

function applyPrimaryVisible() {
  if (_primaryTimer)    { clearInterval(_primaryTimer);    _primaryTimer    = null; }
  if (_primaryObserver) { _primaryObserver.disconnect();   _primaryObserver = null; }

  _applyPrimaryVisibility();

  if (_settings.primaryVisible === false) {
    // Maintenir le masquage avec timer + observer
    _primaryTimer = setInterval(_applyPrimaryVisibility, 2000);
    _primaryObserver = new MutationObserver(_applyPrimaryVisibility);
    _primaryObserver.observe(document.body, {
      childList: true, subtree: true,
      attributes: true, attributeFilter: ['id', 'style'],
    });
  }
}

// ─────────────────────────────────────────────────────────────
//  MASQUAGE D'ÉLÉMENTS PAR LISTE D'IDS
//
//  Double mécanisme :
//  1. setInterval toutes les N secondes (filet de sécurité)
//  2. MutationObserver sur document.body : réagit immédiatement
//     quand YouTube recrée un élément masqué (navigation SPA)
// ─────────────────────────────────────────────────────────────
let _hideElementsTimer    = null;
let _hideElementsObserver = null;
let _hideElementsIds      = []; // cache de la liste courante

function _tryHideAll() {
  if (!_settings.hideElementsEnabled || _hideElementsIds.length === 0) return;
  _hideElementsIds.forEach(id => {
    const el = document.getElementById(id);
    if (el && el.style.display !== 'none') {
      el.style.setProperty('display', 'none', 'important');
    }
  });
}

function applyHideElements() {
  // Stopper les mécanismes précédents
  if (_hideElementsTimer)    { clearInterval(_hideElementsTimer);    _hideElementsTimer    = null; }
  if (_hideElementsObserver) { _hideElementsObserver.disconnect();   _hideElementsObserver = null; }

  // Parser la liste d'IDs
  _hideElementsIds = (_settings.hideElementsIds || 'header,companion')
    .split(/[\s,]+/)
    .map(s => s.trim().replace(/^#/, ''))
    .filter(Boolean);

  // Restaurer si désactivé
  if (!_settings.hideElementsEnabled || _hideElementsIds.length === 0) {
    _hideElementsIds.forEach(id => {
      const el = document.getElementById(id);
      if (el) el.style.removeProperty('display');
    });
    _hideElementsIds = [];
    return;
  }

  const ms = Math.max(500, (_settings.hideElementsInterval || 2) * 1000);

  // 1. Masquer immédiatement + setInterval
  _tryHideAll();
  _hideElementsTimer = setInterval(_tryHideAll, ms);

  // 2. MutationObserver : masque instantanément tout nouvel élément
  //    qui correspond à un ID de la liste
  _hideElementsObserver = new MutationObserver(() => {
    _tryHideAll();
  });
  _hideElementsObserver.observe(document.body, {
    childList: true,
    subtree:   true,
    attributes: true,
    attributeFilter: ['id', 'style'],
  });
}
function sendProgress(data) {
  try { chrome.runtime.sendMessage({ action: 'progress', ...data }); }
  catch (_) {}
}


// ─────────────────────────────────────────────────────────────
//  DÉTECTION AUTOMATIQUE DE LA LANGUE DU TRANSCRIPT
//
//  Cascade (sans DOM) :
//  1. ytInitialData.captions.captionTracks — le plus fiable
//  2. Google Translate /detect sur les 5 premiers segments
//  Défaut : en → fr
// ─────────────────────────────────────────────────────────────
let _srcLang = 'en'; // langue source détectée
let _tgtLang = 'fr'; // langue cible

async function detectTranscriptLang() {
  // ── 1. ytInitialData.captionTracks ────────────────────────
  try {
    const tracks = window.ytInitialData
      ?.captions?.playerCaptionsTracklistRenderer?.captionTracks;
    if (tracks?.length > 0) {
      // Chercher la piste manuelle (non ASR) en priorité, puis la première
      const track = tracks.find(t => t.kind !== 'asr') || tracks[0];
      const lang  = track?.languageCode?.slice(0, 2).toLowerCase();
      if (lang && /^[a-z]{2}$/.test(lang)) {
        _srcLang = lang;
        _tgtLang = (lang === 'fr') ? 'en' : 'fr';
        // Notifier le popup
        try { chrome.runtime.sendMessage({ action: 'detectedLang', src: _srcLang, tgt: _tgtLang }); } catch (_) {}
        return;
      }
    }
  } catch (_) {}

  // ── 2. Google Translate /detect sur les 5 premiers segments ─
  try {
    const segments = findSegments();
    const sample = segments.slice(0, 5).map(el => el.innerText?.trim()).join(' ').slice(0, 200);
    if (sample) {
      const url  = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=en&dt=t&q=' + encodeURIComponent(sample);
      const resp = await fetch(url);
      const data = await resp.json();
      const detected = data[2]?.slice(0, 2).toLowerCase();
      if (detected && /^[a-z]{2}$/.test(detected)) {
        _srcLang = detected;
        _tgtLang = (detected === 'fr') ? 'en' : 'fr';
        try { chrome.runtime.sendMessage({ action: 'detectedLang', src: _srcLang, tgt: _tgtLang }); } catch (_) {}
        return;
      }
    }
  } catch (_) {}

  // Défaut
  _srcLang = 'en';
  _tgtLang = 'fr';
  try { chrome.runtime.sendMessage({ action: 'detectedLang', src: _srcLang, tgt: _tgtLang }); } catch (_) {}
}

// Séparateur unique non-ambigu — Google Translate le laisse intact
// car ce n'est pas du texte naturel. On s'en sert pour découper
// la réponse et extraire uniquement la traduction du segment central.
const CTX_SEP = ' ||| ';

// Envoie le texte au background pour traduction.
// Si prev/next sont fournis, on envoie les 3 segments concaténés
// avec CTX_SEP, puis on extrait la partie centrale de la réponse.
async function translateText(text, prev = '', next = '', retries = 3) {
  for (let i = 0; i < retries; i++) {
    try {
      // Construction du texte à soumettre avec contexte
      const hasPrev = prev.trim().length > 0;
      const hasNext = next.trim().length > 0;

      let query = text;
      let partIndex = 0; // index de la partie centrale dans la réponse découpée

      if (hasPrev || hasNext) {
        const parts = [];
        if (hasPrev) { parts.push(prev.trim()); partIndex++; }
        parts.push(text);
        if (hasNext) parts.push(next.trim());
        query = parts.join(CTX_SEP);
      }

      const r = await chrome.runtime.sendMessage({ action: 'translateText', text: query, sl: _srcLang, tl: _tgtLang });
      if (!r?.ok) throw new Error(r?.error || 'Réponse invalide');

      // Si on a envoyé un contexte, extraire uniquement la partie centrale
      if (hasPrev || hasNext) {
        const translated = r.translated;
        // Google Translate peut légèrement reformater le séparateur —
        // on normalise les espaces autour des pipes avant de couper
        const normalized = translated.replace(/\s*\|\|\|\s*/g, CTX_SEP);
        const parts = normalized.split(CTX_SEP);
        // partIndex pointe sur la partie centrale
        const center = (parts[partIndex] || parts[0] || translated).trim();
        return center;
      }

      return r.translated;
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise(r => setTimeout(r, 600 * (i + 1)));
    }
  }
}

function findSegments() {
  const found = new Set();
  for (const sel of SEGMENT_SELECTORS) {
    document.querySelectorAll(sel).forEach(el => {
      if (!el.classList.contains(TRANSLATION_CLASS)) found.add(el);
    });
  }
  return [...found];
}

// translateSegment reçoit maintenant les textes voisins optionnels
async function translateSegment(el, index, total, prevText = '', nextText = '') {
  if (el.hasAttribute(TRANSLATED_ATTR)) return { status: 'skipped' };
  const originalText = el.innerText?.trim();
  if (!originalText || originalText.length < 2) return { status: 'skipped' };

  el.setAttribute(TRANSLATED_ATTR, 'pending');
  sendProgress({ phase: 'segment', index, total,
    text: originalText.slice(0, 60) + (originalText.length > 60 ? '…' : ''),
    segStatus: 'pending' });

  _observerPaused = true;
  const loader = document.createElement('span');
  loader.className = `${TRANSLATION_CLASS} ${TRANSLATION_CLASS}--loading`;
  loader.textContent = '⏳ traduction…';
  el.insertAdjacentElement('afterend', loader);
  _observerPaused = false;

  try {
    // Passer le contexte voisin pour une meilleure traduction
    const translated = await translateText(originalText, prevText, nextText);
    _observerPaused = true;
    loader.className   = TRANSLATION_CLASS;
    loader.textContent = translated;
    _observerPaused = false;
    el.setAttribute(TRANSLATED_ATTR, 'done');
    sendProgress({ phase: 'segment', index, total,
      text: originalText.slice(0, 60), translated: translated.slice(0, 60),
      segStatus: 'done' });
    return { status: 'done' };
  } catch (err) {
    _observerPaused = true;
    loader.className   = `${TRANSLATION_CLASS} ${TRANSLATION_CLASS}--error`;
    loader.textContent = '⚠️ Erreur';
    _observerPaused = false;
    el.setAttribute(TRANSLATED_ATTR, 'error');
    sendProgress({ phase: 'segment', index, total,
      text: originalText.slice(0, 60), segStatus: 'error', error: err.message });
    return { status: 'error' };
  }
}

// ─────────────────────────────────────────────────────────────
//  TRADUCTION — tous les segments au lancement
// ─────────────────────────────────────────────────────────────

let _translateGenKey = 0;

async function translateAll() {
  const myGen = ++_translateGenKey;

  const allSegments = findSegments();
  const pending     = allSegments.filter(el => !el.hasAttribute(TRANSLATED_ATTR));
  if (pending.length === 0) { sendProgress({ phase: 'empty' }); return { ok: false }; }

  const total = pending.length;
  sendProgress({ phase: 'start', total });

  let done = 0, errors = 0;

  for (let i = 0; i < total; i++) {
    if (myGen !== _translateGenKey) return { ok: false }; // annulé

    const el       = pending[i];
    const allIdx   = allSegments.indexOf(el);
    const prevText = allIdx > 0                    ? (allSegments[allIdx-1]?.innerText?.trim() || '') : '';
    const nextText = allIdx < allSegments.length-1 ? (allSegments[allIdx+1]?.innerText?.trim() || '') : '';

    const r = await translateSegment(el, i, total, prevText, nextText);
    if (r.status === 'done')  done++;
    if (r.status === 'error') errors++;

    sendProgress({ phase: 'batch', done, errors, total,
      pct: Math.round(((i + 1) / total) * 100) });
  }

  if (myGen === _translateGenKey) {
    sendProgress({ phase: 'done', done, errors, total });
  }
  return { ok: true };
}


// ─────────────────────────────────────────────────────────────
//  TRADUCTION DU TITRE DE LA VIDÉO
// ─────────────────────────────────────────────────────────────
const TITLE_TRANSLATION_ID = 'yt-title-translation-fr';

async function translateTitle() {
  const titleEl = document.querySelector('#title > h1 > yt-formatted-string');
  if (!titleEl) return;

  // Supprimer l'ancien titre traduit s'il existe
  const existing = document.getElementById(TITLE_TRANSLATION_ID);
  if (existing) existing.remove();

  const originalText = titleEl.innerText?.trim();
  if (!originalText || originalText.length < 2) return;

  try {
    const translated = await translateText(originalText);
    if (!translated) return;

    // Créer le bloc de traduction sous le titre
    const trEl = document.createElement('div');
    trEl.id        = TITLE_TRANSLATION_ID;
    trEl.className = 'yt-title-fr';
    trEl.textContent = translated;
    trEl.style.cssText = 'display:block; margin-top:6px; font-size:20px !important; font-weight:700; line-height:28px; font-style:normal; color:#1565c0 !important;';

    // Insérer après la balise h1 parente
    const h1 = titleEl.closest('h1') || titleEl;
    h1.insertAdjacentElement('afterend', trEl);
  } catch (_) {}
}

function removeTitleTranslation() {
  const el = document.getElementById(TITLE_TRANSLATION_ID);
  if (el) el.remove();
}

function removeTranslations() {
  _translateGenKey++;           // annule toute traduction en cours
  _observerPaused = true;
  document.querySelectorAll('.' + TRANSLATION_CLASS).forEach(el => el.remove());
  document.querySelectorAll('[' + TRANSLATED_ATTR + ']').forEach(el => el.removeAttribute(TRANSLATED_ATTR));
  document.querySelectorAll('.' + ACTIVE_CLASS).forEach(el => el.classList.remove(ACTIVE_CLASS));
  document.querySelectorAll('.' + ACTIVE_TR_CLASS).forEach(el => el.classList.remove(ACTIVE_TR_CLASS));
  _prevHighlightedContainer = null;
  _observerPaused = false;
  removeTitleTranslation();
}

// ─────────────────────────────────────────────────────────────
//  UTILITAIRES SEGMENTS
// ─────────────────────────────────────────────────────────────
function getSegmentStartSeconds(containerEl) {
  if (!containerEl) return null;
  const tsDiv = containerEl.querySelector(
    '.ytwTranscriptSegmentViewModelTimestamp[aria-hidden="true"]'
  );
  if (tsDiv) {
    const parts = tsDiv.textContent.trim().split(':').map(Number);
    if (parts.length === 2 && parts.every(p => !isNaN(p)))
      return parts[0] * 60 + parts[1];
    if (parts.length === 3 && parts.every(p => !isNaN(p)))
      return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  const ms = parseInt(
    containerEl.getAttribute('start-time-ms') ||
    containerEl.closest('[start-time-ms]')?.getAttribute('start-time-ms') || 'NaN'
  );
  if (!isNaN(ms)) return ms / 1000;
  return null;
}

function getAllSegmentContainers() {
  const newUI = [...document.querySelectorAll('macro-markers-panel-item-view-model')];
  if (newUI.length > 0) return newUI;
  return [...document.querySelectorAll('ytd-transcript-segment-renderer')];
}

function findActiveContainer() {
  return (
    document.querySelector('macro-markers-panel-item-view-model.is-active') ||
    document.querySelector('ytd-transcript-segment-renderer[active]') ||
    null
  );
}

function findTextSpanInContainer(container) {
  if (!container) return null;
  return (
    container.querySelector('transcript-segment-view-model span:not(.' + TRANSLATION_CLASS + ')') ||
    container.querySelector('#snippet yt-formatted-string, .segment-text') ||
    null
  );
}

function getVideoEl() { return document.querySelector('video'); }

// ─────────────────────────────────────────────────────────────
//  SCROLL vers le segment actif
//  On laisse YouTube faire son positionnement natif puis on
//  décale le scroller de 10% de sa hauteur vers le bas.
// ─────────────────────────────────────────────────────────────
function findScrollContainer(el) {
  if (!el) return null;
  let node = el.parentElement;
  while (node && node !== document.body) {
    const ov = window.getComputedStyle(node).overflowY;
    if ((ov === 'scroll' || ov === 'auto') && node.scrollHeight > node.clientHeight) {
      return node;
    }
    node = node.parentElement;
  }
  return null;
}

function scrollActiveIntoView(activeContainer) {
  if (!activeContainer) return;
  try {
    activeContainer.scrollIntoView({ behavior: 'instant', block: 'nearest' });
  } catch (_) {
    activeContainer.scrollIntoView(false);
  }
}
// ─────────────────────────────────────────────────────────────
//  COULEUR — MutationObserver sur .is-active
// ─────────────────────────────────────────────────────────────
let _prevHighlightedContainer = null;

function updateHighlight() {
  const active = findActiveContainer();
  if (active === _prevHighlightedContainer) return;

  // Décolorer l'ancien
  if (_prevHighlightedContainer) {
    const oldSpan = findTextSpanInContainer(_prevHighlightedContainer);
    if (oldSpan) {
      oldSpan.classList.remove(ACTIVE_CLASS);
      const oldTr = oldSpan.nextElementSibling;
      if (oldTr?.classList.contains(TRANSLATION_CLASS))
        oldTr.classList.remove(ACTIVE_TR_CLASS);
    }
  }

  _prevHighlightedContainer = active;

  // Colorer le nouveau — classes séparées original / traduit
  if (active) {
    const span = findTextSpanInContainer(active);
    if (span) {
      span.classList.add(ACTIVE_CLASS);
      const tr = span.nextElementSibling;
      if (tr?.classList.contains(TRANSLATION_CLASS))
        tr.classList.add(ACTIVE_TR_CLASS);
    }

    // Scroll — uniquement si ce n'est pas un seek du moteur
    scrollActiveIntoView(active);
  }
}

// ─────────────────────────────────────────────────────────────
//  MOTEUR RÉPÉTITION + FENÊTRE GLISSANTE
//
//  Principe central : on prend le contrôle total de la lecture
//  via video.timeupdate. On calcule nous-mêmes les bornes de la
//  fenêtre et on effectue les seeks. L'observer MutationObserver
//  n'intervient QUE pour la couleur/scroll, plus pour déclencher
//  la répétition.
//
//  État machine :
//    _motor.anchorIdx   → index du 1er segment de la fenêtre courante
//    _motor.windowEnd   → startSec du segment (anchorIdx + N) = borne de fin
//    _motor.repeatsLeft → répétitions restantes pour cette fenêtre
//    _motor.active      → true = moteur en cours
//
//  Transitions :
//    timeupdate : currentTime >= windowEnd ?
//      → repeatsLeft > 0  : seek(anchorSec), repeatsLeft--
//      → repeatsLeft == 0 : anchorIdx++, repeatsLeft = R-1, windowEnd = suivant
//        si N=1 : on laisse YouTube avancer seul (motor.active = false jusqu'au prochain segment)
//        si N>1 : on seek vers anchorIdx+1 nous-mêmes
// ─────────────────────────────────────────────────────────────
// ─────────────────────────────────────────────────────────────
//  MOTEUR RÉPÉTITION — setTimeout + clé d'invalidation
//
//  Principe :
//    • Un seul setTimeout par cycle, posé APRÈS la durée du segment.
//    • _repKey est incrémenté à chaque nouveau segment NATUREL.
//      Tout timer dont la clé est obsolète s'annule seul.
//    • L'observer NE DÉMARRE JAMAIS le moteur pendant une répétition
//      (il compare currentTime à anchorSec pour savoir si c'est
//      un vrai nouveau segment ou un retour arrière du moteur).
//    • Pas de timeupdate, pas de cooldown, pas de seeking flag.
// ─────────────────────────────────────────────────────────────

let _repKey     = 0;    // incrémenté à chaque nouveau segment naturel
let _repTimer   = null; // handle setTimeout courant

function cancelRepeat() {
  _repKey++;            // invalide tous les timers en vol
  clearTimeout(_repTimer);
  _repTimer = null;
}

// Calcule la durée du segment en ms
// = |startSec(container[idx+1]) - startSec(container[idx])|
function segmentDurationMs(containers, idx) {
  const t0 = getSegmentStartSeconds(containers[idx]);
  const t1 = getSegmentStartSeconds(containers[idx + 1]);
  if (t0 === null || t1 === null) return _settings.repeatDelay || 3000;
  const ms = Math.abs(t1 - t0) * 1000;
  return (ms >= 300 && ms <= 30000) ? ms : (_settings.repeatDelay || 3000);
}

// Calcule la durée d'une fenêtre de N segments à partir de idx
function windowDurationMs(containers, idx, N) {
  const t0   = getSegmentStartSeconds(containers[idx]);
  const tEnd = getSegmentStartSeconds(containers[idx + N]);
  if (t0 === null) return _settings.repeatDelay || 3000;
  if (tEnd === null) {
    // Dernier groupe : sommer les durées individuelles disponibles
    let total = 0;
    for (let i = idx; i < Math.min(idx + N, containers.length - 1); i++) {
      total += segmentDurationMs(containers, i);
    }
    return total || (_settings.repeatDelay || 3000);
  }
  const ms = Math.abs(tEnd - t0) * 1000;
  return (ms >= 300 && ms <= 120000) ? ms : (_settings.repeatDelay || 3000);
}

// Démarre la répétition/fenêtre glissante pour le segment ancre
function startRepeat(anchorContainer) {
  cancelRepeat(); // invalide tout timer précédent

  const N = Math.max(1, _settings.segmentCount || 1);
  const R = Math.max(1, _settings.repeatCount  || 1);
  if (R <= 1) return; // pas de répétition

  const video = getVideoEl();
  if (!video) return;

  const containers = getAllSegmentContainers();
  const anchorIdx  = containers.indexOf(anchorContainer);
  if (anchorIdx < 0) return;

  const anchorSec = getSegmentStartSeconds(anchorContainer);
  if (anchorSec === null) return;

  // Borne de fin de fenêtre (startSec du segment anchorIdx+N)
  const windowEndSec = (() => {
    const next = containers[anchorIdx + N];
    if (next) {
      const t = getSegmentStartSeconds(next);
      if (t !== null) return t;
    }
    // Dernier groupe : utiliser la durée de la vidéo
    return isFinite(video.duration) ? video.duration : anchorSec + 999;
  })();

  // Durée de la fenêtre en ms
  const durationMs = Math.max(500, (windowEndSec - anchorSec) * 1000);

  // Mémoriser anchorSec ET windowEndSec pour l'observer
  _repeatAnchorSec  = anchorSec;
  _repeatWindowEnd  = windowEndSec;

  // Nombre de répétitions restantes (1ère lecture naturelle = faite)
  let repeatsLeft = R - 1;

  // Clé de cette session
  const myKey = ++_repKey;

  function scheduleNext() {
    if (_repKey !== myKey) return; // invalidé
    if (repeatsLeft <= 0) return;  // terminé

    _repTimer = setTimeout(() => {
      if (_repKey !== myKey) return;
      repeatsLeft--;

      // Seek vers le début de la fenêtre
      video.currentTime = anchorSec;
      video.play().catch(() => {});

      // Scroll/couleur vers le 1er segment de la fenêtre
      const anchorEl = containers[anchorIdx];
      if (anchorEl) {
        updateHighlightForContainer(anchorEl);
        scrollActiveIntoView(anchorEl);
      }

      // Replanifier la prochaine répétition
      scheduleNext();
    }, durationMs);
  }

  scheduleNext();
}

// Force la couleur active sur un conteneur donné
function updateHighlightForContainer(container) {
  if (_prevHighlightedContainer && _prevHighlightedContainer !== container) {
    const oldSpan = findTextSpanInContainer(_prevHighlightedContainer);
    if (oldSpan) {
      oldSpan.classList.remove(ACTIVE_CLASS);
      const oldTr = oldSpan.nextElementSibling;
      if (oldTr?.classList.contains(TRANSLATION_CLASS)) oldTr.classList.remove(ACTIVE_TR_CLASS);
    }
  }
  _prevHighlightedContainer = container;
  const span = findTextSpanInContainer(container);
  if (span) {
    span.classList.add(ACTIVE_CLASS);
    const tr = span.nextElementSibling;
    if (tr?.classList.contains(TRANSLATION_CLASS)) tr.classList.add(ACTIVE_TR_CLASS);
  }
}

// ─────────────────────────────────────────────────────────────
//  OBSERVER — détecte les changements de segment YouTube
//  Pour la couleur/scroll uniquement.
//  Le moteur timeupdate gère la répétition indépendamment.
// ─────────────────────────────────────────────────────────────
// anchorSec et windowEnd de la répétition en cours
// → l'observer ignore tout changement is-active dans cette plage
let _repeatAnchorSec = null;
let _repeatWindowEnd = null;
let _lastObservedContainer = null;

const activeObserver = new MutationObserver(() => {
  const active = findActiveContainer();
  if (!active) return;

  // Toujours mettre à jour couleur/scroll
  updateHighlight();

  // Même conteneur → rien de nouveau
  if (active === _lastObservedContainer) return;

  // Si une répétition est en cours, vérifier si le changement
  // vient d'un seek du moteur (retour anchorSec) OU d'un
  // avancement naturel DANS la fenêtre (ex: seg2, seg3 d'une
  // fenêtre de 3). Dans les deux cas → ignorer, laisser le
  // timer de répétition gérer.
  const video = getVideoEl();
  if (video && _repeatAnchorSec !== null && _repeatWindowEnd !== null) {
    const t = video.currentTime;
    // currentTime est dans la fenêtre → changement intra-fenêtre → ignorer
    if (t >= _repeatAnchorSec - 0.5 && t < _repeatWindowEnd) {
      return;
    }
  }

  // Vrai nouveau segment hors fenêtre
  _lastObservedContainer = active;
  _repeatAnchorSec       = null;
  _repeatWindowEnd       = null;
  startRepeat(active);
});

function startActiveObserver() {
  const candidates = [
    document.querySelector('#contents.ytd-macro-markers-list-renderer'),
    document.querySelector('ytd-macro-markers-list-renderer'),
    document.querySelector('ytd-transcript-body-renderer'),
    document.querySelector('ytd-engagement-panel-section-list-renderer'),
    document.querySelector('#panels'),
    document.body,
  ];
  const panel = candidates.find(el => el !== null);
  if (!panel) return;

  activeObserver.disconnect();
  activeObserver.observe(panel, {
    attributes:      true,
    subtree:         true,
    attributeFilter: ['class'],
  });
}

function stopActiveObserver() {
  activeObserver.disconnect();
  cancelRepeat();
  _lastObservedContainer    = null;
  _prevHighlightedContainer = null;
  _repeatAnchorSec          = null;
  _repeatWindowEnd          = null;
}

// ─────────────────────────────────────────────────────────────
//  DOMOBSERVER — nouveaux segments (scroll)
// ─────────────────────────────────────────────────────────────
let _debounce = null;
const domObserver = new MutationObserver((mutations) => {
  if (!window.__ytTranslatorActive || _observerPaused) return;
  let hasNew = false;
  for (const m of mutations) {
    for (const node of m.addedNodes) {
      if (node.nodeType === 1 && !node.classList?.contains(TRANSLATION_CLASS)) {
        hasNew = true; break;
      }
    }
    if (hasNew) break;
  }
  if (!hasNew) return;
  clearTimeout(_debounce);
  _debounce = setTimeout(() => {
    const allSegs = findSegments();
    const newSegs = allSegs.filter(el => !el.hasAttribute(TRANSLATED_ATTR));
    if (newSegs.length > 0) {
      const total = newSegs.length;
      newSegs.forEach((el, i) => {
        const idx      = allSegs.indexOf(el);
        const prevText = idx > 0             ? (allSegs[idx - 1].innerText?.trim() || '') : '';
        const nextText = idx < allSegs.length - 1 ? (allSegs[idx + 1].innerText?.trim() || '') : '';
        translateSegment(el, i, total, prevText, nextText);
      });
    }
  }, 500);
});

domObserver.observe(document.body, { childList: true, subtree: true });


// ─────────────────────────────────────────────────────────────
//  BOUTONS PLAY / PAUSE injectés dans #contents
//  Insérés avant #contents > yt-section-list-renderer > div.ytSectionListRendererHeader
// ─────────────────────────────────────────────────────────────
const YT_CONTROLS_ID = 'yt-plugin-controls';

function injectPlayPauseButtons() {
  // Déjà injecté et toujours présent → ne rien faire
  if (document.getElementById(YT_CONTROLS_ID)) return;

  // Chercher le point d'insertion
  const header = document.querySelector(
    '#contents > yt-section-list-renderer > div.ytSectionListRendererHeader'
  );
  if (!header) {
    setTimeout(injectPlayPauseButtons, 500);
    return;
  }

  const video = document.querySelector('video');

  // Conteneur
  const bar = document.createElement('div');
  bar.id = YT_CONTROLS_ID;
  bar.style.cssText = [
    'display:flex',
    'align-items:center',
    'gap:10px',
    'padding:8px 12px',
    'background:#111',
    'border-bottom:1px solid #2a2a2a',
    'position:sticky',
    'top:0',
    'z-index:999',
  ].join(';');

  // Style commun des boutons
  const btnStyle = [
    'padding:7px 18px',
    'border:none',
    'border-radius:8px',
    'font-size:14px',
    'font-weight:700',
    'cursor:pointer',
    'transition:opacity 0.15s',
  ].join(';');

  // Bouton ▶ Play
  const btnPlay = document.createElement('button');
  btnPlay.textContent = '▶ Play';
  btnPlay.style.cssText = btnStyle + ';background:#1a73e8;color:#fff;';
  btnPlay.addEventListener('click', () => {
    const v = document.querySelector('video');
    if (v) v.play().catch(() => {});
  });

  // Bouton ⏸ Pause
  const btnPause = document.createElement('button');
  btnPause.textContent = '⏸ Pause';
  btnPause.style.cssText = btnStyle + ';background:#333;color:#e8e8e8;';
  btnPause.addEventListener('click', () => {
    const v = document.querySelector('video');
    if (v) v.pause();
  });

  bar.appendChild(btnPlay);
  bar.appendChild(btnPause);

  // Insérer AVANT le header
  header.parentElement.insertBefore(bar, header);
}

function removePlayPauseButtons() {
  const el = document.getElementById(YT_CONTROLS_ID);
  if (el) el.remove();
}

// ─────────────────────────────────────────────────────────────
//  MESSAGES DEPUIS POPUP
// ─────────────────────────────────────────────────────────────
chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {

  if (msg.action === 'translate') {
    window.__ytTranslatorActive = true;
    startActiveObserver();
    detectTranscriptLang().then(() => {
      translateTitle();
      injectPlayPauseButtons();
      translateAll().then(r => sendResponse(r));
    });
    return true;
  }

  if (msg.action === 'remove') {
    window.__ytTranslatorActive = false;
    stopActiveObserver();
    removeTranslations();
    removePlayPauseButtons();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'applySettings') {
    _settings = { ..._settings, ...msg.settings };
    applyStyles();
    applyLayout();
    applyHideElements();
    applyPrimaryVisible();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'setPrimaryVisible') {
    _settings.primaryVisible = msg.visible;
    applyPrimaryVisible();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'injectControls') {
    injectPlayPauseButtons();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'injectControls') {
    injectPlayPauseButtons();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.action === 'ping') {
    sendResponse({ ok: true });
    return true;
  }
});

chrome.storage.sync.get('settings', ({ settings }) => {
  if (settings) _settings = { ..._settings, ...settings };

  if (!isWatchPage()) return; // Ne rien appliquer hors page vidéo

  applyStyles();
  applyLayout();
  applyHideElements();
  applyPrimaryVisible();
  translateTitle();
});

// Écouter la navigation SPA de YouTube (yt-navigate-finish)
// Pour restaurer les CSS si on quitte une page /watch
window.addEventListener('yt-navigate-finish', () => {
  if (!isWatchPage()) {
    restoreAllCSS();
  } else {
    // Nouvelle vidéo — réappliquer les settings
    chrome.storage.sync.get('settings', ({ settings }) => {
      if (settings) _settings = { ..._settings, ...settings };
      applyStyles();
      applyLayout();
      applyHideElements();
      applyPrimaryVisible();
      translateTitle();
    });
  }
});
