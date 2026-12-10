<?php

namespace App\Services\Saw;

/**
 * Menyediakan susunan tingkat sub-kriteria bawaan saat pengguna menambahkan kriteria
 * dari katalog 6 kriteria tertutup ke dalam suatu skema jabatan.
 * Pengguna tetap bebas menambah, mengurangi, atau mengubah jumlah tingkat secara dinamis (FR-22).
 */
class DefaultSubCriteriaProvider
{
    /**
     * @return list<array{label: string, aturan_pencocokan: array<string, mixed>}>
     */
    public static function forCriterionCode(string $kode): array
    {
        return match ($kode) {
            'lama_kerja' => [
                ['label' => 'Lebih dari atau sama dengan 10 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 10, 'max' => null]],
                ['label' => '8 sampai kurang dari 10 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 8, 'max' => 10]],
                ['label' => '6 sampai kurang dari 8 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 6, 'max' => 8]],
                ['label' => '4 sampai kurang dari 6 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 4, 'max' => 6]],
                ['label' => 'Kurang dari 4 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 0, 'max' => 4]],
            ],
            'pendidikan_terakhir' => [
                ['label' => 'S3', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['S3']]],
                ['label' => 'S2', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['S2']]],
                ['label' => 'S1', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['S1']]],
                ['label' => 'D3', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['D3']]],
                ['label' => 'SMA/MA/SMK/MAK', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['SMA/MA/SMK/MAK']]],
            ],
            'pelatihan' => [
                ['label' => 'Minimal 5 pelatihan selesai', 'aturan_pencocokan' => ['type' => 'range', 'min' => 5, 'max' => null]],
                ['label' => '3 sampai 4 pelatihan selesai', 'aturan_pencocokan' => ['type' => 'range', 'min' => 3, 'max' => 5]],
                ['label' => '1 sampai 2 pelatihan selesai', 'aturan_pencocokan' => ['type' => 'range', 'min' => 1, 'max' => 3]],
                ['label' => 'Belum mengikuti pelatihan (0)', 'aturan_pencocokan' => ['type' => 'range', 'min' => 0, 'max' => 1]],
            ],
            'sertifikasi' => [
                ['label' => 'Memiliki sertifikasi berlaku', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['berlaku']]],
                ['label' => 'Sertifikasi kedaluwarsa', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['kedaluwarsa']]],
                ['label' => 'Belum memiliki sertifikasi', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['tidak_ada']]],
            ],
            'riwayat_pelanggaran' => [
                ['label' => 'Tidak pernah melanggar', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['tidak_ada']]],
                ['label' => 'Pelanggaran ringan', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['ringan']]],
                ['label' => 'Pelanggaran sedang', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['sedang']]],
                ['label' => 'Pelanggaran berat', 'aturan_pencocokan' => ['type' => 'category', 'values' => ['berat']]],
            ],
            'pengalaman_jabatan' => [
                ['label' => 'Minimal 4 tahun menjabat struktural', 'aturan_pencocokan' => ['type' => 'range', 'min' => 4, 'max' => null]],
                ['label' => '2 sampai kurang dari 4 tahun', 'aturan_pencocokan' => ['type' => 'range', 'min' => 2, 'max' => 4]],
                ['label' => 'Kurang dari 2 tahun (pernah menjabat)', 'aturan_pencocokan' => ['type' => 'range', 'min' => 0.01, 'max' => 2]],
                ['label' => 'Belum pernah menjabat struktural', 'aturan_pencocokan' => ['type' => 'range', 'min' => 0, 'max' => 0.01]],
            ],
            default => [],
        };
    }
}
