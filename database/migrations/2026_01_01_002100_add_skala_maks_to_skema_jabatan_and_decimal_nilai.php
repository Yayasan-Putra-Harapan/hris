<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Penyempurnaan PRD 6.2: Skala rating seragam per skema (1 s.d. skala_maks, mis. 1-2, 1-3, 1-5)
     * agar kriteria dengan jumlah tingkat sub-kriteria berbeda tetap memiliki rentang normalisasi
     * yang konsisten (1/skala_maks s.d. 1.00) tanpa bias skala.
     */
    public function up(): void
    {
        Schema::table('skema_jabatan', function (Blueprint $table) {
            $table->unsignedSmallInteger('skala_maks')->default(5)->after('jenjang_id');
        });

        Schema::table('skema_tingkat', function (Blueprint $table) {
            $table->decimal('nilai', 12, 6)->change();
        });

        Schema::table('perhitungan_detail', function (Blueprint $table) {
            $table->decimal('nilai', 12, 6)->change();
        });
    }

    public function down(): void
    {
        Schema::table('perhitungan_detail', function (Blueprint $table) {
            $table->unsignedInteger('nilai')->change();
        });

        Schema::table('skema_tingkat', function (Blueprint $table) {
            $table->unsignedInteger('nilai')->change();
        });

        Schema::table('skema_jabatan', function (Blueprint $table) {
            $table->dropColumn('skala_maks');
        });
    }
};
