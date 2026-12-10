<?php

namespace App\Http\Controllers;

use App\Models\Jabatan;
use App\Models\Kriteria;
use App\Models\RiwayatBobot;
use App\Models\SkemaJabatan;
use App\Models\SkemaKriteria;
use App\Models\SkemaTingkat;
use App\Services\AuditLogService;
use App\Services\Saw\DefaultSubCriteriaProvider;
use App\Services\Saw\SawService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class SkemaJabatanController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', SkemaJabatan::class);

        $jabatanQuery = Jabatan::query()
            ->with(['jenjang'])
            ->where('aktif', true)
            ->orderBy('jenjang_id')
            ->orderByDesc('is_kepala_sekolah')
            ->orderBy('nama');

        if (! $user->hasAllJenjangAccess()) {
            $jabatanQuery->where('jenjang_id', $user->jenjang_id);
        }

        $skemaByJabatan = SkemaJabatan::query()
            ->withCount('skemaKriteria')
            ->get()
            ->keyBy('jabatan_id');

        $jabatanList = $jabatanQuery->get()->map(function (Jabatan $jabatan) use ($skemaByJabatan, $user) {
            $skema = $skemaByJabatan->get($jabatan->id);

            return [
                'id' => $jabatan->id,
                'nama' => $jabatan->nama,
                'is_kepala_sekolah' => $jabatan->is_kepala_sekolah,
                'jenjang' => [
                    'id' => $jabatan->jenjang->id,
                    'kode' => $jabatan->jenjang->kode,
                    'nama' => $jabatan->jenjang->nama,
                ],
                'skema' => $skema ? [
                    'id' => $skema->id,
                    'skala_maks' => $skema->skala_maks,
                    'mode_bobot' => $skema->mode_bobot,
                    'kriteria_count' => $skema->skema_kriteria_count,
                ] : null,
                'can_manage' => $user->can('manage', [SkemaJabatan::class, $jabatan]),
            ];
        })->values();

        return Inertia::render('Skema/Index', [
            'jabatanList' => $jabatanList,
            'katalogKriteria' => Kriteria::query()->orderBy('id')->get(),
        ]);
    }

    public function show(Request $request, Jabatan $jabatan): Response
    {
        $user = $request->user();
        $this->authorize('view', [SkemaJabatan::class, $jabatan]);

        $jabatan->load('jenjang');

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $jabatan->id)
            ->where('jenjang_id', $jabatan->jenjang_id)
            ->with([
                'skemaKriteria.kriteria',
                'skemaKriteria.tingkat',
                'skemaKriteria.riwayatBobot.pelaku',
            ])
            ->first();

        $riwayatBobot = [];
        if ($skema) {
            foreach ($skema->skemaKriteria as $sk) {
                foreach ($sk->riwayatBobot as $log) {
                    $riwayatBobot[] = [
                        'id' => $log->id,
                        'kriteria' => $sk->kriteria->nama,
                        'bobot_lama_persen' => round($log->bobot_lama * 100, 4),
                        'bobot_baru_persen' => round($log->bobot_baru * 100, 4),
                        'pelaku' => $log->pelaku?->name ?? 'Sistem',
                        'waktu' => $log->waktu?->format('Y-m-d H:i:s'),
                    ];
                }
            }
            usort($riwayatBobot, fn ($a, $b) => strcmp((string) $b['waktu'], (string) $a['waktu']));
        }

        return Inertia::render('Skema/Show', [
            'jabatan' => [
                'id' => $jabatan->id,
                'nama' => $jabatan->nama,
                'is_kepala_sekolah' => $jabatan->is_kepala_sekolah,
                'jenjang' => [
                    'id' => $jabatan->jenjang->id,
                    'kode' => $jabatan->jenjang->kode,
                    'nama' => $jabatan->jenjang->nama,
                ],
            ],
            'katalogKriteria' => Kriteria::query()->orderBy('id')->get(),
            'skema' => $skema ? [
                'id' => $skema->id,
                'skala_maks' => $skema->skala_maks,
                'mode_bobot' => $skema->mode_bobot,
                'kriteria' => $skema->skemaKriteria->map(fn (SkemaKriteria $sk) => [
                    'id' => $sk->id,
                    'kriteria_id' => $sk->kriteria_id,
                    'kode' => $sk->kriteria->kode,
                    'nama' => $sk->kriteria->nama,
                    'jenis' => $sk->kriteria->jenis,
                    'sumber_data' => $sk->kriteria->sumber_data,
                    'tipe_pencocokan' => $sk->kriteria->tipe_pencocokan,
                    'bobot' => $sk->bobot,
                    'bobot_persen' => round($sk->bobot * 100, 4),
                    'urutan' => $sk->urutan,
                    'tingkat' => $sk->tingkat->map(fn (SkemaTingkat $t) => [
                        'id' => $t->id,
                        'urutan_tingkat' => $t->urutan_tingkat,
                        'label' => $t->label,
                        'aturan_pencocokan' => $t->aturan_pencocokan,
                        'nilai' => $t->nilai,
                    ])->values(),
                ])->values(),
            ] : null,
            'riwayatBobot' => array_slice($riwayatBobot, 0, 20),
            'canManage' => $user->can('manage', [SkemaJabatan::class, $jabatan]),
        ]);
    }

    /**
     * FR-21 & FR-23: Memilih kriteria dari katalog 6 kriteria bawaan dan otomatis menerapkan EW (1/n).
     */
    public function syncKriteria(Request $request, Jabatan $jabatan): RedirectResponse
    {
        $user = $request->user();
        $this->authorize('manage', [SkemaJabatan::class, $jabatan]);

        $validated = $request->validate([
            'kriteria_ids' => ['required', 'array', 'min:2'],
            'kriteria_ids.*' => ['required', 'integer', 'distinct', 'exists:kriteria,id'],
        ], [
            'kriteria_ids.required' => 'Pilih minimal 2 kriteria dari katalog bawaan (BR-01).',
            'kriteria_ids.min' => 'Skema jabatan wajib memiliki minimal 2 kriteria (BR-01).',
            'kriteria_ids.*.exists' => 'Kriteria harus berasal dari katalog bawaan HRIS (FR-20).',
        ]);

        $selectedIds = array_values(array_map('intval', $validated['kriteria_ids']));
        $kriteriaMap = Kriteria::query()->whereIn('id', $selectedIds)->get()->keyBy('id');
        $equalWeights = SawService::equalWeights(count($selectedIds));

        DB::transaction(function () use ($jabatan, $user, $selectedIds, $kriteriaMap, $equalWeights): void {
            $skema = SkemaJabatan::firstOrCreate(
                [
                    'jabatan_id' => $jabatan->id,
                    'jenjang_id' => $jabatan->jenjang_id,
                ],
                [
                    'skala_maks' => 5,
                    'mode_bobot' => 'ew',
                    'aktif' => true,
                    'dibuat_oleh' => $user->id,
                ]
            );

            // Hapus kriteria yang tidak lagi dipilih pada skema ini (tidak memengaruhi snapshot perhitungan lama).
            $skema->skemaKriteria()->whereNotIn('kriteria_id', $selectedIds)->delete();

            foreach ($selectedIds as $index => $kriteriaId) {
                $kriteria = $kriteriaMap->get($kriteriaId);
                $newWeight = $equalWeights[$index];

                $existing = $skema->skemaKriteria()->where('kriteria_id', $kriteriaId)->first();

                if ($existing) {
                    $oldWeight = (float) $existing->bobot;
                    $existing->update([
                        'bobot' => $newWeight,
                        'urutan' => $index + 1,
                    ]);

                    if (abs($oldWeight - $newWeight) > 1e-6) {
                        RiwayatBobot::create([
                            'skema_kriteria_id' => $existing->id,
                            'bobot_lama' => $oldWeight,
                            'bobot_baru' => $newWeight,
                            'diubah_oleh' => $user->id,
                            'waktu' => now(),
                        ]);
                    }
                } else {
                    $skemaKriteria = SkemaKriteria::create([
                        'skema_id' => $skema->id,
                        'kriteria_id' => $kriteriaId,
                        'bobot' => $newWeight,
                        'urutan' => $index + 1,
                    ]);

                    $defaults = DefaultSubCriteriaProvider::forCriterionCode($kriteria->kode);
                    $totalLevels = count($defaults);

                    foreach ($defaults as $lvlIdx => $level) {
                        $orderT = $lvlIdx + 1;
                        SkemaTingkat::create([
                            'skema_kriteria_id' => $skemaKriteria->id,
                            'urutan_tingkat' => $orderT,
                            'label' => $level['label'],
                            'aturan_pencocokan' => $level['aturan_pencocokan'],
                            'nilai' => SawService::subCriterionScore($totalLevels, $orderT, $kriteria->jenis, $skema->skala_maks ?? 5),
                        ]);
                    }
                }
            }

            $skema->update(['mode_bobot' => 'ew']);

            AuditLogService::record(
                $user,
                'skema.kriteria_diubah',
                "Skema Jabatan {$jabatan->nama}",
                count($selectedIds).' kriteria terpilih (otomatis EW)'
            );
        });

        return back()->with('success', 'Kriteria skema disimpan dan bobot otomatis diatur sama rata (Equal Weighting).');
    }

    /**
     * FR-22: Menyusun tingkat sub-kriteria dinamis (jumlah tingkat bebas per kriteria, >= 2).
     * Nilai x_ij dihitung otomatis mengikuti PRD 6.2 (benefit: k_j - t + 1, cost: t).
     */
    public function updateTingkat(Request $request, Jabatan $jabatan, SkemaKriteria $skemaKriteria): RedirectResponse
    {
        $this->authorize('manage', [SkemaJabatan::class, $jabatan]);

        $skemaKriteria->loadMissing(['skema', 'kriteria']);
        if ($skemaKriteria->skema->jabatan_id !== $jabatan->id) {
            abort(404);
        }

        $validated = $request->validate([
            'tingkat' => ['required', 'array', 'min:2'],
            'tingkat.*.label' => ['required', 'string', 'max:150'],
            'tingkat.*.type' => ['required', 'string', 'in:range,category'],
            'tingkat.*.min' => ['nullable', 'numeric'],
            'tingkat.*.max' => ['nullable', 'numeric'],
            'tingkat.*.max_inclusive' => ['nullable', 'boolean'],
            'tingkat.*.values' => ['nullable', 'array'],
            'tingkat.*.values.*' => ['string', 'max:100'],
        ], [
            'tingkat.min' => 'Setiap kriteria harus memiliki minimal 2 tingkat sub-kriteria.',
            'tingkat.*.label.required' => 'Label setiap tingkat sub-kriteria wajib diisi.',
        ]);

        $levels = array_values($validated['tingkat']);
        $totalLevels = count($levels);
        $jenis = $skemaKriteria->kriteria->jenis;
        $scaleMax = $skemaKriteria->skema->skala_maks;

        DB::transaction(function () use ($skemaKriteria, $levels, $totalLevels, $jenis, $scaleMax): void {
            $skemaKriteria->tingkat()->delete();

            foreach ($levels as $index => $level) {
                $orderT = $index + 1;
                $rule = $level['type'] === 'range'
                    ? [
                        'type' => 'range',
                        'min' => isset($level['min']) && $level['min'] !== '' ? (float) $level['min'] : null,
                        'max' => isset($level['max']) && $level['max'] !== '' ? (float) $level['max'] : null,
                        'max_inclusive' => (bool) ($level['max_inclusive'] ?? false),
                    ]
                    : [
                        'type' => 'category',
                        'values' => array_values(array_filter(
                            array_map('trim', (array) ($level['values'] ?? [])),
                            fn (string $v) => $v !== ''
                        )),
                    ];

                SkemaTingkat::create([
                    'skema_kriteria_id' => $skemaKriteria->id,
                    'urutan_tingkat' => $orderT,
                    'label' => $level['label'],
                    'aturan_pencocokan' => $rule,
                    'nilai' => SawService::subCriterionScore($totalLevels, $orderT, $jenis, $scaleMax),
                ]);
            }
        });

        return back()->with('success', "Tingkat sub-kriteria {$skemaKriteria->kriteria->nama} ({$totalLevels} tingkat, skala 1–{$scaleMax}) berhasil disimpan.");
    }

    /**
     * Mengatur skala rating seragam per skema (1 s.d. skala_maks, mis. 1-2, 1-3, 1-5, 1-10)
     * dan menghitung ulang nilai x_ij seluruh sub-kriteria pada skema agar konsisten tanpa bias skala.
     */
    public function updateSkala(Request $request, Jabatan $jabatan): RedirectResponse
    {
        $this->authorize('manage', [SkemaJabatan::class, $jabatan]);

        $validated = $request->validate([
            'skala_maks' => ['required', 'integer', 'min:2', 'max:100'],
        ], [
            'skala_maks.required' => 'Skala maksimum wajib diisi.',
            'skala_maks.min' => 'Skala maksimum minimal 2 (rentang 1–2).',
            'skala_maks.max' => 'Skala maksimum maksimal 100 (rentang 1–100).',
        ]);

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $jabatan->id)
            ->where('jenjang_id', $jabatan->jenjang_id)
            ->with(['skemaKriteria.kriteria', 'skemaKriteria.tingkat'])
            ->firstOrFail();

        $newScaleMax = (int) $validated['skala_maks'];

        DB::transaction(function () use ($skema, $newScaleMax, $request, $jabatan): void {
            $skema->update(['skala_maks' => $newScaleMax]);

            foreach ($skema->skemaKriteria as $sk) {
                $levels = $sk->tingkat->sortBy('urutan_tingkat')->values();
                $totalLevels = $levels->count();
                $jenis = $sk->kriteria->jenis;

                foreach ($levels as $index => $level) {
                    $orderT = $index + 1;
                    $level->update([
                        'urutan_tingkat' => $orderT,
                        'nilai' => SawService::subCriterionScore($totalLevels, $orderT, $jenis, $newScaleMax),
                    ]);
                }
            }

            AuditLogService::record(
                $request->user(),
                'skema.skala_diubah',
                "Skema Jabatan {$jabatan->nama}",
                "Skala seragam diubah menjadi 1–{$newScaleMax}"
            );
        });

        return back()->with('success', "Skala rating seragam diperbarui menjadi 1–{$newScaleMax}. Nilai seluruh sub-kriteria telah disesuaikan secara konsisten (hasil perhitungan lama tidak berubah).");
    }

    /**
     * FR-24 & FR-25: Ubah bobot manual dengan validasi total tepat 100% dan tidak boleh negatif.
     */
    public function updateBobot(Request $request, Jabatan $jabatan): RedirectResponse
    {
        $user = $request->user();
        $this->authorize('manage', [SkemaJabatan::class, $jabatan]);

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $jabatan->id)
            ->where('jenjang_id', $jabatan->jenjang_id)
            ->with('skemaKriteria')
            ->firstOrFail();

        $validated = $request->validate([
            'bobot' => ['required', 'array', 'min:2'],
            'bobot.*.skema_kriteria_id' => ['required', 'integer'],
            'bobot.*.persen' => ['required', 'numeric', 'min:0', 'max:100'],
        ], [
            'bobot.*.persen.min' => 'Bobot tidak boleh bernilai negatif (FR-24).',
        ]);

        $itemsById = $skema->skemaKriteria->keyBy('id');
        if (count($validated['bobot']) !== $itemsById->count()) {
            return back()->withErrors(['bobot' => 'Daftar bobot harus mencakup seluruh kriteria aktif pada skema.']);
        }

        $totalPersen = 0.0;
        foreach ($validated['bobot'] as $row) {
            if (! $itemsById->has((int) $row['skema_kriteria_id'])) {
                return back()->withErrors(['bobot' => 'Kriteria bobot tidak sesuai dengan skema jabatan ini.']);
            }
            $totalPersen += (float) $row['persen'];
        }

        if (abs($totalPersen - 100.0) > 0.01) {
            return back()->withErrors([
                'bobot' => sprintf('Total bobot harus tepat 100%%. Total yang dimasukkan: %.2f%%.', $totalPersen),
            ]);
        }

        DB::transaction(function () use ($skema, $itemsById, $validated, $user, $jabatan): void {
            foreach ($validated['bobot'] as $row) {
                /** @var SkemaKriteria $sk */
                $sk = $itemsById->get((int) $row['skema_kriteria_id']);
                $oldWeight = (float) $sk->bobot;
                $newWeight = round(((float) $row['persen']) / 100.0, 8);

                $sk->update(['bobot' => $newWeight]);

                if (abs($oldWeight - $newWeight) > 1e-6) {
                    RiwayatBobot::create([
                        'skema_kriteria_id' => $sk->id,
                        'bobot_lama' => $oldWeight,
                        'bobot_baru' => $newWeight,
                        'diubah_oleh' => $user->id,
                        'waktu' => now(),
                    ]);
                }
            }

            $skema->update(['mode_bobot' => 'manual']);

            AuditLogService::record(
                $user,
                'skema.bobot_diubah',
                "Skema Jabatan {$jabatan->nama}",
                'Perubahan bobot manual (total 100%)'
            );
        });

        return back()->with('success', 'Bobot manual (total 100%) berhasil disimpan dan dicatat pada riwayat bobot.');
    }

    /**
     * FR-25: Kembalikan bobot ke sama rata (Equal Weighting).
     */
    public function resetEqualWeights(Request $request, Jabatan $jabatan): RedirectResponse
    {
        $user = $request->user();
        $this->authorize('manage', [SkemaJabatan::class, $jabatan]);

        $skema = SkemaJabatan::query()
            ->where('jabatan_id', $jabatan->id)
            ->where('jenjang_id', $jabatan->jenjang_id)
            ->with('skemaKriteria')
            ->firstOrFail();

        $count = $skema->skemaKriteria->count();
        if ($count < 2) {
            return back()->withErrors(['bobot' => 'Skema harus memiliki minimal 2 kriteria.']);
        }

        $equalWeights = SawService::equalWeights($count);

        DB::transaction(function () use ($skema, $equalWeights, $user, $jabatan): void {
            foreach ($skema->skemaKriteria->values() as $idx => $sk) {
                $oldWeight = (float) $sk->bobot;
                $newWeight = $equalWeights[$idx];
                $sk->update(['bobot' => $newWeight]);

                if (abs($oldWeight - $newWeight) > 1e-6) {
                    RiwayatBobot::create([
                        'skema_kriteria_id' => $sk->id,
                        'bobot_lama' => $oldWeight,
                        'bobot_baru' => $newWeight,
                        'diubah_oleh' => $user->id,
                        'waktu' => now(),
                    ]);
                }
            }

            $skema->update(['mode_bobot' => 'ew']);

            AuditLogService::record(
                $user,
                'skema.bobot_reset_ew',
                "Skema Jabatan {$jabatan->nama}",
                'Bobot dikembalikan ke Equal Weighting (EW)'
            );
        });

        return back()->with('success', 'Bobot berhasil dikembalikan ke sama rata (Equal Weighting).');
    }
}
