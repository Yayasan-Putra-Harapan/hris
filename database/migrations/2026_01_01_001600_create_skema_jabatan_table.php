<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-21 & PRD 8.2: Skema penilaian per jabatan dan jenjang.
     */
    public function up(): void
    {
        Schema::create('skema_jabatan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jabatan_id')->constrained('jabatan')->cascadeOnDelete();
            $table->foreignId('jenjang_id')->constrained('jenjang')->cascadeOnDelete();
            $table->string('mode_bobot', 20)->default('ew'); // ew | manual
            $table->boolean('aktif')->default(true);
            $table->foreignId('dibuat_oleh')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['jabatan_id', 'jenjang_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('skema_jabatan');
    }
};
