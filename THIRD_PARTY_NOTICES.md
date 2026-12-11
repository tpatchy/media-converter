# Third-party software in Media Converter

Media Converter is free software under the GNU General Public License v3 (or later). See LICENSE.

## FFmpeg
The desktop apps include a copy of the FFmpeg program (https://ffmpeg.org), and the web version includes
FFmpeg compiled to WebAssembly (ffmpeg.wasm, https://github.com/ffmpegwasm/ffmpeg.wasm).
These builds include GPL components (x264, x265), so the FFmpeg binaries are distributed under the GNU GPL.
FFmpeg source code: https://ffmpeg.org/download.html
- macOS binaries: built by osxexperts.net / via the ffmpeg-static project (https://github.com/eugeneware/ffmpeg-static)
- Windows binaries: built by gyan.dev (https://www.gyan.dev/ffmpeg/builds/) via ffmpeg-static
- Exact versions and build settings are listed in node_modules/ffmpeg-static/ffmpeg.README after `npm install`.

## Electron
Electron (https://www.electronjs.org) — MIT License. Chromium and its components are under their own
open-source licences, listed in the LICENSES.chromium.html file shipped with every Electron app.

## Fonts
The interface loads the Archivo typeface from Google Fonts when online (SIL Open Font License 1.1);
otherwise it uses the computer's system font.
