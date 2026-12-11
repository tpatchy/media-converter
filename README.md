# Media Converter

Convert audio and video on your own computer — formats, resolution (4K to 240p), frame rate, H.264/H.265,
rotate/flip, mono/stereo/5.1, sample rate, bitrate, volume, loudness, trim, and which language audio track
and subtitles to keep (as a track, or burned into the picture).

The same interface (`ui/index.html`) runs three ways:

| Version | Where | Engine | Speed |
|---|---|---|---|
| Desktop app (Mac `.dmg`, Windows `Setup.exe`) | `main.js`, `preload.js` | Native FFmpeg bundled inside the app | Full speed |
| Web page | `ui/index.html` + `web/` | FFmpeg in WebAssembly, in the browser | Slower; no H.265 or burned-in subtitles |
| Claude artifact | claude.ai | Same as web | Same as web |

## Try it on your own computer
1. Install Node.js 22 or newer from https://nodejs.org
2. In this folder: `npm install` then `npm start`

## Build the installers
- **On GitHub (recommended — builds both Mac and Windows):** push this folder to a GitHub repository, open the
  **Actions** tab → **Build desktop apps** → **Run workflow**. When it finishes, download the `.dmg` and
  `Setup.exe` from the run's *Artifacts* section. Push a tag like `v1.0.0` to also create a public Release page.
- **On a Mac:** `npm install` then `npm run dist:mac` (Apple Silicon) or `npm_config_arch=x64 npm install && npx electron-builder --mac --x64` (Intel)
- **On Windows:** `npm install` then `npm run dist:win`

Files appear in `dist/`.

### Unsigned builds
Until you add signing certificates (see the distribution guide), people opening the app see a warning:
- **Mac:** open the app once, then System Settings → Privacy & Security → scroll down → **Open Anyway**.
- **Windows:** on the blue "Windows protected your PC" screen click **More info → Run anyway**.

### Signing secrets (optional, add in GitHub → Settings → Secrets and variables → Actions)
| Secret | What it is |
|---|---|
| `MAC_CERT_P12_BASE64`, `MAC_CERT_PASSWORD` | Your "Developer ID Application" certificate exported as .p12, base64-encoded |
| `APPLE_ID`, `APPLE_APP_SPECIFIC_PASSWORD`, `APPLE_TEAM_ID` | For notarisation |
| `WIN_CERT_PFX_BASE64`, `WIN_CERT_PASSWORD` | A Windows code-signing certificate (.pfx), base64-encoded |

### Microsoft Store package
Add repository **variables** `MS_IDENTITY_NAME`, `MS_PUBLISHER`, `MS_PUBLISHER_DISPLAY_NAME` (copy them exactly
from Partner Center → your app → Product identity), then run the workflow with **"Also build the Microsoft Store
package"** ticked. Upload the `.appx` from the artifacts to Partner Center.

## Put the web version online
Repository Settings → Pages → Source: **GitHub Actions**. The **Publish web version** workflow then publishes it at
`https://tpatchy.github.io/media-converter/`.

## Licence
GPL-3.0-or-later. Bundled FFmpeg is GPL — see THIRD_PARTY_NOTICES.md. Keep the source public (e.g. this repository)
when you share the app.
