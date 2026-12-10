<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-08, FR-09, FR-10, FR-19 & PRD 8.2: Tabel pendaftaran pelamar.
     */
    public function up(): void
    {
        Schema::create('pendaftaran', function (Blueprint $table) {
            $table->id();
            $table->string('nama_pelamar', 120);
            $table->string('kontak', 120);
            $table->string('pendidikan_terakhir', 50);
            $table->foreignId('jenjang_id')->constrained('jenjang');
            $table->string('posisi', 120);
            $table->string('status', 30)->default('terdaftar');
            $table->date('tanggal_daftar');
            $table->foreignId('pegawai_id')->nullable()->unique()->constrained('pegawai')->nullOnDelete();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['jenjang_id', 'status', 'diarsipkan_pada']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pendaftaran');
    }
};
