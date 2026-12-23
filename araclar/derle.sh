#!/bin/sh
# Araçları tek dosyada toplar (Apify yalnız kendi klasörünü görür). Değişiklikten sonra çalıştır.
cd "$(dirname "$0")/.." && for a in iletisim profil; do npx --yes esbuild@0.25 araclar/$a/src/main.mjs --bundle --platform=node --target=node22 --format=esm --external:apify --outfile=araclar/$a/dist/main.mjs --log-level=warning || exit 1; done
