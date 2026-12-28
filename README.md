# Stage Draw (舞台抽獎)

[Open Stage Draw](https://peterkuo.github.io/stage-draw/) · [App directory](https://peterkuo.github.io/webApps/)

A zero-ad, fully offline stage raffle / lucky draw web app designed for projectors, tablets, and phones. Local build **`v006`**.

## Features
- **One host per draw**: In browsers with Web Locks, a stale tab refreshes its draw history and stops the requested action. Check the updated results before trying again. Use one tab on older browsers and keep separate offline copies independent.
- **Zero-ad offline stage**: Paste a line-separated participant list and start drawing immediately—no login, no ads, no network dependency.
- **No-repeat acrylic box metaphor**: Drawn names are automatically removed from the remaining pool, with a live remaining count and progress bar.
- **Projector-safe round settings**: Click the prize heading on stage to switch prize title and batch size (`1 / 2 / 3 / 5 / 10` or custom `1–50`) instantly without ever opening or exposing the participant list on screen.
- **Absentee redraw & undo**: Mark an absent winner as void (strikethrough preserved in history for transparency) and draw a replacement immediately, or undo an accidental fresh draw back into the pool with two-step confirmation.
- **Auto-save & clean announcement copy**: Pool, settings, and draw history persist in `localStorage` (schema-versioned with safe fallback on corrupt data), with one-click announcement copy (grouped by prize, excluding voided entries) plus optional full-log copy and Top Layer Toast feedback.
- **One-tap clean sharing (R053)**: Share button in the top bar uses the native Share Sheet when available or copies the clean public URL (`https://peterkuo.github.io/stage-draw/`) without ever exposing participant names.
- **Projector & mobile friendly**: Clean Muji-inspired warm paper theme plus WCAG AA Dark Stage mode, optional Web Audio chime (muted by default), collapsible desktop history sidebar, fullscreen toggle, and full `>= 44×44px` touch targets.
- **Keyboard shortcuts**: `Space`/`Enter` draw, `?` open Help, `Esc` close dialog, `Ctrl+S` (`⌘S` on macOS) download standalone offline `stage-draw.html`.
- **Portable single-file HTML & version history**: Download a standalone offline snapshot anytime, or browse archived releases (`v001`, …) on demand from `?`.

## Platforms & Offline Scope
- Designed for modern mobile, tablet, and desktop browsers (portrait mobile-first layout and widescreen projector stage layout).
- After an online visit, the service worker caches the app locally for offline use. Browser tabs check for updates automatically on open/reload; installed Home Screen copies update manually via **? → Check for updates and install**. Downloaded single-file HTML snapshots remain fixed at their saved version.

## Add to Home Screen
- **iPhone / iPad (Safari)**: Tap Share → Add to Home Screen → Add.
- **Android (Chrome)**: Open the ⋮ menu → Install / Add to Home screen.

## Languages & Scope
- In `v004`, the main stage interface is in Traditional Chinese; the Help (`?`) update/install controls, R053 share labels/toasts, and version history support 18 languages.
- Intentionally omitted: cloud sync, login, weighted odds, 3D wheels/BGM, `.xlsx` parsing dependencies, URL-embedded participant lists, and Siri shortcuts.

## Privacy
All participant lists and draw records stay strictly in your browser's `localStorage`. No names or draw results are ever uploaded or included in shared URLs.

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/stage-draw/` with a fixed title and random cache buster, excluding URL parameters, fragments, user input, and draw actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Local Development & CI
```powershell
node tools/icons.mjs
node tools/offline.mjs
node --test tools/verify.mjs
node tools/smoke.mjs
node tools/preview.mjs
```
GitHub Actions (`.github/workflows/verify.yml`) runs JS syntax checks, `tools/verify.mjs`, and Playwright headless smoke checks (`tools/smoke.mjs`) on every push and pull request.

## Author & License
I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) © 2026 TaiOne · [Rights](docs/RIGHTS.md) · [Handoff](docs/HANDOFF.md)
