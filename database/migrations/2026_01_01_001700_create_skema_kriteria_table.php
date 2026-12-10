<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-21, FR-23, FR-24 & PRD 8.2: Kriteria terpilih beserta bobot desimal pada satu skema jabatan.
     */
    public function up(): void
    {
        Schema::create('skema_kriteria', function (Blueprint $table) {
            $table->id();
            $table->foreignId('skema_id')->constrained('skema_jabatan')->cascadeOnDelete();
            $table->foreignId('kriteria_id')->constrained('kriteria');
            $table->decimal('bobot', 12, 8);
            $table->unsignedInteger('urutan')->default(1);
            $table->timestamps();

            $table->unique(['skema_id', 'kriteria_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('skema_kriteria');
    }
};
