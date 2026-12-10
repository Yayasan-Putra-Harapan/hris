<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-25 & PRD 8.2: Riwayat perubahan bobot (pelaku dan waktu).
     */
    public function up(): void
    {
        Schema::create('riwayat_bobot', function (Blueprint $table) {
            $table->id();
            $table->foreignId('skema_kriteria_id')->constrained('skema_kriteria')->cascadeOnDelete();
            $table->decimal('bobot_lama', 12, 8);
            $table->decimal('bobot_baru', 12, 8);
            $table->foreignId('diubah_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('waktu');
            $table->timestamps();

            $table->index(['skema_kriteria_id', 'waktu']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('riwayat_bobot');
    }
};
