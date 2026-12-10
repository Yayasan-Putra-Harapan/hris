<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * PRD 8.2: Data operasional pegawai HRIS.
     * Identitas dasar tetap menjadi tanggung jawab Master Data; HRIS hanya menyimpan
     * satu kolom referensi unik (rujukan_master_id) tanpa menyalin ulang identitas dasar.
     */
    public function up(): void
    {
        Schema::create('pegawai', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('rujukan_master_id')->unique();
            $table->foreignId('jenjang_id')->constrained('jenjang');
            $table->string('status_kepegawaian', 30);
            $table->date('tanggal_mulai_kerja');
            $table->string('pendidikan_terakhir', 50)->nullable();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['jenjang_id', 'diarsipkan_pada']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('pegawai');
    }
};
