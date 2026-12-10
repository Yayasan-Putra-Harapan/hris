<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-08 & PRD 8.2: Berkas persyaratan pelamar (disimpan pada storage privat).
     */
    public function up(): void
    {
        Schema::create('berkas_pendaftaran', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pendaftaran_id')->constrained('pendaftaran')->cascadeOnDelete();
            $table->string('jenis', 60);
            $table->string('nama_asli', 255);
            $table->string('lokasi_berkas', 255);
            $table->unsignedBigInteger('ukuran_byte')->default(0);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('berkas_pendaftaran');
    }
};
