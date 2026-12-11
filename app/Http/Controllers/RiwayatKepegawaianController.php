<?php

namespace App\Http\Controllers;

use App\Models\KontrakSk;
use App\Models\Pegawai;
use App\Models\Pelatihan;
use App\Models\PengakhiranKerja;
use App\Models\RiwayatJabatan;
use App\Models\RiwayatPelanggaran;
use App\Models\Sertifikasi;
use App\Models\TargetPeningkatan;
use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeMasterWriter;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\Exceptions\MdmApiException;
use Carbon\Carbon;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\Rule;
use Symfony\Component\HttpFoundation\StreamedResponse;

/**
 * Pengelolaan seluruh riwayat kepegawaian Siklus 2 (FR-12 s.d. FR-17 & FR-19).
 *
 * Otorisasi sesuai Matriks 4.2 PRD:
 * - Tambah/Ubah (C, U): Kepala Sekolah (jenjangnya saja), Ketua SDM, Pimpinan Yayasan.
 * - Arsip (D): Hanya Ketua SDM dan Pimpinan Yayasan (Kepala Sekolah ditolak 403).
 * - Unduh berkas SK privat: Hanya peran & jenjang berwenang (NFR-02).
 */
class RiwayatKepegawaianController extends Controller
{
    // =========================================================================
    // FR-12: Kontrak dan SK
    // =========================================================================

