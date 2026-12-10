<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-22 & PRD 8.2: Sub-kriteria dinamis (jumlah tingkat bebas antarkriteria).
     */
    public function up(): void
    {
        Schema::create('skema_tingkat', function (Blueprint $table) {
            $table->id();
            $table->foreignId('skema_kriteria_id')->constrained('skema_kriteria')->cascadeOnDelete();
            $table->unsignedInteger('urutan_tingkat'); // t = 1 (terbaik) .. k_j (terburuk)
            $table->string('label', 150);
            $table->json('aturan_pencocokan');
            $table->unsignedInteger('nilai'); // x_ij >= 1 (BR-02)
            $table->timestamps();

            $table->unique(['skema_kriteria_id', 'urutan_tingkat']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('skema_tingkat');
    }
};
