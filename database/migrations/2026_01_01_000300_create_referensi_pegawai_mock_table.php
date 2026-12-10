<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * FR-07: Tabel tiruan referensi pegawai (khusus driver MDM_DRIVER=mock).
     * Struktur mengikuti persis KaryawanResource + UnitResource pada dokumentasi OpenAPI MDM.
     * Modul operasional HRIS tidak boleh membaca tabel ini secara langsung;
     * seluruh pembacaan wajib melalui kontrak EmployeeReferenceReader.
     */
    public function up(): void
    {
        Schema::create('referensi_pegawai_mock', function (Blueprint $table) {
            $table->unsignedBigInteger('id')->primary();
            $table->string('nip', 30)->nullable();
            $table->string('nuptk', 30)->nullable();
            $table->string('nik', 32);
            $table->string('nama', 100);
            $table->string('jenis_kelamin', 1);
            $table->string('tempat_lahir', 100)->nullable();
            $table->date('tanggal_lahir');
            $table->unsignedBigInteger('unit_id');
            $table->string('unit_kode', 20);
            $table->string('unit_nama', 100);
            $table->string('unit_jenjang', 20);
            $table->string('role', 30);
            $table->string('status_kepegawaian', 30);
            $table->string('telepon', 25);
            $table->string('email', 100);
            $table->text('alamat')->nullable();
            $table->string('pendidikan_terakhir', 50)->nullable();
            $table->date('tanggal_masuk');
            $table->boolean('is_aktif')->default(true);
            $table->string('foto_url', 255)->default('');
            $table->timestamps();

            $table->index('unit_id');
            $table->index('unit_jenjang');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('referensi_pegawai_mock');
    }
};