    public function storeKontrakSk(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'nomor_sk' => ['required', 'string', 'max:100'],
            'jenis' => ['required', 'string', 'max:60'],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_berakhir' => ['nullable', 'date', 'after_or_equal:tanggal_mulai'],
            'status' => ['required', 'string', 'in:aktif,berakhir,dibatalkan'],
            'ubah_status_kepegawaian' => ['nullable', 'string', 'in:tetap,kontrak,honorer'],
            'akhiri_kontrak_lama' => ['nullable', 'boolean'],
            'berkas' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:2048'],
        ], [
            'nomor_sk.required' => 'Nomor SK/Kontrak wajib diisi.',
            'jenis.required' => 'Jenis SK/Kontrak wajib diisi.',
            'tanggal_mulai.required' => 'Tanggal mulai wajib diisi.',
            'tanggal_berakhir.after_or_equal' => 'Tanggal berakhir harus sama atau setelah tanggal mulai.',
            'berkas.mimes' => 'Berkas SK harus berformat PDF, JPG, JPEG, atau PNG.',
            'berkas.max' => 'Ukuran berkas maksimal 2 MB.',
        ]);

        $namaAsli = null;
        $lokasiBerkas = null;

        if ($request->hasFile('berkas')) {
            $file = $request->file('berkas');
            $namaAsli = $file->getClientOriginalName();
            $lokasiBerkas = $file->store("kontrak_sk/{$pegawai->id}", 'local');
        }

        $saved = $pegawai->kontrakSk()->create([
            'nomor_sk' => $validated['nomor_sk'],
            'jenis' => $validated['jenis'],
            'tanggal_mulai' => $validated['tanggal_mulai'],
            'tanggal_berakhir' => $validated['tanggal_berakhir'] ?? null,
            'status' => $validated['status'],
            'nama_berkas_asli' => $namaAsli,
            'lokasi_berkas' => $lokasiBerkas,
        ]);

        $statusNote = $this->applyStatusChangeFromSk(
            request: $request,
            pegawai: $pegawai,
            savedSk: $saved,
            newStatus: $validated['ubah_status_kepegawaian'] ?? null,
            closePrevious: (bool) ($validated['akhiri_kontrak_lama'] ?? false),
            referenceReader: $referenceReader,
            masterWriter: $masterWriter,
        );

        return back()->with('success', 'Data kontrak / SK berhasil ditambahkan.'.$statusNote);
    }

    public function updateKontrakSk(
        Request $request,
        Pegawai $pegawai,
        KontrakSk $kontrakSk,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($kontrakSk->pegawai_id, $pegawai);

        $validated = $request->validate([
            'nomor_sk' => ['required', 'string', 'max:100'],
            'jenis' => ['required', 'string', 'max:60'],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_berakhir' => ['nullable', 'date', 'after_or_equal:tanggal_mulai'],
            'status' => ['required', 'string', 'in:aktif,berakhir,dibatalkan'],
            'ubah_status_kepegawaian' => ['nullable', 'string', 'in:tetap,kontrak,honorer'],
            'akhiri_kontrak_lama' => ['nullable', 'boolean'],
            'berkas' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:2048'],
        ]);

        $updateData = [
            'nomor_sk' => $validated['nomor_sk'],
            'jenis' => $validated['jenis'],
            'tanggal_mulai' => $validated['tanggal_mulai'],
            'tanggal_berakhir' => $validated['tanggal_berakhir'] ?? null,
            'status' => $validated['status'],
        ];

        if ($request->hasFile('berkas')) {
            $file = $request->file('berkas');
            $updateData['nama_berkas_asli'] = $file->getClientOriginalName();
            $updateData['lokasi_berkas'] = $file->store("kontrak_sk/{$pegawai->id}", 'local');
        }

        $kontrakSk->update($updateData);

        $statusNote = $this->applyStatusChangeFromSk(
            request: $request,
            pegawai: $pegawai,
            savedSk: $kontrakSk->fresh(),
            newStatus: $validated['ubah_status_kepegawaian'] ?? null,
            closePrevious: (bool) ($validated['akhiri_kontrak_lama'] ?? false),
            referenceReader: $referenceReader,
            masterWriter: $masterWriter,
        );

        return back()->with('success', 'Data kontrak / SK berhasil diperbarui.'.$statusNote);
    }

    /**
     * Menutup kontrak status sebelumnya (opsional) serta memperbarui status kepegawaian
     * di HRIS dan menyelaraskannya ke Master Data (MDM) berdasarkan SK aktif yang diterbitkan.
     */
    private function applyStatusChangeFromSk(
        Request $request,
        Pegawai $pegawai,
        KontrakSk $savedSk,
        ?string $newStatus,
        bool $closePrevious,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): string {
        if ($savedSk->status !== 'aktif') {
            return '';
        }

        $notes = [];

        if ($closePrevious) {
            $previousActive = $pegawai->kontrakSk()
                ->aktif()
                ->where('id', '!=', $savedSk->id)
                ->where('status', 'aktif')
                ->get();

            $closedCount = 0;
            foreach ($previousActive as $prev) {
                if ($prev->isEmploymentStatusContract()) {
                    $prev->update(['status' => 'berakhir']);
                    $closedCount++;
                }
            }

            if ($closedCount > 0) {
                $notes[] = "{$closedCount} kontrak/SK status sebelumnya ditandai berakhir.";
            }
        }

        if ($newStatus !== null && $newStatus !== '') {
            $oldStatus = $pegawai->status_kepegawaian;
            if ($oldStatus !== $newStatus) {
                $pegawai->update(['status_kepegawaian' => $newStatus]);
            }

            $mdmSynced = false;
            $mdmWarning = null;

            try {
                $currentMaster = $referenceReader->findEmployeeById($pegawai->rujukan_master_id);
                if ($currentMaster !== null && $currentMaster->statusKepegawaian !== $newStatus) {
                    $pegawai->loadMissing('jenjang');
                    $unitId = $currentMaster->unitId ?: ($pegawai->jenjang->mdm_unit_id ?? $pegawai->jenjang->id);

                    $masterWriter->updateEmployee($pegawai->rujukan_master_id, [
                        'kategori' => $currentMaster->kategori,
                        'nik' => $currentMaster->nik,
                        'nama' => $currentMaster->nama,
                        'jenis_kelamin' => $currentMaster->jenisKelamin ?: 'L',
                        'tempat_lahir' => $currentMaster->tempatLahir,
                        'tanggal_lahir' => $currentMaster->tanggalLahir,
                        'unit_id' => $unitId,
                        'role' => $currentMaster->role,
                        'roles' => $currentMaster->roles,
                        'status_kepegawaian' => $newStatus,
                        'telepon' => $currentMaster->telepon,
                        'email' => $currentMaster->email,
                        'alamat' => $currentMaster->alamat,
                        'pendidikan_terakhir' => $pegawai->pendidikan_terakhir ?? $currentMaster->pendidikanTerakhir,
                        'tanggal_masuk' => $currentMaster->tanggalMasuk ?: ($pegawai->tanggal_mulai_kerja?->format('Y-m-d') ?? now()->format('Y-m-d')),
                        'is_aktif' => $currentMaster->isAktif,
                        'nip' => $currentMaster->nip,
                        'nuptk' => $currentMaster->nuptk,
                    ]);
                    $mdmSynced = true;
                }
            } catch (MdmApiException $exception) {
                $mdmWarning = $exception->getMessage();
            }

            AuditLogService::record(
                $request->user(),
                'kontrak_sk.status_pegawai_diperbarui',
                "Pegawai #{$pegawai->id} (SK {$savedSk->nomor_sk})",
                "Status kepegawaian: {$oldStatus} -> {$newStatus}".($mdmSynced ? ' (tersinkron ke MDM)' : '')
            );

            if ($mdmWarning !== null) {
                $notes[] = 'Status kepegawaian HRIS diperbarui menjadi '.ucfirst($newStatus)." (sinkronisasi MDM tertunda: {$mdmWarning}).";
            } else {
                $notes[] = 'Status kepegawaian diperbarui menjadi '.ucfirst($newStatus).($mdmSynced ? ' dan disinkronkan ke MDM.' : '.');
            }
        }

        return $notes === [] ? '' : ' '.implode(' ', $notes);
    }

    public function downloadKontrakSk(Pegawai $pegawai, KontrakSk $kontrakSk): StreamedResponse
    {
        $this->authorize('view', $pegawai);
        $this->ensureBelongsToPegawai($kontrakSk->pegawai_id, $pegawai);

        if (! $kontrakSk->lokasi_berkas || ! Storage::disk('local')->exists($kontrakSk->lokasi_berkas)) {
            abort(404, 'Berkas SK tidak ditemukan.');
        }

        return Storage::disk('local')->download(
            $kontrakSk->lokasi_berkas,
            $kontrakSk->nama_berkas_asli ?? basename($kontrakSk->lokasi_berkas)
        );
    }

    public function archiveKontrakSk(Pegawai $pegawai, KontrakSk $kontrakSk): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($kontrakSk->pegawai_id, $pegawai);

        if ($kontrakSk->diarsipkan_pada === null) {
            $kontrakSk->update(['diarsipkan_pada' => now()]);
        }

        return back()->with('success', 'Data kontrak / SK telah diarsipkan.');
    }

    // =========================================================================
    // FR-13: Riwayat Mutasi dan Promosi Jabatan
    // =========================================================================

    public function storeRiwayatJabatan(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'jabatan_lama_id' => ['nullable', 'integer', 'exists:jabatan,id'],
            'jabatan_baru_id' => ['nullable', 'integer', 'exists:jabatan,id'],
            'unit_lama' => ['nullable', 'string', 'max:120'],
            'unit_baru' => ['nullable', 'string', 'max:120'],
            'jenis_perubahan' => ['required', 'string', 'in:promosi,mutasi,rotasi,pengangkatan'],
            'tanggal_efektif' => ['required', 'date'],
            'tanggal_selesai' => ['nullable', 'date', 'after_or_equal:tanggal_efektif'],
            'sk_id' => [
                'nullable',
                'integer',
                Rule::exists('kontrak_sk', 'id')->where('pegawai_id', $pegawai->id),
            ],
            'keterangan' => ['nullable', 'string', 'max:500'],
            'akhiri_jabatan_lama' => ['nullable', 'boolean'],
        ], [
            'jenis_perubahan.required' => 'Jenis perubahan wajib dipilih.',
            'tanggal_efektif.required' => 'Tanggal efektif wajib diisi.',
        ]);

        $closePrevious = (bool) ($validated['akhiri_jabatan_lama'] ?? false);
        unset($validated['akhiri_jabatan_lama']);

        $created = $pegawai->riwayatJabatan()->create($validated);

        $closedNote = '';
        if ($closePrevious) {
            $efektifBaru = Carbon::parse($validated['tanggal_efektif'])->startOfDay();
            $tanggalTutupDefault = $efektifBaru->copy()->subDay();

            $previousActive = $pegawai->riwayatJabatan()
                ->aktif()
                ->where('id', '!=', $created->id)
                ->whereNotNull('jabatan_baru_id')
                ->whereNull('tanggal_selesai')
                ->get();

            $closedCount = 0;
            foreach ($previousActive as $prev) {
                $tanggalTutup = $prev->tanggal_efektif !== null && $tanggalTutupDefault->lt($prev->tanggal_efektif)
                    ? $prev->tanggal_efektif->format('Y-m-d')
                    : $tanggalTutupDefault->format('Y-m-d');

                $prev->update(['tanggal_selesai' => $tanggalTutup]);
                $closedCount++;
            }

            if ($closedCount > 0) {
                $closedNote = " {$closedCount} masa jabatan sebelumnya otomatis ditutup.";
            }
        }

        return back()->with('success', 'Riwayat mutasi / promosi jabatan berhasil ditambahkan.'.$closedNote);
    }

    public function updateRiwayatJabatan(Request $request, Pegawai $pegawai, RiwayatJabatan $riwayatJabatan): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($riwayatJabatan->pegawai_id, $pegawai);

        $validated = $request->validate([
            'jabatan_lama_id' => ['nullable', 'integer', 'exists:jabatan,id'],
            'jabatan_baru_id' => ['nullable', 'integer', 'exists:jabatan,id'],
            'unit_lama' => ['nullable', 'string', 'max:120'],
            'unit_baru' => ['nullable', 'string', 'max:120'],
            'jenis_perubahan' => ['required', 'string', 'in:promosi,mutasi,rotasi,pengangkatan'],
            'tanggal_efektif' => ['required', 'date'],
            'tanggal_selesai' => ['nullable', 'date', 'after_or_equal:tanggal_efektif'],
            'sk_id' => [
                'nullable',
                'integer',
                Rule::exists('kontrak_sk', 'id')->where('pegawai_id', $pegawai->id),
            ],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ]);

        $riwayatJabatan->update($validated);

        return back()->with('success', 'Riwayat mutasi / promosi jabatan berhasil diperbarui.');
    }

    public function archiveRiwayatJabatan(Pegawai $pegawai, RiwayatJabatan $riwayatJabatan): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($riwayatJabatan->pegawai_id, $pegawai);

        if ($riwayatJabatan->diarsipkan_pada === null) {
            $riwayatJabatan->update(['diarsipkan_pada' => now()]);
        }

        return back()->with('success', 'Riwayat jabatan telah diarsipkan.');
    }

    // =========================================================================
    // FR-14: Riwayat Pelanggaran dan Hukuman
    // =========================================================================

    public function storePelanggaran(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'jenis' => ['required', 'string', 'max:120'],
            'tingkat' => ['required', 'string', 'in:ringan,sedang,berat'],
            'sanksi' => ['required', 'string', 'max:200'],
            'tanggal' => ['required', 'date'],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ], [
            'jenis.required' => 'Jenis pelanggaran wajib diisi.',
            'tingkat.required' => 'Tingkat pelanggaran wajib dipilih.',
            'sanksi.required' => 'Sanksi wajib diisi.',
            'tanggal.required' => 'Tanggal pelanggaran wajib diisi.',
        ]);

        $pegawai->riwayatPelanggaran()->create($validated);

        return back()->with('success', 'Riwayat pelanggaran berhasil dicatat.');
    }

    public function updatePelanggaran(Request $request, Pegawai $pegawai, RiwayatPelanggaran $pelanggaran): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($pelanggaran->pegawai_id, $pegawai);

        $validated = $request->validate([
            'jenis' => ['required', 'string', 'max:120'],
            'tingkat' => ['required', 'string', 'in:ringan,sedang,berat'],
            'sanksi' => ['required', 'string', 'max:200'],
            'tanggal' => ['required', 'date'],
            'keterangan' => ['nullable', 'string', 'max:500'],
        ]);

        $pelanggaran->update($validated);

        return back()->with('success', 'Riwayat pelanggaran berhasil diperbarui.');
    }

    public function archivePelanggaran(Pegawai $pegawai, RiwayatPelanggaran $pelanggaran): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($pelanggaran->pegawai_id, $pegawai);

        if ($pelanggaran->diarsipkan_pada === null) {
            $pelanggaran->update(['diarsipkan_pada' => now()]);
        }

        return back()->with('success', 'Riwayat pelanggaran telah diarsipkan.');
    }

    // =========================================================================
    // FR-15 (Must): Pelatihan
    // =========================================================================

    public function storePelatihan(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:160'],
            'penyelenggara' => ['required', 'string', 'max:140'],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after_or_equal:tanggal_mulai'],
            'jam' => ['required', 'integer', 'min:1', 'max:1000'],
            'status' => ['required', 'string', 'in:selesai,sedang_berjalan,dibatalkan'],
        ], [
            'nama.required' => 'Nama pelatihan wajib diisi.',
            'penyelenggara.required' => 'Penyelenggara wajib diisi.',
            'tanggal_selesai.after_or_equal' => 'Tanggal selesai harus sama atau setelah tanggal mulai.',
            'jam.min' => 'Durasi pelatihan minimal 1 jam.',
        ]);

        $pegawai->pelatihan()->create($validated);

        return back()->with('success', 'Riwayat pelatihan berhasil ditambahkan.');
    }

    public function updatePelatihan(Request $request, Pegawai $pegawai, Pelatihan $pelatihan): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($pelatihan->pegawai_id, $pegawai);

        $validated = $request->validate([
            'nama' => ['required', 'string', 'max:160'],
            'penyelenggara' => ['required', 'string', 'max:140'],
            'tanggal_mulai' => ['required', 'date'],
            'tanggal_selesai' => ['required', 'date', 'after_or_equal:tanggal_mulai'],
            'jam' => ['required', 'integer', 'min:1', 'max:1000'],
            'status' => ['required', 'string', 'in:selesai,sedang_berjalan,dibatalkan'],
        ]);

        $pelatihan->update($validated);

        return back()->with('success', 'Riwayat pelatihan berhasil diperbarui.');
    }

    public function archivePelatihan(Pegawai $pegawai, Pelatihan $pelatihan): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($pelatihan->pegawai_id, $pegawai);

        if ($pelatihan->diarsipkan_pada === null) {
            $pelatihan->update(['diarsipkan_pada' => now()]);
        }

        return back()->with('success', 'Riwayat pelatihan telah diarsipkan.');
    }

    // =========================================================================
    // FR-16: Sertifikasi Guru / Pegawai
    // =========================================================================

    public function storeSertifikasi(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'jenis' => ['required', 'string', 'max:120'],
            'nomor' => ['required', 'string', 'max:100'],
            'tanggal_terbit' => ['required', 'date'],
            'masa_berlaku' => ['nullable', 'date', 'after_or_equal:tanggal_terbit'],
            'status' => ['required', 'string', 'in:berlaku,kedaluwarsa,proses'],
        ], [
            'jenis.required' => 'Jenis sertifikasi wajib diisi.',
            'nomor.required' => 'Nomor sertifikat wajib diisi.',
            'tanggal_terbit.required' => 'Tanggal terbit wajib diisi.',
        ]);

        $pegawai->sertifikasi()->create($validated);

        return back()->with('success', 'Data sertifikasi berhasil ditambahkan.');
    }

    public function updateSertifikasi(Request $request, Pegawai $pegawai, Sertifikasi $sertifikasi): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($sertifikasi->pegawai_id, $pegawai);

        $validated = $request->validate([
            'jenis' => ['required', 'string', 'max:120'],
            'nomor' => ['required', 'string', 'max:100'],
            'tanggal_terbit' => ['required', 'date'],
            'masa_berlaku' => ['nullable', 'date', 'after_or_equal:tanggal_terbit'],
            'status' => ['required', 'string', 'in:berlaku,kedaluwarsa,proses'],
        ]);

        $sertifikasi->update($validated);

        return back()->with('success', 'Data sertifikasi berhasil diperbarui.');
    }

    public function archiveSertifikasi(Pegawai $pegawai, Sertifikasi $sertifikasi): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($sertifikasi->pegawai_id, $pegawai);

        if ($sertifikasi->diarsipkan_pada === null) {
            $sertifikasi->update(['diarsipkan_pada' => now()]);
        }

        return back()->with('success', 'Data sertifikasi telah diarsipkan.');
    }

    // =========================================================================
    // FR-17: Pengakhiran Hubungan Kerja (1:1 per pegawai — khusus SDM Yayasan & Admin)
    // =========================================================================

    public function storePengakhiran(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $this->authorize('terminate', $pegawai);
        $this->ensureNotArchived($pegawai);

        if ($pegawai->pengakhiranKerja()->exists()) {
            return back()->withErrors([
                'pengakhiran' => 'Pengakhiran hubungan kerja untuk pegawai ini sudah tercatat.',
            ]);
        }

        $validated = $request->validate([
            'jenis' => ['required', 'string', 'in:pensiun,meninggal,mengundurkan_diri,diberhentikan,lainnya'],
            'tanggal' => ['required', 'date'],
            'nomor_sk' => ['nullable', 'string', 'max:100'],
            'keterangan' => ['nullable', 'string', 'max:500'],
            'berkas' => ['nullable', 'file', 'mimes:pdf,jpg,jpeg,png', 'max:2048'],
        ], [
            'jenis.required' => 'Jenis pengakhiran kerja wajib dipilih.',
            'tanggal.required' => 'Tanggal pengakhiran kerja wajib diisi.',
            'berkas.mimes' => 'Berkas pengakhiran harus berformat PDF, JPG, JPEG, atau PNG.',
            'berkas.max' => 'Ukuran berkas pengakhiran maksimal 2 MB.',
        ]);

        $namaAsli = null;
        $lokasiBerkas = null;
        if ($request->hasFile('berkas')) {
            $file = $request->file('berkas');
            $namaAsli = $file->getClientOriginalName();
            $lokasiBerkas = $file->store("pengakhiran_kerja/{$pegawai->id}", 'local');
        }

        $tanggalEfektif = Carbon::parse($validated['tanggal'])->startOfDay();
        $nomorSk = isset($validated['nomor_sk']) && trim((string) $validated['nomor_sk']) !== ''
            ? trim((string) $validated['nomor_sk'])
            : null;

        PengakhiranKerja::create([
            'pegawai_id' => $pegawai->id,
            'jenis' => $validated['jenis'],
            'tanggal' => $validated['tanggal'],
            'nomor_sk' => $nomorSk,
            'keterangan' => $validated['keterangan'] ?? null,
            'nama_berkas_asli' => $namaAsli,
            'lokasi_berkas' => $lokasiBerkas,
            'dicatat_oleh' => $request->user()->id,
        ]);

        // 1. Tutup seluruh Kontrak / SK aktif di HRIS agar tidak lagi memicu pengingat H-30.
        $closedKontrakCount = 0;
        $activeContracts = $pegawai->kontrakSk()
            ->aktif()
            ->where('status', 'aktif')
            ->get();

        foreach ($activeContracts as $kontrak) {
            $updatePayload = ['status' => 'berakhir'];
            if (
                $kontrak->tanggal_mulai !== null
                && $tanggalEfektif->gte($kontrak->tanggal_mulai->copy()->startOfDay())
                && ($kontrak->tanggal_berakhir === null || $kontrak->tanggal_berakhir->copy()->startOfDay()->gt($tanggalEfektif))
            ) {
                $updatePayload['tanggal_berakhir'] = $tanggalEfektif->format('Y-m-d');
            }
            $kontrak->update($updatePayload);
            $closedKontrakCount++;
        }

        // 2. Tutup seluruh Jabatan Struktural yang masih aktif agar tidak tampil sebagai pemegang aktif.
        $closedJabatanCount = 0;
        $activePositions = $pegawai->riwayatJabatan()
            ->aktif()
            ->where(function ($query) use ($tanggalEfektif): void {
                $query->whereNull('tanggal_selesai')
                    ->orWhereDate('tanggal_selesai', '>', $tanggalEfektif->format('Y-m-d'));
            })
            ->get();

        foreach ($activePositions as $posisi) {
            $closeDate = $posisi->tanggal_efektif !== null && $tanggalEfektif->lt($posisi->tanggal_efektif->copy()->startOfDay())
                ? $posisi->tanggal_efektif->format('Y-m-d')
                : $tanggalEfektif->format('Y-m-d');
            $posisi->update(['tanggal_selesai' => $closeDate]);
            $closedJabatanCount++;
        }

        // 3. Sinkronkan status is_aktif = false ke Master Data (MDM) tanpa menghapus data atau riwayat guru-mapel.
        [$mdmSynced, $mdmWarning] = $this->syncActiveFlagToMdm(
            pegawai: $pegawai,
            isAktif: false,
            referenceReader: $referenceReader,
            masterWriter: $masterWriter,
        );

        $detailParts = [
            "Jenis: {$validated['jenis']}",
            "Tanggal: {$validated['tanggal']}",
        ];
        if ($nomorSk !== null) {
            $detailParts[] = "SK: {$nomorSk}";
        }
        $detailParts[] = "Kontrak ditutup: {$closedKontrakCount}";
        $detailParts[] = "Jabatan ditutup: {$closedJabatanCount}";
        $detailParts[] = $mdmSynced
            ? 'MDM: is_aktif=false tersinkron'
            : ($mdmWarning !== null ? "MDM tertunda: {$mdmWarning}" : 'MDM: sudah nonaktif / tidak berubah');

        AuditLogService::record(
            $request->user(),
            'pegawai.pengakhiran_kerja',
            "Pegawai #{$pegawai->id} (MDM #{$pegawai->rujukan_master_id})",
            implode(' | ', $detailParts)
        );

        $notes = [];
        if ($closedKontrakCount > 0) {
            $notes[] = "{$closedKontrakCount} kontrak/SK aktif ditutup.";
        }
        if ($closedJabatanCount > 0) {
            $notes[] = "{$closedJabatanCount} jabatan struktural aktif ditutup.";
        }
        if ($mdmSynced) {
            $notes[] = 'Status pegawai di Master Data (MDM) disinkronkan menjadi Nonaktif.';
        } elseif ($mdmWarning !== null) {
            $notes[] = "Sinkronisasi Nonaktif ke MDM tertunda ({$mdmWarning}).";
        }

        $suffix = $notes === [] ? '' : ' '.implode(' ', $notes);

        return back()->with(
            'success',
            'Pengakhiran hubungan kerja berhasil dicatat. Pegawai kini berstatus nonaktif dan dikeluarkan dari kandidat promosi.'.$suffix
        );
    }

    public function downloadPengakhiran(Pegawai $pegawai): StreamedResponse
    {
        $this->authorize('view', $pegawai);

        $pengakhiran = $pegawai->pengakhiranKerja;
        if (! $pengakhiran || ! $pengakhiran->lokasi_berkas || ! Storage::disk('local')->exists($pengakhiran->lokasi_berkas)) {
            abort(404, 'Berkas pengakhiran kerja tidak ditemukan.');
        }

        return Storage::disk('local')->download(
            $pengakhiran->lokasi_berkas,
            $pengakhiran->nama_berkas_asli ?: 'berkas-pengakhiran.pdf'
        );
    }

    public function cancelPengakhiran(
        Request $request,
        Pegawai $pegawai,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): RedirectResponse {
        $this->authorize('terminate', $pegawai);
        $this->ensureNotArchived($pegawai);

        $pengakhiran = $pegawai->pengakhiranKerja;
        if (! $pengakhiran) {
            return back()->with('error', 'Pegawai ini tidak memiliki catatan pengakhiran kerja yang dapat dibatalkan.');
        }

        $validated = $request->validate([
            'alasan' => ['required', 'string', 'min:5', 'max:500'],
        ], [
            'alasan.required' => 'Alasan pembatalan pengakhiran kerja wajib diisi.',
            'alasan.min' => 'Alasan pembatalan minimal 5 karakter.',
        ]);

        $snapshotSummary = sprintf(
            'Jenis sebelumnya: %s, Tanggal: %s%s',
            $pengakhiran->jenis,
            $pengakhiran->tanggal?->format('Y-m-d') ?? '-',
            $pengakhiran->nomor_sk ? ", SK: {$pengakhiran->nomor_sk}" : ''
        );

        if ($pengakhiran->lokasi_berkas && Storage::disk('local')->exists($pengakhiran->lokasi_berkas)) {
            Storage::disk('local')->delete($pengakhiran->lokasi_berkas);
        }

        $pengakhiran->delete();

        [$mdmSynced, $mdmWarning] = $this->syncActiveFlagToMdm(
            pegawai: $pegawai,
            isAktif: true,
            referenceReader: $referenceReader,
            masterWriter: $masterWriter,
        );

        AuditLogService::record(
            $request->user(),
            'pegawai.pengakhiran_dibatalkan',
            "Pegawai #{$pegawai->id} (MDM #{$pegawai->rujukan_master_id})",
            "{$snapshotSummary} | Alasan: {$validated['alasan']} | ".($mdmSynced ? 'MDM: is_aktif=true tersinkron' : ($mdmWarning ? "MDM tertunda: {$mdmWarning}" : 'MDM: sudah aktif'))
        );

        $mdmMessage = $mdmSynced
            ? ' Status pegawai di Master Data (MDM) dikembalikan menjadi Aktif.'
            : ($mdmWarning !== null ? " Sinkronisasi Aktif ke MDM tertunda ({$mdmWarning})." : '');

        return back()->with(
            'success',
            'Pengakhiran kerja berhasil dibatalkan dan pegawai kembali berstatus aktif.'.$mdmMessage.' Periksa kembali Kontrak/SK atau Jabatan Struktural jika perlu diaktifkan ulang.'
        );
    }

    /**
     * Menyelaraskan satu atribut saja (is_aktif) pada Master Data (MDM) tanpa mengubah identitas dasar
     * dan tanpa menghapus riwayat guru-mapel yang bersifat historis per tahun ajaran.
     *
     * @return array{0: bool, 1: string|null} [synced, warning]
     */
    private function syncActiveFlagToMdm(
        Pegawai $pegawai,
        bool $isAktif,
        EmployeeReferenceReader $referenceReader,
        EmployeeMasterWriter $masterWriter
    ): array {
        try {
            $currentMaster = $referenceReader->findEmployeeById($pegawai->rujukan_master_id);
            if ($currentMaster === null || $currentMaster->isAktif === $isAktif) {
                return [false, null];
            }

            $pegawai->loadMissing('jenjang');
            $unitId = $currentMaster->unitId ?: ($pegawai->jenjang->mdm_unit_id ?? $pegawai->jenjang->id);

            $masterWriter->updateEmployee($pegawai->rujukan_master_id, [
                'kategori' => $currentMaster->kategori,
                'nik' => $currentMaster->nik,
                'nama' => $currentMaster->nama,
                'jenis_kelamin' => $currentMaster->jenisKelamin ?: 'L',
                'tempat_lahir' => $currentMaster->tempatLahir,
                'tanggal_lahir' => $currentMaster->tanggalLahir,
                'unit_id' => $unitId,
                'role' => $currentMaster->role,
                'roles' => $currentMaster->roles,
                'status_kepegawaian' => $currentMaster->statusKepegawaian ?: $pegawai->status_kepegawaian,
                'telepon' => $currentMaster->telepon,
                'email' => $currentMaster->email,
                'alamat' => $currentMaster->alamat,
                'pendidikan_terakhir' => $pegawai->pendidikan_terakhir ?? $currentMaster->pendidikanTerakhir,
                'tanggal_masuk' => $currentMaster->tanggalMasuk ?: ($pegawai->tanggal_mulai_kerja?->format('Y-m-d') ?? now()->format('Y-m-d')),
                'is_aktif' => $isAktif,
                'nip' => $currentMaster->nip,
                'nuptk' => $currentMaster->nuptk,
            ]);

            return [true, null];
        } catch (MdmApiException $exception) {
            return [false, $exception->getMessage()];
        }
    }

    // =========================================================================
    // FR-15 (Should): Target Peningkatan Kompetensi
    // =========================================================================

    public function storeTarget(Request $request, Pegawai $pegawai): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);

        $validated = $request->validate([
            'target' => ['required', 'string', 'max:200'],
            'target_selesai' => ['required', 'date'],
            'progres' => ['required', 'integer', 'min:0', 'max:100'],
            'status' => ['required', 'string', 'in:berjalan,tercapai,tertunda'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ], [
            'target.required' => 'Uraian target peningkatan wajib diisi.',
            'target_selesai.required' => 'Tanggal target selesai wajib diisi.',
        ]);

        $target = $pegawai->targetPeningkatan()->create($validated);

        AuditLogService::record(
            $request->user(),
            'target_peningkatan.dibuat',
            "Pegawai #{$pegawai->id} — Target #{$target->id}",
            "{$target->target} ({$target->progres}%)"
        );

        return back()->with('success', 'Target peningkatan kompetensi berhasil ditambahkan.');
    }

    public function updateTarget(Request $request, Pegawai $pegawai, TargetPeningkatan $targetPeningkatan): RedirectResponse
    {
        $this->authorize('update', $pegawai);
        $this->ensureNotArchived($pegawai);
        $this->ensureBelongsToPegawai($targetPeningkatan->pegawai_id, $pegawai);

        $validated = $request->validate([
            'target' => ['required', 'string', 'max:200'],
            'target_selesai' => ['required', 'date'],
            'progres' => ['required', 'integer', 'min:0', 'max:100'],
            'status' => ['required', 'string', 'in:berjalan,tercapai,tertunda'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ]);

        $targetPeningkatan->update($validated);

        AuditLogService::record(
            $request->user(),
            'target_peningkatan.diubah',
            "Pegawai #{$pegawai->id} — Target #{$targetPeningkatan->id}",
            "{$targetPeningkatan->target} ({$targetPeningkatan->progres}%, {$targetPeningkatan->status})"
        );

        return back()->with('success', 'Target peningkatan kompetensi berhasil diperbarui.');
    }

    public function archiveTarget(Request $request, Pegawai $pegawai, TargetPeningkatan $targetPeningkatan): RedirectResponse
    {
        $this->authorize('archive', $pegawai);
        $this->ensureBelongsToPegawai($targetPeningkatan->pegawai_id, $pegawai);

        if ($targetPeningkatan->diarsipkan_pada === null) {
            $targetPeningkatan->update(['diarsipkan_pada' => now()]);
            AuditLogService::record(
                $request->user(),
                'target_peningkatan.diarsipkan',
                "Pegawai #{$pegawai->id} — Target #{$targetPeningkatan->id}"
            );
        }

        return back()->with('success', 'Target peningkatan kompetensi telah diarsipkan.');
    }

    private function ensureBelongsToPegawai(int $ownerPegawaiId, Pegawai $pegawai): void
    {
        if ($ownerPegawaiId !== $pegawai->id) {
            abort(404, 'Data riwayat tidak sesuai dengan pegawai yang diminta.');
        }
    }

    private function ensureNotArchived(Pegawai $pegawai): void
    {
        if ($pegawai->diarsipkan_pada !== null) {
            abort(403, 'Data pegawai yang sudah diarsipkan tidak dapat diubah.');
        }
    }
}
