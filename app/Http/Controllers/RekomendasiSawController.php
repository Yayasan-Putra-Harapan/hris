<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Pegawai;
use App\Models\Perhitungan;
use App\Models\PerhitunganDetail;
use App\Models\PerhitunganKandidat;
use App\Models\SkemaJabatan;
use App\Models\SkemaKriteria;
use App\Services\AuditLogService;
use App\Services\MasterData\Contracts\EmployeeReferenceReader;
use App\Services\MasterData\DTO\EmployeeReferenceData;
use App\Services\MasterData\Exceptions\MdmApiException;
use App\Services\Saw\CandidateRatingService;
use App\Services\Saw\SawService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RekomendasiSawController extends Controller
{
    public function create(
        Request $request,
        EmployeeReferenceReader $referenceReader,
        CandidateRatingService $ratingService
    ): Response {
        $user = $request->user();
        $this->authorize('accessRunner', Perhitungan::class);

        $eligibleJabatanQuery = Jabatan::query()
            ->with('jenjang')
            ->where('aktif', true)
            ->orderBy('jenjang_id')
            ->orderBy('nama');

        if ($user->isKetuaSdm()) {
            $eligibleJabatanQuery->where('is_kepala_sekolah', true);
        } elseif ($user->isKepalaSekolah()) {
            $eligibleJabatanQuery
                ->where('is_kepala_sekolah', false)
                ->where('jenjang_id', $user->jenjang_id);
        }

        $skemaMap = SkemaJabatan::query()
            ->withCount('skemaKriteria')
            ->get()
            ->keyBy('jabatan_id');

        $jabatanList = $eligibleJabatanQuery->get()->map(function (Jabatan $jabatan) use ($skemaMap) {
            $skema = $skemaMap->get($jabatan->id);

            return [
                'id' => $jabatan->id,
                'nama' => $jabatan->nama,
                'jenjang_id' => $jabatan->jenjang_id,
                'jenjang_kode' => $jabatan->jenjang->kode,
                'jenjang_nama' => $jabatan->jenjang->nama,
                'has_valid_scheme' => $skema !== null && $skema->skema_kriteria_count >= 2,
                'kriteria_count' => $skema?->skema_kriteria_count ?? 0,
            ];
        })->values();

        $selectedJabatanId = $request->integer('jabatan_id')
            ?: ($jabatanList->firstWhere('has_valid_scheme', true)['id'] ?? null);

        $selectedJabatan = $selectedJabatanId ? Jabatan::query()->with('jenjang')->find($selectedJabatanId) : null;
        if ($selectedJabatan) {
            $this->authorize('runForJabatan', [Perhitungan::class, $selectedJabatan]);
        }

        $skema = $selectedJabatan
            ? SkemaJabatan::query()
                ->where('jabatan_id', $selectedJabatan->id)
                ->where('jenjang_id', $selectedJabatan->jenjang_id)
                ->with(['skemaKriteria.kriteria', 'skemaKriteria.tingkat'])
                ->first()
            : null;

        // Ambil daftar kandidat aktif sesuai kewenangan (FR-17 & FR-26)
        $candidatesQuery = Pegawai::query()
            ->with('jenjang')
            ->kandidatAktif()
            ->forUser($user)
            ->orderBy('jenjang_id')
            ->orderBy('id');

        if ($selectedJabatan && $user->isKepalaSekolah()) {
            $candidatesQuery->where('jenjang_id', $selectedJabatan->jenjang_id);
        }

        $candidateModels = $candidatesQuery->get();

        $masterMap = [];
        $mdmError = null;
        try {
            $masterCollection = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());

            foreach ($masterCollection as $emp) {
                $masterMap[$emp->id] = $emp;
            }
        } catch (MdmApiException $exception) {
            $mdmError = $exception->getMessage();
        }

        $availableCandidates = $candidateModels->map(function (Pegawai $pegawai) use ($masterMap) {
            /** @var EmployeeReferenceData|null $master */
            $master = $masterMap[$pegawai->rujukan_master_id] ?? null;

            return [
                'id' => $pegawai->id,
                'rujukan_master_id' => $pegawai->rujukan_master_id,
                'nama' => $master?->nama ?? "Pegawai Rujukan #{$pegawai->rujukan_master_id}",
                'nip' => $master?->nip,
                'jenjang_id' => $pegawai->jenjang_id,
                'jenjang_kode' => $pegawai->jenjang->kode,
                'status_kepegawaian' => $pegawai->status_kepegawaian,
                'pendidikan_terakhir' => $pegawai->pendidikan_terakhir,
            ];
        })->values();

        $selectedCandidateIds = array_values(array_filter(
            array_map('intval', (array) $request->input('kandidat_ids', [])),
            fn (int $id) => $id > 0
        ));

        $preview = null;
        if ($skema && $skema->skemaKriteria->count() >= 2 && count($selectedCandidateIds) > 0) {
            $pickedModels = $candidateModels->whereIn('id', $selectedCandidateIds)->values();
            $preview = $ratingService->evaluateCandidates($skema, $pickedModels, $masterMap);
        }

        return Inertia::render('Rekomendasi/Index', [
            'jabatanList' => $jabatanList,
            'selectedJabatanId' => $selectedJabatan?->id,
            'skema' => $skema ? [
                'id' => $skema->id,
                'skala_maks' => $skema->skala_maks,
                'mode_bobot' => $skema->mode_bobot,
                'kriteria' => $skema->skemaKriteria->map(fn (SkemaKriteria $sk) => [
                    'kode' => $sk->kriteria->kode,
                    'nama' => $sk->kriteria->nama,
                    'jenis' => $sk->kriteria->jenis,
                    'bobot' => $sk->bobot,
                    'bobot_persen' => round($sk->bobot * 100, 4),
                    'jumlah_tingkat' => $sk->tingkat->count(),
                ])->values(),
            ] : null,
            'availableCandidates' => $availableCandidates,
            'selectedCandidateIds' => $selectedCandidateIds,
            'preview' => $preview,
            'mdmError' => $mdmError,
        ]);
    }

    public function store(
        Request $request,
        EmployeeReferenceReader $referenceReader,
        CandidateRatingService $ratingService,
        SawService $sawService
    ): RedirectResponse {
        $user = $request->user();
        $this->authorize('accessRunner', Perhitungan::class);

        $validated = $request->validate([
            'jabatan_id' => ['required', 'integer', 'exists:jabatan,id'],
            'kandidat_ids' => ['required', 'array', 'min:2'],
            'kandidat_ids.*' => ['required', 'integer', 'distinct', 'exists:pegawai,id'],
            'catatan' => ['nullable', 'string', 'max:500'],
        ], [
            'jabatan_id.required' => 'Jabatan tujuan wajib dipilih.',
            'kandidat_ids.required' => 'Pilih minimal 2 kandidat untuk menjalankan perhitungan SAW (BR-01).',
            'kandidat_ids.min' => 'Perhitungan SAW memerlukan minimal 2 kandidat (BR-01).',
        ]);

        $jabatan = Jabatan::query()->with('jenjang')->findOrFail($validated['jabatan_id']);
        $this->authorize('runForJabatan', [Perhitungan::class, $jabatan]);

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $jabatan->id)
            ->where('jenjang_id', $jabatan->jenjang_id)
            ->with(['skemaKriteria.kriteria', 'skemaKriteria.tingkat'])
            ->first();

        if (! $skema || $skema->skemaKriteria->count() < 2) {
            return back()->withErrors([
                'skema' => 'Skema jabatan belum memiliki minimal 2 kriteria aktif (BR-01).',
            ]);
        }

        $kandidatIds = array_values(array_map('intval', $validated['kandidat_ids']));

        // Pastikan seluruh kandidat aktif (tidak diarsipkan & tidak pengakhiran kerja) dan dalam kewenangan (FR-17, FR-26)
        $candidates = Pegawai::query()
            ->with('jenjang')
            ->whereIn('id', $kandidatIds)
            ->get();

        foreach ($candidates as $candidate) {
            if (! $user->canAccessJenjang($candidate->jenjang_id)) {
                abort(403, 'Akses ditolak. Terdapat kandidat di luar kewenangan jenjang Anda.');
            }
            if ($candidate->isNonaktif()) {
                return back()->withErrors([
                    'kandidat_ids' => "Pegawai #{$candidate->id} berstatus nonaktif/diarsipkan dan tidak dapat menjadi kandidat (FR-17).",
                ]);
            }
        }

        if ($candidates->count() < 2) {
            return back()->withErrors([
                'kandidat_ids' => 'Perhitungan SAW memerlukan minimal 2 kandidat aktif yang valid (BR-01).',
            ]);
        }

        $masterMap = [];
        try {
            $masterCollection = $user->hasAllJenjangAccess()
                ? $referenceReader->allEmployees()
                : ($user->jenjang ? $referenceReader->employeesByJenjang($user->jenjang->kode) : collect());
            foreach ($masterCollection as $emp) {
                $masterMap[$emp->id] = $emp;
            }
        } catch (MdmApiException) {
            // Tetap izinkan perhitungan berjalan dengan label fallback rujukan_master_id
        }

        $evaluation = $ratingService->evaluateCandidates($skema, $candidates, $masterMap);

        // FR-28: Perhitungan tidak berjalan bila ada kandidat berdata tidak lengkap.
        if (! $evaluation['all_complete']) {
            $incompleteNames = collect($evaluation['rows'])
                ->where('lengkap', false)
                ->pluck('nama')
                ->implode(', ');

            return back()->withErrors([
                'kandidat_ids' => "Perhitungan tidak dapat dijalankan karena kandidat berikut memiliki data belum lengkap: {$incompleteNames}. Lengkapi data atau keluarkan kandidat tersebut (FR-28).",
            ]);
        }

        $criteriaInput = $skema->skemaKriteria->map(fn (SkemaKriteria $sk) => [
            'kode' => $sk->kriteria->kode,
            'nama' => $sk->kriteria->nama,
            'jenis' => $sk->kriteria->jenis,
            'bobot' => (float) $sk->bobot,
        ])->values()->all();

        $candidatesInput = [];
        $evaluationByPegawaiId = [];
        foreach ($evaluation['rows'] as $row) {
            $evaluationByPegawaiId[$row['pegawai_id']] = $row;
            $ratings = [];
            foreach ($row['cells'] as $kode => $cell) {
                $ratings[$kode] = (float) $cell['nilai'];
            }

            $candidatesInput[] = [
                'id' => $row['pegawai_id'],
                'nama' => $row['nama'],
                'ratings' => $ratings,
            ];
        }

        $sawOutput = $sawService->calculate($criteriaInput, $candidatesInput);

        // FR-31 & NFR-03: Simpan seluruh salinan tetap (snapshot) dalam satu transaksi basis data.
        $perhitungan = DB::transaction(function () use (
            $skema,
            $jabatan,
            $user,
            $validated,
            $sawOutput,
            $evaluationByPegawaiId
        ): Perhitungan {
            $perhitungan = Perhitungan::create([
                'skema_id' => $skema->id,
                'jabatan_id' => $jabatan->id,
                'jenjang_id' => $jabatan->jenjang_id,
                'nama_jabatan' => $jabatan->nama,
                'nama_jenjang' => $jabatan->jenjang->nama,
                'mode_bobot' => $skema->mode_bobot,
                'dijalankan_oleh' => $user->id,
                'waktu' => now(),
                'catatan' => $validated['catatan'] ?? null,
            ]);

            foreach ($sawOutput['results'] as $result) {
                $evalRow = $evaluationByPegawaiId[$result['id']];

                $kandidatRecord = PerhitunganKandidat::create([
                    'perhitungan_id' => $perhitungan->id,
                    'pegawai_id' => $evalRow['pegawai_id'],
                    'rujukan_master_id' => $evalRow['rujukan_master_id'],
                    'nama_kandidat' => $result['nama'],
                    'vi' => $result['vi'],
                    'peringkat' => $result['peringkat'],
                ]);

                foreach ($result['details'] as $kode => $detail) {
                    $cell = $evalRow['cells'][$kode];

                    PerhitunganDetail::create([
                        'perhitungan_kandidat_id' => $kandidatRecord->id,
                        'kode_kriteria' => $kode,
                        'kriteria' => $detail['nama'],
                        'jenis' => $detail['jenis'],
                        'bobot' => $detail['bobot'],
                        'nilai_mentah' => $cell['nilai_mentah_label'],
                        'tingkat' => (string) $cell['tingkat_label'],
                        'nilai' => (float) $detail['nilai'],
                        'normalisasi' => $detail['normalisasi'],
                        'nilai_terbobot' => $detail['nilai_terbobot'],
                    ]);
                }
            }

            AuditLogService::record(
                $user,
                'saw.perhitungan_dijalankan',
                "Perhitungan SAW #{$perhitungan->id} — {$jabatan->nama} ({$jabatan->jenjang->kode})",
                count($sawOutput['results'])." kandidat, mode bobot: {$skema->mode_bobot}"
            );

            return $perhitungan;
        });

        return redirect()
            ->route('riwayat-saw.show', $perhitungan)
            ->with('success', 'Perhitungan rekomendasi SAW berhasil dijalankan dan disimpan sebagai salinan tetap.');
    }
}
