<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-13 & PRD 8.2: Riwayat mutasi dan promosi jabatan.
     */
    public function up(): void
    {
        Schema::create('riwayat_jabatan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->foreignId('jabatan_lama_id')->nullable()->constrained('jabatan')->nullOnDelete();
            $table->foreignId('jabatan_baru_id')->nullable()->constrained('jabatan')->nullOnDelete();
            $table->string('unit_lama', 120)->nullable();
            $table->string('unit_baru', 120)->nullable();
            $table->string('jenis_perubahan', 40);
            $table->date('tanggal_efektif');
            $table->date('tanggal_selesai')->nullable();
            $table->foreignId('sk_id')->nullable()->constrained('kontrak_sk')->nullOnDelete();
            $table->text('keterangan')->nullable();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'tanggal_efektif']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_jabatan');
    }
};
