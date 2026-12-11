<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pengakhiran_kerja', function (Blueprint $table) {
            $table->string('nomor_sk', 100)->nullable()->after('tanggal');
            $table->string('nama_berkas_asli', 255)->nullable()->after('keterangan');
            $table->string('lokasi_berkas', 255)->nullable()->after('nama_berkas_asli');
        });
    }

    public function down(): void
    {
        Schema::table('pengakhiran_kerja', function (Blueprint $table) {
            $table->dropColumn(['nomor_sk', 'nama_berkas_asli', 'lokasi_berkas']);
        });
    }
};
