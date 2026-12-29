# hitzone-hplp
Migrated from Cloudflare Pages direct-upload project `hitzone-hplp` (2026-12-29).
PNGs are stored as `*.png.b64` (GitHub connector cannot push binary);
Cloudflare Pages build command decodes them: `for f in $(find . -name '*.b64'); do base64 -d "$f" > "${f%.b64}"; done`
Note: `icons/usr/kiba.png` was already broken on the old site (SPA fallback HTML, not a PNG), so it is not included.
