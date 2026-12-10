<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Tabel tiruan plotting guru–mapel khusus mode MDM_DRIVER=mock
     * agar pengujian dan pengembangan lokal tetap berjalan tanpa akses jaringan MDM.
     */
    public function up(): void
    {
        Schema::create('referensi_guru_mapel_mock', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('guru_id')->index();
            $table->unsignedBigInteger('kelas_id')->index();
            $table->unsignedBigInteger('mata_pelajaran_id')->index();
            $table->boolean('is_aktif')->default(true);
            $table->string('keterangan', 255)->nullable();
            $table->timestamps();

            $table->unique(['guru_id', 'kelas_id', 'mata_pelajaran_id'], 'uk_mock_guru_kelas_mapel');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referensi_guru_mapel_mock');
    }
};
