<?php

namespace Database\Seeders;

use App\Models\Kriteria;
use Illuminate\Database\Seeder;

class KriteriaSeeder extends Seeder
{
    /**
     * FR-20: Katalog kriteria bawaan tertutup (tepat 6 kriteria).
     * Pengguna tidak dapat membuat kriteria baru di luar katalog ini.
     */
    public function run(): void
    {
        $catalog = [
            [
                'kode' => 'lama_kerja',
                'nama' => 'Lama Kerja',
                'jenis' => 'benefit',
                'sumber_data' => 'pegawai.tanggal_mulai_kerja',
                'tipe_pencocokan' => 'range',
                'deskripsi' => 'Masa kerja pegawai dalam tahun sejak tanggal mulai kerja.',
            ],
            [
                'kode' => 'pendidikan_terakhir',
                'nama' => 'Pendidikan Terakhir',
                'jenis' => 'benefit',
                'sumber_data' => 'pegawai.pendidikan_terakhir',
                'tipe_pencocokan' => 'category',
                'deskripsi' => 'Jenjang pendidikan formal terakhir pegawai (S3, S2, S1, D3, SMA/MA/SMK/MAK).',
            ],
            [
                'kode' => 'pelatihan',
                'nama' => 'Pelatihan',
                'jenis' => 'benefit',
                'sumber_data' => 'pelatihan.selesai',
                'tipe_pencocokan' => 'range',
                'deskripsi' => 'Jumlah pelatihan berstatus selesai yang diikuti pegawai.',
            ],
            [
                'kode' => 'sertifikasi',
                'nama' => 'Sertifikasi',
                'jenis' => 'benefit',
                'sumber_data' => 'sertifikasi.efektif',
                'tipe_pencocokan' => 'category',
                'deskripsi' => 'Status kepemilikan sertifikasi guru/pegawai (berlaku, kedaluwarsa, tidak_ada).',
            ],
            [
                'kode' => 'riwayat_pelanggaran',
                'nama' => 'Riwayat Pelanggaran',
                'jenis' => 'cost',
                'sumber_data' => 'riwayat_pelanggaran.terberat',
                'tipe_pencocokan' => 'category',
                'deskripsi' => 'Kriteria cost berdasarkan tingkat pelanggaran terberat pegawai (tidak_ada, ringan, sedang, berat).',
            ],
            [
                'kode' => 'pengalaman_jabatan',
                'nama' => 'Pengalaman Jabatan',
                'jenis' => 'benefit',
                'sumber_data' => 'riwayat_jabatan.masa_menjabat_tahun',
                'tipe_pencocokan' => 'range',
                'deskripsi' => 'Akumulasi masa menjabat pada jabatan struktural dalam tahun.',
            ],
        ];

        foreach ($catalog as $item) {
            Kriteria::updateOrCreate(['kode' => $item['kode']], $item);
        }
    }
}
