<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-14 & PRD 8.2: Riwayat pelanggaran dan hukuman disiplin.
     */
    public function up(): void
    {
        Schema::create('riwayat_pelanggaran', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->string('jenis', 120);
            $table->string('tingkat', 30);
            $table->string('sanksi', 200);
            $table->date('tanggal');
            $table->text('keterangan')->nullable();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'tanggal']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_pelanggaran');
    }
};
