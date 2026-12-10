<?php

namespace App\Http\Controllers;

use App\Models\Perhitungan;
use App\Models\PerhitunganDetail;
use App\Models\PerhitunganKandidat;
use App\Services\AuditLogService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class RiwayatPerhitunganController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $this->authorize('viewAny', Perhitungan::class);

        $perhitunganList = Perhitungan::query()
            ->with(['pelaksana', 'penyetuju', 'jenjang'])
            ->withCount('kandidat')
            ->forUser($user)
            ->orderByDesc('waktu')
            ->orderByDesc('id')
            ->get()
            ->map(fn (Perhitungan $item) => [
                'id' => $item->id,
                'nama_jabatan' => $item->nama_jabatan,
                'nama_jenjang' => $item->nama_jenjang,
                'jenjang_kode' => $item->jenjang->kode,
                'mode_bobot' => $item->mode_bobot,
                'pelaksana' => $item->pelaksana?->name ?? 'Sistem',
                'waktu' => $item->waktu?->format('Y-m-d H:i:s'),
                'kandidat_count' => $item->kandidat_count,
                'status_persetujuan' => $item->status_persetujuan ?? 'menunggu',
                'penyetuju' => $item->penyetuju?->name,
                'disetujui_pada' => $item->disetujui_pada?->format('Y-m-d H:i'),
            ]);

        return Inertia::render('RiwayatSaw/Index', [
            'perhitunganList' => $perhitunganList,
            'canRunSaw' => $user->can('accessRunner', Perhitungan::class),
        ]);
    }

    public function show(Request $request, Perhitungan $perhitungan): Response
    {
        $user = $request->user();
        $this->authorize('view', $perhitungan);

        $perhitungan->load(['pelaksana', 'penyetuju', 'jenjang', 'kandidat.detail']);

        $firstCandidate = $perhitungan->kandidat->first();
        $criteriaHeaders = $firstCandidate
            ? $firstCandidate->detail->map(fn (PerhitunganDetail $d) => [
                'kode' => $d->kode_kriteria,
                'nama' => $d->kriteria,
                'jenis' => $d->jenis,
                'bobot' => $d->bobot,
                'bobot_persen' => round($d->bobot * 100, 4),
            ])->values()
            : collect();

        $kandidatRows = $perhitungan->kandidat->map(fn (PerhitunganKandidat $k) => [
            'id' => $k->id,
            'pegawai_id' => $k->pegawai_id,
            'rujukan_master_id' => $k->rujukan_master_id,
            'nama_kandidat' => $k->nama_kandidat,
            'vi' => $k->vi,
            'vi_formatted' => number_format($k->vi, 4, '.', ''),
            'peringkat' => $k->peringkat,
            'details' => $k->detail->mapWithKeys(fn (PerhitunganDetail $d) => [
                $d->kode_kriteria => [
                    'kriteria' => $d->kriteria,
                    'jenis' => $d->jenis,
                    'bobot' => $d->bobot,
                    'nilai_mentah' => $d->nilai_mentah,
                    'tingkat' => $d->tingkat,
                    'nilai' => $d->nilai,
                    'normalisasi' => $d->normalisasi,
                    'normalisasi_formatted' => number_format($d->normalisasi, 4, '.', ''),
                    'nilai_terbobot' => $d->nilai_terbobot,
                    'nilai_terbobot_formatted' => number_format($d->nilai_terbobot, 4, '.', ''),
                ],
            ]),
        ])->values();

        return Inertia::render('RiwayatSaw/Show', [
            'perhitungan' => [
                'id' => $perhitungan->id,
                'nama_jabatan' => $perhitungan->nama_jabatan,
                'nama_jenjang' => $perhitungan->nama_jenjang,
                'jenjang_kode' => $perhitungan->jenjang->kode,
                'mode_bobot' => $perhitungan->mode_bobot,
                'pelaksana' => $perhitungan->pelaksana?->name ?? 'Sistem',
                'waktu' => $perhitungan->waktu?->format('Y-m-d H:i:s'),
                'catatan' => $perhitungan->catatan,
                'status_persetujuan' => $perhitungan->status_persetujuan ?? 'menunggu',
                'penyetuju' => $perhitungan->penyetuju?->name,
                'disetujui_pada' => $perhitungan->disetujui_pada?->format('Y-m-d H:i'),
                'catatan_persetujuan' => $perhitungan->catatan_persetujuan,
            ],
            'criteriaHeaders' => $criteriaHeaders,
            'kandidatRows' => $kandidatRows,
            'canApprove' => $user->can('approve', $perhitungan),
            // FR-33 & BR-06: Keterangan wajib pada setiap tampilan hasil rekomendasi.
            'rekomendasiDisclaimer' => 'Hasil perhitungan SAW ini merupakan rekomendasi sistem untuk bahan pertimbangan, bukan keputusan pengangkatan jabatan. Keputusan akhir berada pada pihak berwenang di yayasan.',
        ]);
    }

    /**
     * Persetujuan / penolakan hasil perhitungan SAW oleh Pimpinan Yayasan (atau Admin).
     * Snapshot nilai Vi, peringkat, dan bobot tetap tidak berubah (immutable).
     */
    public function updateApproval(Request $request, Perhitungan $perhitungan): RedirectResponse
    {
        $this->authorize('approve', $perhitungan);

        $validated = $request->validate([
            'status_persetujuan' => ['required', 'string', 'in:disetujui,ditolak'],
            'catatan_persetujuan' => ['nullable', 'string', 'max:500'],
        ], [
            'status_persetujuan.required' => 'Keputusan persetujuan wajib dipilih.',
            'status_persetujuan.in' => 'Status persetujuan harus Disetujui atau Ditolak.',
        ]);

        $perhitungan->update([
            'status_persetujuan' => $validated['status_persetujuan'],
            'disetujui_oleh' => $request->user()->id,
            'disetujui_pada' => now(),
            'catatan_persetujuan' => isset($validated['catatan_persetujuan']) && trim($validated['catatan_persetujuan']) !== ''
                ? trim($validated['catatan_persetujuan'])
                : null,
        ]);

        $labelStatus = $validated['status_persetujuan'] === 'disetujui' ? 'Disetujui' : 'Ditolak';

        AuditLogService::record(
            $request->user(),
            'saw.persetujuan_diperbarui',
            "Perhitungan SAW #{$perhitungan->id} · {$perhitungan->nama_jabatan} ({$perhitungan->nama_jenjang})",
            "Keputusan: {$labelStatus}".($perhitungan->catatan_persetujuan ? " — {$perhitungan->catatan_persetujuan}" : '')
        );

        return back()->with('success', "Hasil perhitungan SAW #{$perhitungan->id} berhasil ditandai {$labelStatus}.");
    }

    /**
     * FR-34 & FR-33: Ekspor tabel perhitungan SAW ke CSV (UTF-8 BOM) untuk dicocokkan dengan Microsoft Excel,
     * lengkap dengan keterangan rekomendasi, bobot, matriks keputusan, matriks normalisasi, Vi, dan peringkat.
     */
    public function exportCsv(Perhitungan $perhitungan): StreamedResponse
    {
        $this->authorize('view', $perhitungan);

        $perhitungan->load(['pelaksana', 'jenjang', 'kandidat.detail']);

        $firstCandidate = $perhitungan->kandidat->first();
        $criteriaHeaders = $firstCandidate
            ? $firstCandidate->detail->map(fn (PerhitunganDetail $d) => [
                'kode' => $d->kode_kriteria,
                'nama' => $d->kriteria,
                'jenis' => $d->jenis,
                'bobot' => $d->bobot,
            ])->values()->all()
            : [];

        $filename = sprintf('hasil-saw-%d-%s.csv', $perhitungan->id, $perhitungan->waktu?->format('Ymd-His') ?? 'export');

        return response()->streamDownload(function () use ($perhitungan, $criteriaHeaders): void {
            $handle = fopen('php://output', 'w');
            if ($handle === false) {
                return;
            }

            // UTF-8 BOM agar Microsoft Excel membaca karakter dengan rapi.
            fwrite($handle, "\xEF\xBB\xBF");

            fputcsv($handle, ['HRIS Yayasan Pendidikan Putra Harapan — Ekspor Perhitungan SAW']);
            fputcsv($handle, ['Keterangan', 'Hasil perhitungan SAW ini merupakan rekomendasi sistem untuk bahan pertimbangan, bukan keputusan pengangkatan jabatan.']);
            fputcsv($handle, ['ID Perhitungan', $perhitungan->id]);
            fputcsv($handle, ['Jabatan', $perhitungan->nama_jabatan]);
            fputcsv($handle, ['Jenjang', $perhitungan->nama_jenjang]);
            fputcsv($handle, ['Mode Bobot', strtoupper($perhitungan->mode_bobot)]);
            fputcsv($handle, ['Waktu', $perhitungan->waktu?->format('Y-m-d H:i:s')]);
            fputcsv($handle, ['Dijalankan Oleh', $perhitungan->pelaksana?->name ?? 'Sistem']);
            fputcsv($handle, []);

            // 1. Daftar Kriteria & Bobot
            fputcsv($handle, ['KRITERIA DAN BOBOT']);
            fputcsv($handle, ['Kode', 'Kriteria', 'Jenis', 'Bobot (Desimal)', 'Bobot (%)']);
            foreach ($criteriaHeaders as $c) {
                fputcsv($handle, [
                    $c['kode'],
                    $c['nama'],
                    $c['jenis'],
                    number_format((float) $c['bobot'], 8, '.', ''),
                    number_format((float) $c['bobot'] * 100, 4, '.', '').'%',
                ]);
            }
            fputcsv($handle, []);

            // 2. Matriks Keputusan (x_ij)
            fputcsv($handle, ['MATRIKS KEPUTUSAN (x_ij)']);
            fputcsv($handle, array_merge(['ID Master', 'Kandidat'], array_map(fn ($c) => $c['nama'], $criteriaHeaders)));
            foreach ($perhitungan->kandidat as $k) {
                $detailMap = $k->detail->keyBy('kode_kriteria');
                $row = [$k->rujukan_master_id, $k->nama_kandidat];
                foreach ($criteriaHeaders as $c) {
                    $val = $detailMap->get($c['kode'])?->nilai;
                    $row[] = $val !== null ? rtrim(rtrim(number_format((float) $val, 6, '.', ''), '0'), '.') : '';
                }
                fputcsv($handle, $row);
            }
            fputcsv($handle, []);

            // 3. Matriks Ternormalisasi (r_ij)
            fputcsv($handle, ['MATRIKS TERNORMALISASI (r_ij)']);
            fputcsv($handle, array_merge(['ID Master', 'Kandidat'], array_map(fn ($c) => 'r_'.$c['kode'], $criteriaHeaders)));
            foreach ($perhitungan->kandidat as $k) {
                $detailMap = $k->detail->keyBy('kode_kriteria');
                $row = [$k->rujukan_master_id, $k->nama_kandidat];
                foreach ($criteriaHeaders as $c) {
                    $val = $detailMap->get($c['kode'])?->normalisasi;
                    $row[] = $val !== null ? number_format((float) $val, 10, '.', '') : '';
                }
                fputcsv($handle, $row);
            }
            fputcsv($handle, []);

            // 4. Nilai Terbobot, Vi, dan Peringkat (Excel RANK)
            fputcsv($handle, ['NILAI PREFERENSI (Vi) DAN PERINGKAT']);
            fputcsv($handle, array_merge(
                ['Peringkat', 'ID Master', 'Kandidat'],
                array_map(fn ($c) => 'w*r_'.$c['kode'], $criteriaHeaders),
                ['Vi (4 Desimal)', 'Vi (Presisi Penuh)']
            ));
            foreach ($perhitungan->kandidat as $k) {
                $detailMap = $k->detail->keyBy('kode_kriteria');
                $row = [$k->peringkat, $k->rujukan_master_id, $k->nama_kandidat];
                foreach ($criteriaHeaders as $c) {
                    $val = $detailMap->get($c['kode'])?->nilai_terbobot;
                    $row[] = $val !== null ? number_format((float) $val, 10, '.', '') : '';
                }
                $row[] = number_format((float) $k->vi, 4, '.', '');
                $row[] = number_format((float) $k->vi, 10, '.', '');
                fputcsv($handle, $row);
            }

            fclose($handle);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }
}
