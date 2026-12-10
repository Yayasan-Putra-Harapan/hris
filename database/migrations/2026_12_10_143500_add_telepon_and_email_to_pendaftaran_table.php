<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pendaftaran', function (Blueprint $table) {
            $table->string('telepon', 30)->nullable()->after('kontak');
            $table->string('email', 120)->nullable()->after('telepon');
        });

        // Isi ulang telepon & email untuk data pelamar lama yang sebelumnya digabung di kolom kontak
        DB::table('pendaftaran')->select('id', 'kontak')->orderBy('id')->each(function (object $row): void {
            $kontak = trim((string) ($row->kontak ?? ''));
            if ($kontak === '') {
                return;
            }

            $telepon = null;
            $email = null;

            foreach (array_map('trim', explode('/', $kontak)) as $part) {
                if ($part === '') {
                    continue;
                }
                if (str_contains($part, '@') && $email === null) {
                    $email = $part;
                } elseif ($telepon === null) {
                    $telepon = $part;
                }
            }

            DB::table('pendaftaran')->where('id', $row->id)->update([
                'telepon' => $telepon,
                'email' => $email,
            ]);
        });
    }

    public function down(): void
    {
        Schema::table('pendaftaran', function (Blueprint $table) {
            $table->dropColumn(['telepon', 'email']);
        });
    }
};
