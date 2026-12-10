<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-15 (Prioritas Must — Pelatihan) & PRD 8.2: Riwayat pelatihan pegawai.
     */
    public function up(): void
    {
        Schema::create('pelatihan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->string('nama', 160);
            $table->string('penyelenggara', 140);
            $table->date('tanggal_mulai');
            $table->date('tanggal_selesai');
            $table->unsignedInteger('jam')->default(0);
            $table->string('status', 30)->default('selesai');
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'tanggal_mulai']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pelatihan');
    }
};
