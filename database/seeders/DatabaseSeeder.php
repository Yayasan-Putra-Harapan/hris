<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed data awal Siklus 0 & Siklus 1:
     * referensi jenjang, jabatan, akun internal, data dummy pegawai, dan contoh pelamar.
     */
    public function run(): void
    {
        $this->call([
            JenjangSeeder::class,
            JabatanSeeder::class,
            UserSeeder::class,
            MockEmployeeReferenceSeeder::class,
            PendaftaranSeeder::class,
            RiwayatKepegawaianSeeder::class,
            KriteriaSeeder::class,
            SkemaJabatanSeeder::class,
        ]);
    }
}
