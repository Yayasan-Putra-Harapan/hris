import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Calculator, CheckCircle2, Eye, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';

interface JabatanOption {
    id: number;
    nama: string;
    jenjang_id: number;
    jenjang_kode: string;
    jenjang_nama: string;
    has_valid_scheme: boolean;
    kriteria_count: number;
}

interface CandidateOption {
    id: number;
    rujukan_master_id: number;
    nama: string;
    nip: string | null;
    jenjang_id: number;
    jenjang_kode: string;
    status_kepegawaian: string;
    pendidikan_terakhir: string | null;
}

interface PreviewRow {
    pegawai_id: number;
    rujukan_master_id: number;
    nama: string;
    jenjang_kode: string;
    lengkap: boolean;
    missing_reasons: string[];
    cells: Record<
        string,
        {
            kode: string;
            nilai_mentah_label: string;
            tingkat_label: string | null;
            nilai: number | null;
            lengkap: boolean;
            alasan: string | null;
        }
    >;
}

interface RekomendasiIndexProps {
    jabatanList: JabatanOption[];
    selectedJabatanId: number | null;
    skema: {
        id: number;
        skala_maks: number;
        mode_bobot: string;
        kriteria: Array<{
            kode: string;
            nama: string;
            jenis: 'benefit' | 'cost';
            bobot: number;
            bobot_persen: number;
            jumlah_tingkat: number;
        }>;
    } | null;
    availableCandidates: CandidateOption[];
    selectedCandidateIds: number[];
    preview: {
        all_complete: boolean;
        incomplete_count: number;
        rows: PreviewRow[];
    } | null;
    mdmError: string | null;
    errors?: Record<string, string>;
}

