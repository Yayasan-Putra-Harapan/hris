<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-12 & PRD 8.2: Riwayat kontrak dan SK per pegawai.
     */
    public function up(): void
    {
        Schema::create('kontrak_sk', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->string('nomor_sk', 100);
            $table->string('jenis', 60);
            $table->date('tanggal_mulai');
            $table->date('tanggal_berakhir')->nullable();
            $table->string('status', 30)->default('aktif');
            $table->string('nama_berkas_asli', 255)->nullable();
            $table->string('lokasi_berkas', 255)->nullable();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'tanggal_mulai']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('kontrak_sk');
    }
};
