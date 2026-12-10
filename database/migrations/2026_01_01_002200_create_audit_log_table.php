<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * FR-05, NFR-04 & PRD 8.2: Audit log tindakan penting (pelaku, aksi, objek, waktu).
     */
    public function up(): void
    {
        Schema::create('audit_log', function (Blueprint $table) {
            $table->id();
            $table->foreignId('pengguna_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('aksi', 80);
            $table->string('objek', 180);
            $table->text('detail')->nullable();
            $table->timestamp('waktu');
            $table->timestamps();

            $table->index(['aksi', 'waktu']);
            $table->index(['pengguna_id', 'waktu']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('audit_log');
    }
};
