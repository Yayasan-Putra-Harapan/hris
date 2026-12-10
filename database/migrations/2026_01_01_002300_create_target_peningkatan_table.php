<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-15 (Prioritas Should — Target Peningkatan) & PRD 8.2.
     */
    public function up(): void
    {
        Schema::create('target_peningkatan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pegawai_id')->constrained('pegawai')->cascadeOnDelete();
            $table->string('target', 200);
            $table->date('target_selesai');
            $table->unsignedTinyInteger('progres')->default(0); // 0..100
            $table->string('status', 30)->default('berjalan'); // berjalan | tercapai | tertunda
            $table->text('catatan')->nullable();
            $table->timestamp('diarsipkan_pada')->nullable();
            $table->timestamps();

            $table->index(['pegawai_id', 'target_selesai']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('target_peningkatan');
    }
};
