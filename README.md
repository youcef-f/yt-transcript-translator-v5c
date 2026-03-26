# 🇫🇷 YouTube Transcript Translator — Plugin Chrome

Traduit automatiquement les transcriptions YouTube **Anglais → Français**,
en injectant la traduction **juste sous chaque ligne** originale.

---

## 📦 Installation (mode développeur)

1. **Décompressez** l'archive dans un dossier permanent (ex. `C:\plugins\yt-translator`)
2. Ouvrez Chrome et allez sur `chrome://extensions`
3. Activez le **Mode développeur** (coin supérieur droit)
4. Cliquez sur **"Charger l'extension non empaquetée"**
5. Sélectionnez le dossier du plugin
6. L'icône 🔵 **F** apparaît dans la barre d'extensions ✅

---

## 🚀 Utilisation

1. Ouvrez une **vidéo YouTube** en anglais
2. Cliquez sur **`···`** (plus d'options, sous la vidéo)
3. Sélectionnez **"Ouvrir la transcription"**
4. Cliquez sur l'icône du plugin **→ bouton "Traduire"**
5. Les traductions apparaissent en **bleu italique** sous chaque segment ✅

---

## 🗂 Structure des fichiers

```
yt-transcript-translator/
├── manifest.json       ← Configuration du plugin (MV3)
├── content.js          ← Logique de traduction injectée dans YouTube
├── styles.css          ← Style des blocs de traduction
├── popup.html          ← Interface du bouton popup
├── popup.js            ← Logique du popup
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```

---

## ⚙️ Comment ça marche

- **Sélecteurs CSS** couvrant toutes les structures connues du panneau de transcription YouTube (y compris `transcript-segment-view-model span`)
- **Google Translate API** publique (gratuite, aucune clé requise)
- Traitement par **lots de 5** segments pour éviter le rate-limiting
- **MutationObserver** : traduit automatiquement les nouveaux segments au scroll
- Bouton **"Effacer"** pour supprimer toutes les traductions

---

## 🛠 Dépannage

| Problème | Solution |
|---|---|
| "Aucun segment trouvé" | Ouvrez d'abord la transcription (bouton ··· > Ouvrir la transcription) |
| Traductions manquantes | Rechargez la page et réessayez |
| Erreur de traduction | Vérifiez votre connexion internet |

---

*Traduction via Google Translate (API publique) — aucune clé requise*
