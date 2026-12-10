<?php

namespace App\Models;

use App\Enums\UserRole;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;

class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
        'peran',
        'jenjang_id',
        'aktif',
    ];

    /**
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'peran' => UserRole::class,
            'jenjang_id' => 'integer',
            'aktif' => 'boolean',
        ];
    }

    public function jenjang(): BelongsTo
    {
        return $this->belongsTo(Jenjang::class, 'jenjang_id');
    }

    public function isKepalaSekolah(): bool
    {
        return $this->peran === UserRole::KEPALA_SEKOLAH;
    }

    public function isKetuaSdm(): bool
    {
        return $this->peran === UserRole::KETUA_SDM;
    }

    public function isPimpinanYayasan(): bool
    {
        return $this->peran === UserRole::PIMPINAN_YAYASAN;
    }

    public function hasAllJenjangAccess(): bool
    {
        return $this->peran?->hasAllJenjangAccess() ?? false;
    }

    public function canArchive(): bool
    {
        return $this->peran?->canArchive() ?? false;
    }

    public function canAccessJenjang(int $jenjangId): bool
    {
        if ($this->hasAllJenjangAccess()) {
            return true;
        }

        return $this->jenjang_id !== null && $this->jenjang_id === $jenjangId;
    }
}
