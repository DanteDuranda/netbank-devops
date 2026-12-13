#!/bin/bash
# A Maven Central a közös IP-című gépeket (GitHub Actions) időnként 429-cel korlátozza. Csak letöltési
# hibánál vált a Google nyilvános Maven Central-tükrére; fordítási vagy teszthibát nem ismétel meg.
set -o pipefail
log=$(mktemp)
mvn -B -ntp "$@" 2>&1 | tee "$log" && exit 0
grep -qE 'Could not (transfer|find) (artifact|metadata)' "$log" || exit 1
echo "Letöltési hiba, újrapróbálás a tükörről"
mkdir -p ~/.m2
cat > ~/.m2/settings.xml <<'XML'
<settings>
  <mirrors>
    <mirror>
      <id>central</id>
      <mirrorOf>central</mirrorOf>
      <url>https://maven-central.storage-download.googleapis.com/maven2/</url>
    </mirror>
  </mirrors>
</settings>
XML
exec mvn -B -ntp -U "$@"
