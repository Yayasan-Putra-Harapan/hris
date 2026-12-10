<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('perhitungan', function (Blueprint $table) {
            $table->string('status_persetujuan', 20)->default('menunggu')->after('catatan');
            $table->foreignId('disetujui_oleh')->nullable()->after('status_persetujuan')->constrained('users')->nullOnDelete();
            $table->timestamp('disetujui_pada')->nullable()->after('disetujui_oleh');
            $table->text('catatan_persetujuan')->nullable()->after('disetujui_pada');
        });
    }

    public function down(): void
    {
        Schema::table('perhitungan', function (Blueprint $table) {
            $table->dropConstrainedForeignId('disetujui_oleh');
            $table->dropColumn(['status_persetujuan', 'disetujui_pada', 'catatan_persetujuan']);
        });
    }
};
