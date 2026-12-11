import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Download, Eye, FileCheck2, Plus, RotateCcw, Search, ShieldAlert } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface PegawaiOption {
    id: number;
    nama: string;
    jenjang_kode: string;
}

interface PengakhiranRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    jenis: string;
    tanggal: string;
    nomor_sk: string | null;
    keterangan: string | null;
    nama_berkas_asli: string | null;
    has_berkas: boolean;
    pencatat: string;
}

interface PengakhiranPageProps {
    items: PengakhiranRow[];
    pegawaiOptions: PegawaiOption[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        jenis: string;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_cancel: boolean;
    };
}

export default function OperasionalPengakhiranKerja({
    items,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: PengakhiranPageProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [jenis, setJenis] = useState(filters.jenis);
    const [openCreate, setOpenCreate] = useState(false);
    const [cancelTarget, setCancelTarget] = useState<PengakhiranRow | null>(null);

    const form = useForm<{
        pegawai_id: string;
        jenis: string;
        tanggal: string;
        nomor_sk: string;
        keterangan: string;
        berkas: File | null;
    }>({
        pegawai_id: pegawaiOptions[0] ? String(pegawaiOptions[0].id) : '',
        jenis: 'pensiun',
        tanggal: new Date().toISOString().slice(0, 10),
        nomor_sk: '',
        keterangan: '',
        berkas: null,
    });

    const cancelForm = useForm({
        alasan: '',
    });

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; jenis: string }> = {}) => {
        router.get(
            '/pengakhiran-kerja',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                jenis: overrides.jenis ?? jenis,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreateSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!form.data.pegawai_id) return;
        form.post(`/pegawai/${form.data.pegawai_id}/pengakhiran`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('nomor_sk', 'keterangan', 'berkas');
            },
        });
    };

    const handleCancelSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!cancelTarget) return;
        cancelForm.delete(`/pegawai/${cancelTarget.pegawai_id}/pengakhiran`, {
            preserveScroll: true,
            onSuccess: () => {
                setCancelTarget(null);
                cancelForm.reset();
            },
        });
    };

    return (
        <AppLayout
            title="Pengakhiran Hubungan Kerja"
            description="Rekap pegawai yang pensiun, mengundurkan diri, meninggal, atau diberhentikan beserta sinkronisasi status Nonaktif ke MDM."
        >
            <Head title="Pengakhiran Kerja" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            {!abilities.can_create && (
                <Alert>
                    <ShieldAlert className="h-4 w-4" />
                    <AlertDescription>
                        Mode lihat saja: pencatatan dan pembatalan pengakhiran hubungan kerja hanya dilakukan oleh{' '}
                        <strong>SDM Yayasan</strong> atau <strong>Admin</strong>.
                    </AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Daftar Pengakhiran Kerja ({items.length})</CardTitle>
                        <CardDescription>
                            Kontrak &amp; jabatan aktif otomatis ditutup, status di Master Data (MDM) diubah menjadi
                            Nonaktif, dan pegawai dikeluarkan dari kandidat SAW.
                        </CardDescription>
                    </div>
                    {abilities.can_create && pegawaiOptions.length > 0 && (
                        <Button size="sm" variant="destructive" onClick={() => setOpenCreate(true)}>
                            <Plus className="h-4 w-4" />
                            Catat Pengakhiran Kerja
                        </Button>
                    )}
                </CardHeader>
                <CardContent className="space-y-4">
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            applyFilter();
                        }}
                        className="grid gap-3 md:grid-cols-12"
                    >
                        <div className="relative md:col-span-5">
                            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="Cari nama pegawai, nomor SK, atau keterangan..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        {jenjangList.length > 1 && (
                            <div className="md:col-span-2">
                                <NativeSelect
                                    value={jenjangId}
                                    onChange={(e) => {
                                        setJenjangId(e.target.value);
                                        applyFilter({ jenjang_id: e.target.value });
                                    }}
                                >
                                    <option value="">Semua Jenjang</option>
                                    {jenjangList.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.kode}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                        )}
                        <div className="md:col-span-3">
                            <NativeSelect
                                value={jenis}
                                onChange={(e) => {
                                    setJenis(e.target.value);
                                    applyFilter({ jenis: e.target.value });
                                }}
                            >
                                <option value="">Semua Jenis</option>
                                <option value="pensiun">Pensiun</option>
                                <option value="mengundurkan_diri">Mengundurkan Diri</option>
                                <option value="meninggal">Meninggal Dunia</option>
                                <option value="diberhentikan">Diberhentikan</option>
                                <option value="lainnya">Lainnya</option>
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-2">
                            <Button type="submit" variant="secondary" className="w-full">
                                Cari
                            </Button>
                        </div>
                    </form>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Pegawai</TableHead>
                                    <TableHead>Jenjang</TableHead>
                                    <TableHead>Jenis</TableHead>
                                    <TableHead>Tanggal</TableHead>
                                    <TableHead>Nomor SK &amp; Berkas</TableHead>
                                    <TableHead>Keterangan</TableHead>
                                    <TableHead>Pencatat</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                                            Belum ada catatan pengakhiran hubungan kerja.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-medium">{item.pegawai_nama}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang_kode}</Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="destructive" className="capitalize">
                                                    {item.jenis.replaceAll('_', ' ')}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs">{item.tanggal}</TableCell>
                                            <TableCell className="text-xs">
                                                <div className="space-y-1">
                                                    <div className="font-mono">{item.nomor_sk ?? '—'}</div>
                                                    {item.has_berkas && (
                                                        <a
                                                            href={`/pegawai/${item.pegawai_id}/pengakhiran/berkas`}
                                                            className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 hover:underline"
                                                        >
                                                            <Download className="h-3 w-3" />
                                                            Unduh Berkas
                                                        </a>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="max-w-[200px] truncate text-xs">
                                                {item.keterangan ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.pencatat}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {abilities.can_cancel && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => {
                                                                cancelForm.reset();
                                                                setCancelTarget(item);
                                                            }}
                                                            title="Batalkan pengakhiran & aktifkan kembali"
                                                        >
                                                            <RotateCcw className="h-3.5 w-3.5" />
                                                            Aktifkan
                                                        </Button>
                                                    )}
                                                    <Button size="sm" variant="outline" asChild>
                                                        <Link href={`/pegawai/${item.pegawai_id}`}>
                                                            <Eye className="h-3.5 w-3.5" />
                                                            Detail
                                                        </Link>
                                                    </Button>
                                                </div>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Dialog Catat Pengakhiran */}
            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Catat Pengakhiran Hubungan Kerja</DialogTitle>
                            <DialogDescription>
                                Kontrak &amp; jabatan struktural aktif akan otomatis ditutup, dan status di Master Data
                                (MDM) diubah menjadi <strong>Nonaktif</strong> (riwayat guru-mapel tetap tersimpan
                                sebagai histori).
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Pegawai Aktif *</Label>
                                <NativeSelect
                                    value={form.data.pegawai_id}
                                    onChange={(e) => form.setData('pegawai_id', e.target.value)}
                                    required
                                >
                                    {pegawaiOptions.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            [{p.jenjang_kode}] {p.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Jenis Pengakhiran *</Label>
                                    <NativeSelect
                                        value={form.data.jenis}
                                        onChange={(e) => form.setData('jenis', e.target.value)}
                                    >
                                        <option value="pensiun">Pensiun</option>
                                        <option value="mengundurkan_diri">Mengundurkan Diri</option>
                                        <option value="meninggal">Meninggal Dunia</option>
                                        <option value="diberhentikan">Diberhentikan</option>
                                        <option value="lainnya">Lainnya</option>
                                    </NativeSelect>
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Tanggal Efektif *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal}
                                        onChange={(e) => form.setData('tanggal', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Nomor SK / Surat (Opsional)</Label>
                                    <Input
                                        placeholder="Mis. 045/YPH/SK/XII/2026"
                                        value={form.data.nomor_sk}
                                        onChange={(e) => form.setData('nomor_sk', e.target.value)}
                                    />
                                    {form.errors.nomor_sk && (
                                        <p className="text-xs text-destructive">{form.errors.nomor_sk}</p>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Berkas SK (Opsional, maks. 2 MB)</Label>
                                    <Input
                                        type="file"
                                        accept=".pdf,.jpg,.jpeg,.png"
                                        onChange={(e) => form.setData('berkas', e.target.files?.[0] ?? null)}
                                    />
                                    {form.data.berkas && (
                                        <p className="flex items-center gap-1 text-xs text-emerald-700">
                                            <FileCheck2 className="h-3.5 w-3.5" />
                                            {form.data.berkas.name}
                                        </p>
                                    )}
                                    {form.errors.berkas && (
                                        <p className="text-xs text-destructive">{form.errors.berkas}</p>
                                    )}
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Keterangan</Label>
                                <Textarea
                                    rows={2}
                                    placeholder="Catatan tambahan..."
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                                Batal
                            </Button>
                            <Button type="submit" variant="destructive" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan Pengakhiran'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Batalkan / Aktifkan Kembali */}
            <Dialog open={cancelTarget !== null} onOpenChange={(open) => !open && setCancelTarget(null)}>
                <DialogContent>
                    <form onSubmit={handleCancelSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Aktifkan Kembali Pegawai</DialogTitle>
                            <DialogDescription>
                                Batalkan pengakhiran kerja untuk{' '}
                                <strong>{cancelTarget?.pegawai_nama ?? 'pegawai ini'}</strong>? Pegawai akan kembali
                                berstatus aktif di HRIS dan <code>is_aktif = true</code> akan disinkronkan ke Master
                                Data (MDM).
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-1.5">
                            <Label htmlFor="alasan_batal_ops">Alasan Pembatalan / Aktivasi Ulang *</Label>
                            <Textarea
                                id="alasan_batal_ops"
                                rows={3}
                                placeholder="Mis. Kesalahan pencatatan atau SK pengakhiran dibatalkan Yayasan..."
                                value={cancelForm.data.alasan}
                                onChange={(e) => cancelForm.setData('alasan', e.target.value)}
                                required
                            />
                            {cancelForm.errors.alasan && (
                                <p className="text-xs text-destructive">{cancelForm.errors.alasan}</p>
                            )}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCancelTarget(null)}>
                                Tutup
                            </Button>
                            <Button type="submit" disabled={cancelForm.processing}>
                                <RotateCcw className="h-4 w-4" />
                                {cancelForm.processing ? 'Mengaktifkan...' : 'Ya, Aktifkan Kembali'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
