# Stage Draw (舞台抽獎)

[Open Stage Draw (Beta)](https://peterkuo.github.io/stage-draw/) · [App directory](https://peterkuo.github.io/webApps/)

A zero-ad, fully offline stage raffle / lucky draw web app designed for projectors, tablets, and phones. Currently released as **`v001 · Beta`**.

## Features
- **Zero-ad offline stage**: Paste a line-separated participant list and start drawing immediately—no login, no ads, no network dependency.
- **No-repeat acrylic box metaphor**: Drawn names are automatically removed from the remaining pool, with a live remaining count and progress bar.
- **Absentee redraw**: Mark an absent winner as void (strikethrough preserved in history for transparency) and draw a replacement immediately.
- **Batch draw & optional prize label**: Draw 1, 2, 3, or 5 winners per round with an optional current prize title.
- **Auto-save & one-click copy**: Pool, settings, and draw history persist in `localStorage` across reloads, with one-click plain-text copy.
- **Projector & mobile friendly**: Clean Muji-inspired warm paper theme plus an optional Dark Stage mode, optional Web Audio chime (muted by default), keyboard `Space`/`Enter` draw, collapsible desktop history sidebar, and fullscreen toggle.
- **Portable single-file HTML**: Press `Ctrl+S` (`⌘S` on macOS) or use the `?` dialog to download a standalone offline `stage-draw.html`.

## Platforms & Offline Scope
- Designed for modern mobile, tablet, and desktop browsers (portrait mobile-first layout and widescreen projector stage layout).
- After an online visit, the service worker caches the app locally for offline use. Browser tabs check for updates automatically on open/reload; installed Home Screen copies update manually via **? → Check for updates and install**. Downloaded single-file HTML snapshots remain fixed at their saved version.

## Add to Home Screen
- **iPhone / iPad (Safari)**: Tap Share → Add to Home Screen → Add.
- **Android (Chrome)**: Open the ⋮ menu → Install / Add to Home screen.

## Languages & Beta Limitations
- In this Beta release (`v001 · Beta`), the main stage interface is in Traditional Chinese; the Help (`?`) update/install controls and version history support 18 languages. Full 18-language stage UI translation and multi-device real-hardware polishing are planned before removing the Beta label.
- Intentionally omitted: cloud sync, login, weighted odds, 3D wheels/BGM, `.xlsx` parsing dependencies, URL-embedded participant lists, and Siri shortcuts.

## Privacy
All participant lists and draw records stay strictly in your browser's `localStorage`. No names or draw results are ever uploaded.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/stage-draw/` with a fixed title and random cache buster, excluding URL parameters, fragments, user input, and draw actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Local Development
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## Author & License
I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) © 2026 TaiOne · [Rights](docs/RIGHTS.md) · [Handoff](docs/HANDOFF.md)
