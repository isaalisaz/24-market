#!/bin/bash
# يوقّع التطبيقات بمفاتيحكم المحفوظة بـ GitHub Secrets: MARKET_PEM لـ 24 ماركت، وGHALLA_PEM لباقي المحلات.
# نفس المفتاح لازم يبقى للأبد، وإلا الزبون ما يقدر يحدّث تطبيقه.
set -euo pipefail
cd "$(dirname "$0")/.."; BT=$(ls -d $ANDROID_HOME/build-tools/3[4-6].* | sort -V | tail -1); K=$(mktemp -d); trap 'rm -rf $K' EXIT; mkdir -p signed
for id in 24-market $(ls shops); do
  [ -f out/$id.apk ] || continue
  if [ $id = 24-market ]; then pem=${MARKET_PEM:-}; v=$(grep -o 'versionName="[^"]*"' android/AndroidManifest.xml | cut -d'"' -f2)
  else pem=${GHALLA_PEM:-}; v=$(python3 -c "import json;print(json.load(open('shops/$id/shop.json'))['versionName'])"); fi
  if [ -z "$pem" ]; then echo "بدون توقيع: $id (المفتاح مو مضاف بـ Secrets)"; continue; fi
  printf '%s\n' "$pem" | tr -d '\r' > $K/k.pem
  openssl pkcs8 -topk8 -nocrypt -in $K/k.pem -outform DER -out $K/k.pk8; openssl x509 -in $K/k.pem -out $K/c.pem
  $BT/apksigner sign --key $K/k.pk8 --cert $K/c.pem --v3-signing-enabled false --v4-signing-enabled false --out signed/$id-$v.apk out/$id.apk
  $BT/apksigner verify --print-certs signed/$id-$v.apk | grep -m1 SHA-256; echo "جاهز: $id-$v.apk"
done
