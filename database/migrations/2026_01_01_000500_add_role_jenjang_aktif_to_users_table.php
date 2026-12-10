<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * PRD 8.2: Menambahkan kolom peran, jenjang_id (nullable), dan aktif pada tabel users.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('peran', 30)->default('kepala_sekolah')->after('password');
            $table->foreignId('jenjang_id')->nullable()->after('peran')->constrained('jenjang')->nullOnDelete();
            $table->boolean('aktif')->default(true)->after('jenjang_id');

            $table->index(['peran', 'jenjang_id', 'aktif']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['peran', 'jenjang_id', 'aktif']);
            $table->dropConstrainedForeignId('jenjang_id');
            $table->dropColumn(['peran', 'aktif']);
        });
    }
};
