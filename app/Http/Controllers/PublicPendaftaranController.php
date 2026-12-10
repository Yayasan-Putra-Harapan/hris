<?php

namespace App\Http\Controllers;

use App\Enums\StatusPendaftaran;
use App\Models\BerkasPendaftaran;
use App\Models\Jenjang;
use App\Models\Pendaftaran;
use App\Models\RiwayatStatusPendaftaran;
use App\Services\MasterData\MasterDataLinkService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Formulir pendaftaran publik untuk Pelamar (FR-08).
 *
 * Catatan PRD Bagian 14 (#7) & Asumsi A7:
 * Pelamar mengisi formulir sendiri tanpa hak akses internal.
 * Akun/dashboard pelamar belum dibuat sebelum ada keputusan resmi.
 */
class PublicPendaftaranController extends Controller
{
    public function create(): Response
    {
        return Inertia::render('Public/Pendaftaran', [
            'jenjangList' => Jenjang::query()
                ->where('aktif', true)
                ->orderBy('id')
                ->get(['id', 'kode', 'nama']),
            'pendidikanOptions' => ['S3', 'S2', 'S1', 'D3', 'SMA/MA/SMK/MAK'],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'nama_pelamar' => ['required', 'string', 'max:120'],
            'telepon' => ['required', 'string', 'regex:/^(\+62|62|0)[0-9]{8,15}$/'],
            'email' => ['required', 'email', 'max:120'],
            'pendidikan_terakhir' => [
                'required',
                'string',
                'max:50',
                function (string $attribute, mixed $value, \Closure $fail): void {
                    if (! MasterDataLinkService::isValidPendidikan((string) $value)) {
                        $fail('Pendidikan terakhir harus memuat jenjang baku (S3, S2, S1, D3, atau SMA/MA/SMK/MAK).');
                    }
                },
            ],
            'jenjang_id' => ['required', 'integer', 'exists:jenjang,id'],
            'posisi' => ['required', 'string', 'max:120'],
            'berkas' => ['nullable', 'array', 'max:5'],
            'berkas.*.jenis' => ['required_with:berkas.*.file', 'string', 'max:60'],
            'berkas.*.file' => ['required_with:berkas.*.jenis', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:2048'],
        ], [
            'nama_pelamar.required' => 'Nama lengkap pelamar wajib diisi.',
            'telepon.required' => 'Nomor telepon wajib diisi.',
            'telepon.regex' => 'Format telepon harus diawali 0, 62, atau +62 diikuti 8–15 angka.',
            'email.required' => 'Alamat surel (email) wajib diisi.',
            'email.email' => 'Format alamat surel (email) tidak valid.',
            'pendidikan_terakhir.required' => 'Pendidikan terakhir wajib dipilih.',
            'jenjang_id.required' => 'Jenjang tujuan wajib dipilih.',
            'posisi.required' => 'Posisi yang dilamar wajib diisi.',
            'berkas.*.file.mimes' => 'Format berkas harus PDF, JPG, JPEG, atau PNG.',
            'berkas.*.file.max' => 'Ukuran setiap berkas maksimal 2 MB.',
        ]);

        $telepon = trim($validated['telepon']);
        $email = trim($validated['email']);

        $pendaftaran = DB::transaction(function () use ($validated, $request, $telepon, $email): Pendaftaran {
            $pendaftaran = Pendaftaran::create([
                'nama_pelamar' => $validated['nama_pelamar'],
                'telepon' => $telepon,
                'email' => $email,
                'kontak' => "{$telepon} / {$email}",
                'pendidikan_terakhir' => $validated['pendidikan_terakhir'],
                'jenjang_id' => $validated['jenjang_id'],
                'posisi' => $validated['posisi'],
                'status' => StatusPendaftaran::TERDAFTAR,
                'tanggal_daftar' => now()->toDateString(),
            ]);

            RiwayatStatusPendaftaran::create([
                'pendaftaran_id' => $pendaftaran->id,
                'status_lama' => null,
                'status_baru' => StatusPendaftaran::TERDAFTAR->value,
                'catatan' => 'Pendaftaran dikirim melalui formulir pelamar.',
                'diubah_oleh' => null,
                'diubah_pada' => now(),
            ]);

            $uploadedItems = $request->input('berkas', []);
            foreach ($uploadedItems as $index => $item) {
                $file = $request->file("berkas.{$index}.file");
                if (! $file) {
                    continue;
                }

                // Disimpan di disk lokal privat (NFR-02), hanya dapat diunduh peran berwenang.
                $storedPath = $file->store("pendaftaran/{$pendaftaran->id}", 'local');

                BerkasPendaftaran::create([
                    'pendaftaran_id' => $pendaftaran->id,
                    'jenis' => (string) ($item['jenis'] ?? 'Berkas Persyaratan'),
                    'nama_asli' => $file->getClientOriginalName(),
                    'lokasi_berkas' => $storedPath,
                    'ukuran_byte' => (int) $file->getSize(),
                ]);
            }

            return $pendaftaran;
        });

        return redirect()
            ->route('public.pendaftaran.create')
            ->with('success', "Pendaftaran atas nama {$pendaftaran->nama_pelamar} berhasil disimpan (Nomor Pendaftaran #{$pendaftaran->id}, status: Terdaftar).");
    }
}
