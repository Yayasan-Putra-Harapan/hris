<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-09: Riwayat perubahan status pendaftaran bersama pelaku dan waktu.
     */
    public function up(): void
    {
        Schema::create('riwayat_status_pendaftaran', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pendaftaran_id')->constrained('pendaftaran')->cascadeOnDelete();
            $table->string('status_lama', 30)->nullable();
            $table->string('status_baru', 30);
            $table->text('catatan')->nullable();
            $table->foreignId('diubah_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('diubah_pada');
            $table->timestamps();

            $table->index(['pendaftaran_id', 'diubah_pada']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_status_pendaftaran');
    }
};
