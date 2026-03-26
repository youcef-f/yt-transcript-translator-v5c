// ============================================================
//  background.js — v4
//  1. Ouvre popup.html dans une fenêtre Chrome dédiée
//     (always-on-top, ne se ferme pas au clic extérieur)
//  2. Traduit via Google Translate (hors CSP YouTube)
//  3. Relaie les messages de progression content → popup
// ============================================================

// ── Fenêtre dédiée ───────────────────────────────────────────
let _popupWinId = null;

chrome.action.onClicked.addListener(async () => {
  // Si la fenêtre existe déjà, la mettre au premier plan
  if (_popupWinId !== null) {
    try {
      await chrome.windows.update(_popupWinId, { focused: true });
      return;
    } catch (_) {
      // La fenêtre n'existe plus
      _popupWinId = null;
    }
  }

  // Détecter la taille de l'écran pour positionner la fenêtre
  let screenW = 1920, screenH = 1080;
  try {
    const displays = await chrome.system.display.getInfo();
    if (displays?.length > 0) {
      screenW = displays[0].workArea.width  || displays[0].bounds.width;
      screenH = displays[0].workArea.height || displays[0].bounds.height;
    }
  } catch (_) {}

  // Dimensions de la fenêtre popup
  const popupW = 500;
  const popupH = Math.min(screenH - 40, 860); // jamais plus grand que l'écran

  // Positionner à droite de l'écran, bien visible
  const posLeft = Math.max(0, screenW - popupW - 20);
  const posTop  = Math.max(0, Math.round((screenH - popupH) / 2));

  // Créer une nouvelle fenêtre popup dédiée
  const win = await chrome.windows.create({
    url:     chrome.runtime.getURL('popup.html'),
    type:    'popup',
    width:   popupW,
    height:  popupH,
    top:     posTop,
    left:    posLeft,
    focused: true,
  });

  _popupWinId = win.id;
});

// Nettoyer la référence quand la fenêtre est fermée
chrome.windows.onRemoved.addListener((winId) => {
  if (winId === _popupWinId) _popupWinId = null;
});

// ── Traduction via Google Translate ─────────────────────────
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

  if (msg.action === 'translateText') {
    const sl  = msg.sl || 'en';
    const tl  = msg.tl || 'fr';
    const url =
      'https://translate.googleapis.com/translate_a/single' +
      '?client=gtx&sl=' + sl + '&tl=' + tl + '&dt=t&q=' + encodeURIComponent(msg.text);

    fetch(url)
      .then(r => r.json())
      .then(data => {
        const translated = data[0].map(chunk => chunk[0]).join('');
        sendResponse({ ok: true, translated });
      })
      .catch(err => {
        sendResponse({ ok: false, error: err.message });
      });

    return true;
  }

  // ── Relais progression content.js → popup ─────────────────
  if (msg.action === 'progress' || msg.action === 'detectedLang') {
    chrome.runtime.sendMessage(msg).catch(() => {});
    return false;
  }
});
