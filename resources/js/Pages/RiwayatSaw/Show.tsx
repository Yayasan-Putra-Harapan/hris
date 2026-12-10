import { Head, Link, useForm } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, Download, Info, Trophy, XCircle } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';

interface CriteriaHeader {
    kode: string;
    nama: string;
    jenis: 'benefit' | 'cost';
    bobot: number;
    bobot_persen: number;
}

interface CandidateDetail {
    kriteria: string;
    jenis: string;
    bobot: number;
    nilai_mentah: string | null;
    tingkat: string;
    nilai: number;
    normalisasi: number;
    normalisasi_formatted: string;
    nilai_terbobot: number;
    nilai_terbobot_formatted: string;
}

interface KandidatResultRow {
    id: number;
    pegawai_id: number;
    rujukan_master_id: number;
    nama_kandidat: string;
    vi: number;
    vi_formatted: string;
    peringkat: number;
    details: Record<string, CandidateDetail>;
}

interface RiwayatSawShowProps {
    perhitungan: {
        id: number;
        nama_jabatan: string;
        nama_jenjang: string;
        jenjang_kode: string;
        mode_bobot: string;
        pelaksana: string;
        waktu: string;
        catatan: string | null;
        status_persetujuan: 'menunggu' | 'disetujui' | 'ditolak';
        penyetuju: string | null;
        disetujui_pada: string | null;
        catatan_persetujuan: string | null;
    };
    criteriaHeaders: CriteriaHeader[];
    kandidatRows: KandidatResultRow[];
    canApprove: boolean;
    rekomendasiDisclaimer: string;
}

