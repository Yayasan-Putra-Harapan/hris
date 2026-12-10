<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-31, FR-32, BR-07 & PRD 8.2: Salinan tetap (snapshot) hasil perhitungan SAW.
     */
    public function up(): void
    {
        Schema::create('perhitungan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('skema_id')->nullable()->constrained('skema_jabatan')->nullOnDelete();
            $table->foreignId('jabatan_id')->constrained('jabatan');
            $table->foreignId('jenjang_id')->constrained('jenjang');
            $table->string('nama_jabatan', 120);
            $table->string('nama_jenjang', 100);
            $table->string('mode_bobot', 20); // ew | manual
            $table->foreignId('dijalankan_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('waktu');
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->index(['jenjang_id', 'waktu']);
        });

        Schema::create('perhitungan_kandidat', function (Blueprint $table) {
            $table->id();
            $table->foreignId('perhitungan_id')->constrained('perhitungan')->cascadeOnDelete();
            $table->foreignId('pegawai_id')->constrained('pegawai');
            $table->unsignedBigInteger('rujukan_master_id');
            $table->string('nama_kandidat', 150);
            $table->decimal('vi', 14, 10);
            $table->unsignedInteger('peringkat');
            $table->timestamps();

            $table->index(['perhitungan_id', 'peringkat']);
        });

        Schema::create('perhitungan_detail', function (Blueprint $table) {
            $table->id();
            $table->foreignId('perhitungan_kandidat_id')->constrained('perhitungan_kandidat')->cascadeOnDelete();
            $table->string('kode_kriteria', 50);
            $table->string('kriteria', 100);
            $table->string('jenis', 20); // benefit | cost
            $table->decimal('bobot', 12, 8);
            $table->string('nilai_mentah', 150)->nullable();
            $table->string('tingkat', 150);
            $table->unsignedInteger('nilai'); // x_ij
            $table->decimal('normalisasi', 14, 10); // r_ij
            $table->decimal('nilai_terbobot', 14, 10); // w_j * r_ij
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('perhitungan_detail');
        Schema::dropIfExists('perhitungan_kandidat');
        Schema::dropIfExists('perhitungan');
    }
};