export default function RekomendasiIndex({
    jabatanList,
    selectedJabatanId,
    skema,
    availableCandidates,
    selectedCandidateIds,
    preview,
    mdmError,
    errors = {},
}: RekomendasiIndexProps) {
    const [jabatanId, setJabatanId] = useState<string>(selectedJabatanId ? String(selectedJabatanId) : '');
    const [pickedIds, setPickedIds] = useState<number[]>(selectedCandidateIds);
    const [catatan, setCatatan] = useState('');
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleSelectJabatan = (newJabatanId: string) => {
        setJabatanId(newJabatanId);
        setPickedIds([]);
        router.get('/rekomendasi', { jabatan_id: newJabatanId }, { preserveState: false });
    };

    const toggleCandidate = (id: number) => {
        setPickedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    const handlePreview = () => {
        if (!jabatanId) return;
        router.get(
            '/rekomendasi',
            {
                jabatan_id: jabatanId,
                kandidat_ids: pickedIds,
            },
            { preserveState: false }
        );
    };

    const handleExecuteSaw = () => {
        if (!jabatanId) return;
        setSubmitting(true);
        router.post(
            '/rekomendasi',
            {
                jabatan_id: Number(jabatanId),
                kandidat_ids: pickedIds,
                catatan,
            },
            {
                onFinish: () => {
                    setSubmitting(false);
                    setConfirmOpen(false);
                },
            }
        );
    };

    const canExecute =
        Boolean(jabatanId) &&
        skema !== null &&
        skema.kriteria.length >= 2 &&
        pickedIds.length >= 2 &&
        preview !== null &&
        preview.rows.length >= 2 &&
        preview.all_complete;

    return (
        <AppLayout
            title="Rekomendasi Promosi Jabatan (SAW)"
            description="Pilih jabatan dan minimal 2 kandidat aktif, periksa tabel rating sebelum dihitung, lalu jalankan perhitungan SAW (FR-26 s.d. FR-31)."
        >
            <Head title="Rekomendasi SAW" />

            <Alert>
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Prinsip Produk (BR-06)</AlertTitle>
                <AlertDescription>
                    Sistem hanya menghasilkan nilai dan peringkat rekomendasi sebagai bahan pertimbangan. Keputusan
                    pengangkatan jabatan dilakukan manusia di luar sistem.
                </AlertDescription>
            </Alert>

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            {Object.keys(errors).length > 0 && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                        <ul className="list-disc pl-4 text-xs">
                            {Object.values(errors).map((msg, idx) => (
                                <li key={idx}>{msg}</li>
                            ))}
                        </ul>
                    </AlertDescription>
                </Alert>
            )}

            {/* Langkah 1: Pilih Jabatan & Skema */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">1. Pilih Jabatan &amp; Skema Penilaian (FR-26)</CardTitle>
                    <CardDescription>
                        Menampilkan jabatan yang berada dalam kewenangan perhitungan SAW Anda.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="max-w-xl space-y-1.5">
                        <Label htmlFor="jabatan_id">Jabatan Tujuan</Label>
                        <NativeSelect
                            id="jabatan_id"
                            value={jabatanId}
                            onChange={(e) => handleSelectJabatan(e.target.value)}
                        >
                            <option value="">-- Pilih jabatan --</option>
                            {jabatanList.map((j) => (
                                <option key={j.id} value={j.id}>
                                    [{j.jenjang_kode}] {j.nama} (
                                    {j.has_valid_scheme ? `${j.kriteria_count} kriteria` : 'Belum ada skema'})
                                </option>
                            ))}
                        </NativeSelect>
                    </div>

                    {jabatanId && (!skema || skema.kriteria.length < 2) && (
                        <Alert variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertTitle>Skema Jabatan Belum Siap</AlertTitle>
                            <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
                                <span>Jabatan ini belum memiliki minimal 2 kriteria aktif pada skema penilaian.</span>
                                <Button size="sm" variant="outline" asChild>
                                    <Link href={`/skema/${jabatanId}`}>Atur Skema Sekarang</Link>
                                </Button>
                            </AlertDescription>
                        </Alert>
                    )}

                    {skema && skema.kriteria.length >= 2 && (
                        <div className="rounded-lg border bg-muted/20 p-3">
                            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                <span className="text-xs font-medium text-muted-foreground">
                                    Kriteria &amp; Bobot Aktif ({skema.mode_bobot === 'ew' ? 'Equal Weighting' : 'Manual'} · Skala Seragam 1–{skema.skala_maks}):
                                </span>
                                <Button size="sm" variant="link" className="h-auto p-0 text-xs" asChild>
                                    <Link href={`/skema/${jabatanId}`}>Lihat / Ubah Skema</Link>
                                </Button>
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {skema.kriteria.map((k) => (
                                    <Badge key={k.kode} variant="secondary" className="gap-1.5">
                                        <span>{k.nama}</span>
                                        <span className="font-mono text-[11px]">{k.bobot_persen}%</span>
                                        <span className="text-[10px] uppercase opacity-75">({k.jenis})</span>
                                    </Badge>
                                ))}
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Langkah 2: Pilih Kandidat Aktif */}
            {skema && skema.kriteria.length >= 2 && (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                        <div>
                            <CardTitle className="text-base">
                                2. Pilih Kandidat dari Pegawai Aktif (Minimal 2 — BR-01)
                            </CardTitle>
                            <CardDescription>
                                Hanya pegawai aktif (tidak diarsipkan &amp; tidak tercatat pengakhiran kerja) dalam
                                kewenangan Anda yang tampil di sini.
                            </CardDescription>
                        </div>
                        <Badge variant={pickedIds.length >= 2 ? 'default' : 'outline'}>
                            Terpilih: {pickedIds.length} kandidat
                        </Badge>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead className="w-12">Pilih</TableHead>
                                        <TableHead>Nama Pegawai</TableHead>
                                        <TableHead>Jenjang</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Pendidikan</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {availableCandidates.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                                                Belum ada pegawai aktif yang tersedia dalam kewenangan Anda.
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        availableCandidates.map((candidate) => {
                                            const checked = pickedIds.includes(candidate.id);
                                            return (
                                                <TableRow
                                                    key={candidate.id}
                                                    className={checked ? 'bg-primary/5' : ''}
                                                >
                                                    <TableCell>
                                                        <input
                                                            type="checkbox"
                                                            className="h-4 w-4"
                                                            checked={checked}
                                                            onChange={() => toggleCandidate(candidate.id)}
                                                        />
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="font-medium">{candidate.nama}</div>
                                                        <div className="font-mono text-xs text-muted-foreground">
                                                            MDM #{candidate.rujukan_master_id}
                                                            {candidate.nip ? ` · ${candidate.nip}` : ''}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline">{candidate.jenjang_kode}</Badge>
                                                    </TableCell>
                                                    <TableCell className="capitalize">
                                                        {candidate.status_kepegawaian}
                                                    </TableCell>
                                                    <TableCell>
                                                        {candidate.pendidikan_terakhir ?? (
                                                            <span className="text-xs text-destructive">Belum diisi</span>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })
                                    )}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                            {pickedIds.length < 2 && (
                                <span className="text-xs text-destructive">
                                    Pilih minimal 2 kandidat untuk memeriksa tabel rating dan menjalankan SAW (BR-01).
                                </span>
                            )}
                            <Button
                                type="button"
                                variant="secondary"
                                disabled={pickedIds.length < 2}
                                onClick={handlePreview}
                                className="ml-auto"
                            >
                                <Eye className="h-4 w-4" />
                                Periksa Tabel Rating Sebelum Dihitung (FR-27)
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* Langkah 3: Tabel Rating & Validasi Kelengkapan (FR-27, FR-28) */}
            {preview && skema && (
                <Card>
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                                <CardTitle className="text-base">
                                    3. Pratinjau Tabel Rating &amp; Kelengkapan Data (FR-27, FR-28)
                                </CardTitle>
                                <CardDescription>
                                    Nilai rating diambil otomatis dari data operasional &amp; riwayat HRIS.
                                </CardDescription>
                            </div>
                            {preview.all_complete ? (
                                <Badge className="gap-1">
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Seluruh Data Lengkap
                                </Badge>
                            ) : (
                                <Badge variant="destructive">
                                    {preview.incomplete_count} Kandidat Data Tidak Lengkap
                                </Badge>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {!preview.all_complete && (
                            <Alert variant="destructive">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertTitle>Perhitungan Tidak Dapat Dijalankan (FR-28)</AlertTitle>
                                <AlertDescription>
                                    Terdapat kandidat dengan data yang belum lengkap atau tidak cocok dengan tingkat
                                    sub-kriteria. Lengkapi data pegawai terkait atau hapus centang kandidat tersebut.
                                </AlertDescription>
                            </Alert>
                        )}

                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Kandidat</TableHead>
                                        {skema.kriteria.map((k) => (
                                            <TableHead key={k.kode}>
                                                <div>{k.nama}</div>
                                                <div className="text-[11px] font-normal text-muted-foreground">
                                                    {k.bobot_persen}% ({k.jenis})
                                                </div>
                                            </TableHead>
                                        ))}
                                        <TableHead>Kelengkapan</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {preview.rows.map((row) => (
                                        <TableRow
                                            key={row.pegawai_id}
                                            className={!row.lengkap ? 'bg-destructive/5' : ''}
                                        >
                                            <TableCell>
                                                <div className="font-medium">{row.nama}</div>
                                                <Link
                                                    href={`/pegawai/${row.pegawai_id}`}
                                                    className="text-xs text-primary underline-offset-4 hover:underline"
                                                >
                                                    Buka profil pegawai
                                                </Link>
                                            </TableCell>
                                            {skema.kriteria.map((k) => {
                                                const cell = row.cells[k.kode];
                                                return (
                                                    <TableCell key={k.kode} className="text-xs">
                                                        {cell?.lengkap ? (
                                                            <div>
                                                                <div className="font-semibold">
                                                                    Nilai: {cell.nilai !== null ? Number(cell.nilai.toFixed(4)) : '—'}
                                                                </div>
                                                                <div className="text-muted-foreground">
                                                                    {cell.tingkat_label}
                                                                </div>
                                                                <div className="text-[11px] text-muted-foreground">
                                                                    ({cell.nilai_mentah_label})
                                                                </div>
                                                            </div>
                                                        ) : (
                                                            <div className="text-destructive">
                                                                <div className="font-semibold">Tidak lengkap</div>
                                                                <div>{cell?.alasan ?? 'Nilai kosong'}</div>
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                );
                                            })}
                                            <TableCell>
                                                {row.lengkap ? (
                                                    <Badge variant="default">Lengkap</Badge>
                                                ) : (
                                                    <Badge variant="destructive">Belum Lengkap</Badge>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="catatan">Catatan Perhitungan (Opsional)</Label>
                            <Textarea
                                id="catatan"
                                placeholder="Mis. Rekomendasi promosi tahun ajaran 2026/2027..."
                                value={catatan}
                                onChange={(e) => setCatatan(e.target.value)}
                            />
                        </div>

                        <div className="flex justify-end">
                            <Button
                                type="button"
                                disabled={!canExecute || submitting}
                                onClick={() => setConfirmOpen(true)}
                            >
                                <Calculator className="h-4 w-4" />
                                Jalankan &amp; Simpan Perhitungan SAW
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            )}

            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Penyimpanan Hasil Perhitungan SAW</DialogTitle>
                        <DialogDescription>
                            Perhitungan akan dijalankan untuk <strong>{pickedIds.length} kandidat</strong> dan
                            disimpan sebagai <strong>salinan tetap (snapshot)</strong> bersama bobot dan nilai rating
                            saat ini (FR-31, BR-07). Lanjutkan?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmOpen(false)}>
                            Batal
                        </Button>
                        <Button onClick={handleExecuteSaw} disabled={submitting}>
                            {submitting ? 'Menghitung...' : 'Ya, Hitung & Simpan'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