export default function RiwayatSawShow({
    perhitungan,
    criteriaHeaders,
    kandidatRows,
    canApprove,
    rekomendasiDisclaimer,
}: RiwayatSawShowProps) {
    const approvalForm = useForm({
        status_persetujuan:
            perhitungan.status_persetujuan === 'ditolak' ? 'ditolak' : 'disetujui',
        catatan_persetujuan: perhitungan.catatan_persetujuan ?? '',
    });

    const submitDecision = (decision: 'disetujui' | 'ditolak') => {
        approvalForm.transform((data) => ({
            ...data,
            status_persetujuan: decision,
        }));
        approvalForm.patch(`/riwayat-saw/${perhitungan.id}/persetujuan`, {
            preserveScroll: true,
        });
    };
    return (
        <AppLayout
            title={`Hasil Rekomendasi SAW #${perhitungan.id}`}
            description={`${perhitungan.nama_jabatan} · ${perhitungan.nama_jenjang} · Dihitung pada ${perhitungan.waktu}`}
        >
            <Head title={`Hasil SAW #${perhitungan.id} — ${perhitungan.nama_jabatan}`} />

            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href="/riwayat-saw">
                        <ArrowLeft className="h-4 w-4" />
                        Kembali ke Riwayat Hasil
                    </Link>
                </Button>
                <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="outline">{perhitungan.jenjang_kode}</Badge>
                    <Badge variant="secondary" className="uppercase">
                        Mode Bobot: {perhitungan.mode_bobot === 'ew' ? 'Equal Weighting (EW)' : 'Manual'}
                    </Badge>
                    <Button size="sm" variant="outline" asChild>
                        <a href={`/riwayat-saw/${perhitungan.id}/ekspor-csv`}>
                            <Download className="h-3.5 w-3.5" />
                            Ekspor CSV (Excel)
                        </a>
                    </Button>
                </div>
            </div>

            {/* FR-33 & BR-06: Keterangan wajib bahwa hasil adalah rekomendasi, bukan keputusan */}
            <Alert className="border-amber-300 bg-amber-50 text-amber-950">
                <Info className="h-4 w-4 text-amber-700" />
                <AlertTitle>Pemberitahuan Penting — Rekomendasi, Bukan Keputusan Otomatis</AlertTitle>
                <AlertDescription>{rekomendasiDisclaimer}</AlertDescription>
            </Alert>

            {/* Persetujuan Hasil Perhitungan SAW (Pimpinan Yayasan / Admin) */}
            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                    <div>
                        <CardTitle className="text-base">Persetujuan Pimpinan Yayasan</CardTitle>
                        <CardDescription>
                            Status keputusan atas hasil rekomendasi SAW ini (tidak mengubah nilai Vi maupun peringkat
                            tersimpan).
                        </CardDescription>
                    </div>
                    <Badge
                        variant={
                            perhitungan.status_persetujuan === 'disetujui'
                                ? 'default'
                                : perhitungan.status_persetujuan === 'ditolak'
                                  ? 'destructive'
                                  : 'outline'
                        }
                    >
                        {perhitungan.status_persetujuan === 'disetujui'
                            ? 'Disetujui'
                            : perhitungan.status_persetujuan === 'ditolak'
                              ? 'Ditolak'
                              : 'Menunggu Persetujuan'}
                    </Badge>
                </CardHeader>
                <CardContent className="space-y-3">
                    {perhitungan.penyetuju && (
                        <div className="rounded-md border bg-muted/40 p-3 text-xs">
                            <div>
                                Diputuskan oleh <strong>{perhitungan.penyetuju}</strong> pada{' '}
                                <span className="font-mono">{perhitungan.disetujui_pada}</span>.
                            </div>
                            {perhitungan.catatan_persetujuan && (
                                <div className="mt-1 text-muted-foreground">
                                    Catatan: {perhitungan.catatan_persetujuan}
                                </div>
                            )}
                        </div>
                    )}

                    {canApprove && (
                        <div className="space-y-3 pt-1">
                            <div className="space-y-1.5">
                                <Label htmlFor="catatan_persetujuan" className="text-xs">
                                    Catatan Persetujuan / Pertimbangan (Opsional)
                                </Label>
                                <Textarea
                                    id="catatan_persetujuan"
                                    rows={2}
                                    placeholder="Mis. Disetujui untuk diproses penerbitan SK promosi..."
                                    value={approvalForm.data.catatan_persetujuan}
                                    onChange={(e) => approvalForm.setData('catatan_persetujuan', e.target.value)}
                                />
                                {approvalForm.errors.catatan_persetujuan && (
                                    <p className="text-xs text-destructive">
                                        {approvalForm.errors.catatan_persetujuan}
                                    </p>
                                )}
                            </div>
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="button"
                                    size="sm"
                                    disabled={approvalForm.processing}
                                    onClick={() => submitDecision('disetujui')}
                                >
                                    <CheckCircle2 className="h-4 w-4" />
                                    Setujui Perhitungan SAW
                                </Button>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="destructive"
                                    disabled={approvalForm.processing}
                                    onClick={() => submitDecision('ditolak')}
                                >
                                    <XCircle className="h-4 w-4" />
                                    Tolak Rekomendasi
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Ringkasan Metadata & Bobot Snapshot */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Informasi &amp; Bobot Tersimpan (Salinan Tetap — FR-31, BR-07)</CardTitle>
                    <CardDescription>
                        Dijalankan oleh <strong>{perhitungan.pelaksana}</strong> pada{' '}
                        <span className="font-mono">{perhitungan.waktu}</span>. Nilai Vi hanya dibandingkan dalam satu
                        perhitungan ini (BR-05).
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                    <div className="flex flex-wrap gap-2">
                        {criteriaHeaders.map((c) => (
                            <Badge key={c.kode} variant="secondary" className="gap-1.5 px-3 py-1">
                                <span>{c.nama}</span>
                                <span className="font-mono font-semibold">{c.bobot_persen}%</span>
                                <span className="text-[10px] uppercase opacity-75">({c.jenis})</span>
                            </Badge>
                        ))}
                    </div>
                    {perhitungan.catatan && (
                        <p className="text-xs text-muted-foreground">Catatan: {perhitungan.catatan}</p>
                    )}
                </CardContent>
            </Card>

            {/* 1. Peringkat & Nilai Preferensi Vi */}
            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Trophy className="h-4 w-4" />
                        Peringkat &amp; Nilai Preferensi (Vi — 4 Angka Desimal, Excel RANK)
                    </CardTitle>
                    <CardDescription>
                        Kandidat dengan nilai Vi sama mendapat peringkat yang sama dan peringkat berikutnya melompat
                        mengikuti fungsi RANK pada Microsoft Excel (BR-03, BR-04).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-24">Peringkat</TableHead>
                                    <TableHead>Kandidat</TableHead>
                                    {criteriaHeaders.map((c) => (
                                        <TableHead key={c.kode} className="text-right">
                                            w × r ({c.nama})
                                        </TableHead>
                                    ))}
                                    <TableHead className="text-right">Nilai Preferensi (Vi)</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {kandidatRows.map((row) => (
                                    <TableRow key={row.id} className={row.peringkat === 1 ? 'bg-primary/5' : ''}>
                                        <TableCell>
                                            <Badge variant={row.peringkat === 1 ? 'default' : 'outline'}>
                                                Peringkat {row.peringkat}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="font-medium">{row.nama_kandidat}</div>
                                            <div className="font-mono text-xs text-muted-foreground">
                                                MDM #{row.rujukan_master_id}
                                            </div>
                                        </TableCell>
                                        {criteriaHeaders.map((c) => (
                                            <TableCell key={c.kode} className="text-right font-mono text-xs">
                                                {row.details[c.kode]?.nilai_terbobot_formatted ?? '—'}
                                            </TableCell>
                                        ))}
                                        <TableCell className="text-right font-mono text-sm font-bold">
                                            {row.vi_formatted}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* 2. Matriks Keputusan (x_ij) */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Matriks Keputusan (x_ij — FR-30)</CardTitle>
                    <CardDescription>
                        Nilai rating kandidat berdasarkan tingkat sub-kriteria saat perhitungan dijalankan.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Kandidat</TableHead>
                                    {criteriaHeaders.map((c) => (
                                        <TableHead key={c.kode}>
                                            {c.nama} ({c.jenis})
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {kandidatRows.map((row) => (
                                    <TableRow key={row.id}>
                                        <TableCell className="font-medium">{row.nama_kandidat}</TableCell>
                                        {criteriaHeaders.map((c) => {
                                            const d = row.details[c.kode];
                                            return (
                                                <TableCell key={c.kode} className="text-xs">
                                                    <div className="font-mono font-semibold">
                                                        {d ? Number(d.nilai.toFixed(4)) : '—'}
                                                    </div>
                                                    <div className="text-muted-foreground">{d?.tingkat}</div>
                                                    {d?.nilai_mentah && (
                                                        <div className="text-[11px] text-muted-foreground">
                                                            ({d.nilai_mentah})
                                                        </div>
                                                    )}
                                                </TableCell>
                                            );
                                        })}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* 3. Matriks Ternormalisasi (r_ij) */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Matriks Ternormalisasi (r_ij — FR-30)</CardTitle>
                    <CardDescription>
                        Benefit: x_ij / max(x_ij); Cost: min(x_ij) / x_ij — dihitung dari kandidat dalam perhitungan
                        ini dengan presisi penuh.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Kandidat</TableHead>
                                    {criteriaHeaders.map((c) => (
                                        <TableHead key={c.kode} className="text-right">
                                            r ({c.nama})
                                        </TableHead>
                                    ))}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {kandidatRows.map((row) => (
                                    <TableRow key={row.id}>
                                        <TableCell className="font-medium">{row.nama_kandidat}</TableCell>
                                        {criteriaHeaders.map((c) => (
                                            <TableCell key={c.kode} className="text-right font-mono text-xs">
                                                {row.details[c.kode]?.normalisasi_formatted ?? '—'}
                                            </TableCell>
                                        ))}
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
