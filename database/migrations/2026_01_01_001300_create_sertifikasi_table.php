<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-16 & PRD 8.2: Sertifikasi guru/pegawai.
     */
    public function up(): void
    {
        Schema::create('sertifikasi', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->string('jenis', 120);
            $table->string('nomor', 100);
            $table->date('tanggal_terbit');
            $table->date('masa_berlaku')->nullable();
            $table->string('status', 30)->default('berlaku');
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'tanggal_terbit']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('sertifikasi');
    }
};
