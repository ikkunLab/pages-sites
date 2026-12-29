# logo
Migrated from Cloudflare Pages direct-upload project `logo` (2026-12-29).
PNG is stored as `logo.png.b64` (GitHub connector cannot push binary);
Cloudflare Pages build command decodes it: `for f in $(find . -name '*.b64'); do base64 -d "$f" > "${f%.b64}"; done`
