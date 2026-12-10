<?php

namespace App\Enums;

/**
 * Status pendaftaran pelamar sesuai PRD FR-09.
 * Alur seleksi bersifat searah (maju lurus):
 * Terdaftar → Seleksi Administrasi → Wawancara → Diterima / Ditolak.
 * Status Diterima dan Ditolak bersifat final (selesai).
 */
enum StatusPendaftaran: string
{
    case TERDAFTAR = 'terdaftar';
    case SELEKSI_ADMINISTRASI = 'seleksi_administrasi';
    case WAWANCARA = 'wawancara';
    case DITERIMA = 'diterima';
    case DITOLAK = 'ditolak';

    public function label(): string
    {
        return match ($this) {
            self::TERDAFTAR => 'Terdaftar',
            self::SELEKSI_ADMINISTRASI => 'Seleksi Administrasi',
            self::WAWANCARA => 'Wawancara',
            self::DITERIMA => 'Diterima',
            self::DITOLAK => 'Ditolak',
        };
    }

    /**
     * Daftar status lanjutan yang sah (maju lurus, tidak boleh mundur atau keluar dari status final).
     *
     * @return list<self>
     */
    public function allowedNextStatuses(): array
    {
        return match ($this) {
            self::TERDAFTAR => [self::SELEKSI_ADMINISTRASI, self::DITOLAK],
            self::SELEKSI_ADMINISTRASI => [self::WAWANCARA, self::DITOLAK],
            self::WAWANCARA => [self::DITERIMA, self::DITOLAK],
            self::DITERIMA, self::DITOLAK => [],
        };
    }

    public function canTransitionTo(self $next): bool
    {
        return in_array($next, $this->allowedNextStatuses(), true);
    }

    public function isFinal(): bool
    {
        return $this->allowedNextStatuses() === [];
    }

    /**
     * @return list<array{value: string, label: string}>
     */
    public function nextOptions(): array
    {
        return array_map(
            fn (self $status) => [
                'value' => $status->value,
                'label' => $status->label(),
            ],
            $this->allowedNextStatuses()
        );
    }

    /**
     * @return array<int, array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            fn (self $status) => [
                'value' => $status->value,
                'label' => $status->label(),
            ],
            self::cases()
        );
    }
}
