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
                'name' => 'Admin HRIS Yayasan',
                'email' => 'admin@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::ADMIN,
                'jenjang_id' => null,
                'aktif' => true,
            ],
            [
                'name' => 'SDM Yayasan',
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
                'name' => 'SDM / Kepsek PG',
                'email' => 'kepsek.pg@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('PG')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'SDM / Kepsek TK',
                'email' => 'kepsek.tk@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('TK')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'SDM / Kepsek SD',
                'email' => 'kepsek.sd@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SD')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'SDM / Kepsek SMP',
                'email' => 'kepsek.smp@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SMP')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'SDM / Kepsek SMA',
                'email' => 'kepsek.sma@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('SMA')?->id,
                'aktif' => true,
            ],
            [
                'name' => 'SDM / Kepsek Boarding',
                'email' => 'kepsek.boarding@putraharapan.id',
                'password' => 'password123',
                'peran' => UserRole::KEPALA_SEKOLAH,
                'jenjang_id' => $jenjangMap->get('BOARDING')?->id,
                'aktif' => true,
            ],
        ];

        // Bersihkan akun nonaktif uji lama agar daftar pengguna tetap rapi.
        User::query()->where('email', 'nonaktif@putraharapan.id')->delete();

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
