<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * FR-06: Referensi jabatan struktural per jenjang.
     */
    public function up(): void
    {
        Schema::create('jabatan', function (Blueprint $table) {
            $table->id();
            $table->foreignId('jenjang_id')->constrained('jenjang')->cascadeOnDelete();
            $table->string('nama', 120);
            $table->boolean('is_kepala_sekolah')->default(false);
            $table->boolean('aktif')->default(true);
            $table->timestamps();

            $table->unique(['jenjang_id', 'nama']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('jabatan');
    }
};
