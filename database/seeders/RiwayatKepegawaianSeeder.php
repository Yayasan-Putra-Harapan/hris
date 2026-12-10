<?php

namespace Database\Seeders;

use App\Models\Jabatan;
use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\RiwayatJabatan;
use App\Models\RiwayatPelanggaran;
use App\Models\Sertifikasi;
use Illuminate\Database\Seeder;

class RiwayatKepegawaianSeeder extends Seeder
{
    /**
     * Contoh data dummy riwayat kepegawaian untuk peragaan Siklus 2 (FR-12 s.d. FR-16)
     * dan sekaligus menjadi bahan baku data riil bagi perhitungan SAW di Siklus 3.
     */
    public function run(): void
    {
        $pegawaiList = Pegawai::query()->with('jenjang')->get()->keyBy('rujukan_master_id');

        $pegawai1001 = $pegawaiList->get(1001);
        if ($pegawai1001 && $pegawai1001->kontrakSk()->count() === 0) {
            $sk1 = KontrakSk::create([
                'pegawai_id' => $pegawai1001->id,
                'nomor_sk' => 'SK/YPH/2015/001',
                'jenis' => 'Pengangkatan Guru Tetap',
                'tanggal_mulai' => '2015-07-01',
                'tanggal_berakhir' => null,
                'status' => 'aktif',
            ]);

            $sk2 = KontrakSk::create([
                'pegawai_id' => $pegawai1001->id,
                'nomor_sk' => 'SK/YPH/2021/014',
                'jenis' => 'SK Jabatan Struktural',
                'tanggal_mulai' => '2021-07-01',
                'tanggal_berakhir' => '2026-06-30',
                'status' => 'aktif',
            ]);

            $wakaSd = Jabatan::query()
                ->where('jenjang_id', $pegawai1001->jenjang_id)
                ->where('nama', 'like', '%Kurikulum%')
                ->first();

            RiwayatJabatan::create([
                'pegawai_id' => $pegawai1001->id,
                'jabatan_lama_id' => null,
                'jabatan_baru_id' => $wakaSd?->id,
                'unit_lama' => 'SD Putra Harapan',
                'unit_baru' => 'SD Putra Harapan',
                'jenis_perubahan' => 'promosi',
                'tanggal_efektif' => '2021-07-01',
                'tanggal_selesai' => null,
                'sk_id' => $sk2->id,
                'keterangan' => 'Diangkat menjadi Wakil Kepala Sekolah Bidang Kurikulum SD.',
            ]);

            Pelatihan::create([
                'pegawai_id' => $pegawai1001->id,
                'nama' => 'Workshop Implementasi Kurikulum Merdeka',
                'penyelenggara' => 'Kemendikbudristek',
                'tanggal_mulai' => '2023-08-10',
                'tanggal_selesai' => '2023-08-14',
                'jam' => 32,
                'status' => 'selesai',
            ]);

            Pelatihan::create([
                'pegawai_id' => $pegawai1001->id,
                'nama' => 'Pelatihan Kepemimpinan Pembelajaran',
                'penyelenggara' => 'Balai Guru Penggerak Jateng',
                'tanggal_mulai' => '2024-03-04',
                'tanggal_selesai' => '2024-03-08',
                'jam' => 40,
                'status' => 'selesai',
            ]);

            Sertifikasi::create([
                'pegawai_id' => $pegawai1001->id,
                'jenis' => 'Sertifikat Pendidik (Serdik)',
                'nomor' => 'SERDIK-SD-2019-0011',
                'tanggal_terbit' => '2019-11-15',
                'masa_berlaku' => null,
                'status' => 'berlaku',
            ]);
        }

        $pegawai1002 = $pegawaiList->get(1002);
        if ($pegawai1002 && $pegawai1002->kontrakSk()->count() === 0) {
            KontrakSk::create([
                'pegawai_id' => $pegawai1002->id,
                'nomor_sk' => 'SK/YPH/2017/022',
                'jenis' => 'Pengangkatan Guru Tetap',
                'tanggal_mulai' => '2017-07-01',
                'tanggal_berakhir' => null,
                'status' => 'aktif',
            ]);

            Pelatihan::create([
                'pegawai_id' => $pegawai1002->id,
                'nama' => 'Pelatihan Media Pembelajaran Interaktif',
                'penyelenggara' => 'Dinas Pendidikan Banyumas',
                'tanggal_mulai' => '2024-02-12',
                'tanggal_selesai' => '2024-02-14',
                'jam' => 24,
                'status' => 'selesai',
            ]);

            Sertifikasi::create([
                'pegawai_id' => $pegawai1002->id,
                'jenis' => 'Sertifikasi Kompetensi Bahasa Inggris',
                'nomor' => 'CERT-ENG-2020-08',
                'tanggal_terbit' => '2020-05-01',
                'masa_berlaku' => '2023-05-01',
                'status' => 'berlaku', // Otomatis tampil sebagai kedaluwarsa karena masa_berlaku telah lewat
            ]);

            RiwayatPelanggaran::create([
                'pegawai_id' => $pegawai1002->id,
                'jenis' => 'Keterlambatan laporan nilai',
                'tingkat' => 'ringan',
                'sanksi' => 'Teguran lisan',
                'tanggal' => '2024-06-20',
                'keterangan' => 'Sudah diselesaikan dengan pembinaan kepala sekolah.',
            ]);
        }

        $pegawai1003 = $pegawaiList->get(1003);
        if ($pegawai1003 && $pegawai1003->kontrakSk()->count() === 0) {
            $skSmp = KontrakSk::create([
                'pegawai_id' => $pegawai1003->id,
                'nomor_sk' => 'SK/YPH/2022/041',
                'jenis' => 'SK Jabatan Struktural',
                'tanggal_mulai' => '2022-07-01',
                'tanggal_berakhir' => '2027-06-30',
                'status' => 'aktif',
            ]);

            $wakaSmp = Jabatan::query()
                ->where('jenjang_id', $pegawai1003->jenjang_id)
                ->where('nama', 'like', '%Kesiswaan%')
                ->first();

            RiwayatJabatan::create([
                'pegawai_id' => $pegawai1003->id,
                'jabatan_lama_id' => null,
                'jabatan_baru_id' => $wakaSmp?->id,
                'unit_lama' => 'SMP Putra Harapan',
                'unit_baru' => 'SMP Putra Harapan',
                'jenis_perubahan' => 'promosi',
                'tanggal_efektif' => '2022-07-01',
                'tanggal_selesai' => null,
                'sk_id' => $skSmp->id,
                'keterangan' => 'Menjabat Wakil Kepala Sekolah Bidang Kesiswaan SMP.',
            ]);

            Pelatihan::create([
                'pegawai_id' => $pegawai1003->id,
                'nama' => 'Manajemen Kesiswaan dan Bimbingan Konseling',
                'penyelenggara' => 'Yayasan Pendidikan Putra Harapan',
                'tanggal_mulai' => '2024-09-02',
                'tanggal_selesai' => '2024-09-04',
                'jam' => 24,
                'status' => 'selesai',
            ]);

            Sertifikasi::create([
                'pegawai_id' => $pegawai1003->id,
                'jenis' => 'Sertifikat Pendidik (Serdik)',
                'nomor' => 'SERDIK-SMP-2020-0033',
                'tanggal_terbit' => '2020-12-01',
                'masa_berlaku' => null,
                'status' => 'berlaku',
            ]);
        }
    }
}
