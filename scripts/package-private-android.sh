#!/usr/bin/env bash
# Encrypt all requested, verified signed APK/AABs for the owner's private delivery.
# Only the public X509 certificate is ever supplied to CI. Do not upload the ZIP.
set -euo pipefail
cert="$1"; out="$2"; variant="${3:-}"
root="$(cd "$(dirname "$0")/.." && pwd)"
export REQUESTED_VARIANT="$variant"
mapfile -t ids < <(cd "$root" && node -e 'const vs=require("./mobile/variants.json");const v=process.env.REQUESTED_VARIANT;if(v&&!Object.hasOwn(vs,v))process.exit(2);for(const x of (v?[vs[v]]:Object.values(vs)))console.log(x.appId)')
[ "${#ids[@]}" -gt 0 ]
version="$(cd "$root" && node -p 'require("./package.json").version')"
code="$(node -e 'const [a,b,c]=process.argv[1].split(".").map(Number);console.log(a*10000+b*100+c)' "$version")"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
[ -n "$sdk" ]
aapt="$sdk/build-tools/36.0.0/aapt"; apksigner="$sdk/build-tools/36.0.0/apksigner"
[ -x "$aapt" ] && [ -x "$apksigner" ]
work="$(mktemp -d)"; trap 'rm -rf "$work"' EXIT
for id in "${ids[@]}"; do
  apk="$root/mobile/dist/$id.apk"; aab="$root/mobile/dist/$id.aab"
  [ -s "$apk" ] && [ -s "$aab" ]
  "$apksigner" verify --verbose "$apk" >/dev/null
  "$aapt" dump badging "$apk" | grep -F "package: name='$id' versionCode='$code' versionName='$version'" >/dev/null
  LC_ALL=C jarsigner -verify "$aab" > "$work/aab-signature.txt"
  grep -F 'jar verified.' "$work/aab-signature.txt" >/dev/null
  cp "$apk" "$aab" "$work/"
done
rm -f "$work/aab-signature.txt"
(cd "$work" && sha256sum ./*.apk ./*.aab > SHA256SUMS)
printf 'version=%s\nversionCode=%s\ncommit=%s\n' "$version" "$code" "${GITHUB_SHA:-$(git -C "$root" rev-parse HEAD)}" > "$work/BUILD.txt"
(cd "$work" && zip -q -0 archive.zip ./*.apk ./*.aab SHA256SUMS BUILD.txt)
openssl cms -encrypt -binary -aes-256-gcm -outform DER -in "$work/archive.zip" -out "$out" -recip "$cert"
[ -s "$out" ]
echo 'Private archive encrypted; only CMS ciphertext may be uploaded.'
