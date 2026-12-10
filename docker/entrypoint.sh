#!/bin/sh
set -e

# Pastikan direktori storage (termasuk private untuk berkas pelamar & SK) serta cache dapat ditulis
mkdir -p \
    /var/www/html/storage/app/private \
    /var/www/html/storage/app/public \
    /var/www/html/storage/framework/cache/data \
    /var/www/html/storage/framework/sessions \
    /var/www/html/storage/framework/views \
    /var/www/html/storage/logs \
    /var/www/html/bootstrap/cache

chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache
chmod -R 775 /var/www/html/storage /var/www/html/bootstrap/cache

# Buat symlink storage jika belum ada
if [ ! -L /var/www/html/public/storage ]; then
    php artisan storage:link || true
fi

# Tunggu database MySQL siap jika DB_HOST dikonfigurasi (mencegah gagal saat reboot bersamaan)
if [ "${DB_CONNECTION:-}" = "mysql" ] && [ -n "${DB_HOST:-}" ]; then
    echo "Menunggu koneksi MySQL (${DB_HOST}:${DB_PORT:-3306})..."
    i=0
    until php -r "\$c = @fsockopen(getenv('DB_HOST'), (int)(getenv('DB_PORT') ?: 3306), \$e, \$s, 2); if (\$c) { fclose(\$c); exit(0); } exit(1);" ; do
        i=$((i + 1))
        if [ "$i" -ge 30 ]; then
            echo "Peringatan: MySQL belum merespons setelah 60 detik, tetap melanjutkan..."
            break
        fi
        sleep 2
    done
fi

# Migrasi database otomatis pada setiap restart image baru
php artisan migrate --force

# Optimasi konfigurasi, route, event, dan view
php artisan optimize:clear
php artisan optimize

exec "$@"
