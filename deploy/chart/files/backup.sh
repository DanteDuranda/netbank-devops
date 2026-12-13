# Ideiglenes névre ír, ellenőriz, majd átnevez: félkész fájl nem látszik mentésnek.
# Üres adatbázisról nem készül mentés, különben kiszoríthatná a jó mentéseket a megőrzésből.
if [ "$(psql -At -c "SELECT to_regclass('flyway_schema_history') IS NULL")" = t ]; then
  echo "nincs meg sema, nincs mit menteni"
  exit 0
fi
target="/backup/netbank-$(date -u +%Y%m%dT%H%M%SZ).dump"
pg_dump --format=custom --file="$target.part"
pg_restore --list "$target.part" | grep -q "TABLE DATA public transactions"
# Csak a saját fájlt írja ki: a paraméter nélküli sync a gép összes fájlrendszerére várna, és egy beragadt
# hálózati csatolás a mentést (vele a kiadást) is megakasztaná. Ez a laborban meg is történt.
sync "$target.part"
mv "$target.part" "$target"
sync /backup
ls -1 /backup/netbank-*.dump | sort -r | tail -n +"$((KEEP + 1))" | xargs -r rm --
echo "mentes kesz: $target ($(wc -c < "$target") bajt)"
