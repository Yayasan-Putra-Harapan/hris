<?php

namespace App\Enums;

/**
 * Peran pengguna internal HRIS sesuai PRD Bagian 4.1 & 4.2.
 *
 * Catatan PRD Bagian 14 (#12): Label "Ketua SDM" disentralisasi di sini agar mudah
 * disesuaikan menjadi "Kepala SDM" bila yayasan mengonfirmasi istilah resmi lain.
 * Guru dan pegawai aktif BUKAN pengguna sistem (PRD 2.2 & 4.1).
 */
enum UserRole: string
{
    case KEPALA_SEKOLAH = 'kepala_sekolah';
    case KETUA_SDM = 'ketua_sdm';
    case PIMPINAN_YAYASAN = 'pimpinan_yayasan';

    public function label(): string
    {
        return match ($this) {
            self::KEPALA_SEKOLAH => 'Kepala Sekolah',
            self::KETUA_SDM => 'Ketua SDM',
            self::PIMPINAN_YAYASAN => 'Pimpinan Yayasan',
        };
    }

    public function hasAllJenjangAccess(): bool
    {
        return in_array($this, [self::KETUA_SDM, self::PIMPINAN_YAYASAN], true);
    }

    public function canArchive(): bool
    {
        return in_array($this, [self::KETUA_SDM, self::PIMPINAN_YAYASAN], true);
    }
}
