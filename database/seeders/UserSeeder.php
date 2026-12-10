<?php

namespace Database\Seeders;

use App\Enums\UserRole;
use App\Models\Jenjang;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Akun internal untuk pengujian & peragaan Siklus 1 (PRD 4.1 & 4.2).
     *
     * Catatan penting:
     * - Tidak membuat akun untuk guru/pegawai aktif (mereka hanya data & kandidat).
     * - Tidak membuat akun untuk pelamar (mekanisme akun pelamar masih pending konfirmasi PRD Bagian 14 #7).
     */
    public function run(): void
    {
        $jenjangMap = Jenjang::query()->get()->keyBy('kode');

        $accounts = [
            [
                'name' => 'Ketua SDM Yayasan',
                'email' => 'sdm@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KETUA_SDM,
                'jenjang_id' => null,
                'aktif' => true,
            ],
            [
                'name' => 'Pimpinan Yayasan',
                'email' => 'pimpinan@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::PIMPINAN_YAYASAN,
                'jenjang_id' => null,
                'aktif' => true,
            ],
            [
                'name' => 'Kepala Sekolah SD',
                'email' => 'kepsek.sd@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SD')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'Kepala Sekolah SMP',
                'email' => 'kepsek.smp@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SMP')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'Kepala Sekolah SMA',
                'email' => 'kepsek.sma@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SMA')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'Akun Nonaktif (Uji FR-04)',
                'email' => 'nonaktif@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('TK')?->id,
                'aktif' => false,
            ],
        ];

        foreach ($accounts as $account) {
            User::updateOrCreate(
                ['email' => $account['email']],
                [
                    'name' => $account['name'],
                    'password' => Hash::make($account['password']),
                    'peran' => $account['peran'],
                    'jenjang_id' => $account['jenjang_id'],
                    'aktif' => $account['aktif'],
                ]
            );
        }
    }
}
