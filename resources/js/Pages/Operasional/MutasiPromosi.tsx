import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Archive, Plus, Search } from 'lucide-react';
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
    is_nonaktif: boolean;
    jabatan_aktif_id?: number | null;
    jabatan_aktif_nama?: string | null;
}

interface MutasiRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    jenis_perubahan: string;
    jabatan_lama_nama: string;
    jabatan_baru_nama: string;
    tanggal_efektif: string;
    tanggal_selesai: string | null;
    nomor_sk: string | null;
    keterangan: string | null;
}

interface MutasiPromosiProps {
    items: MutasiRow[];
    pegawaiOptions: PegawaiOption[];
    jabatanOptions: Array<{ id: number; label: string }>;
    skByPegawai: Record<number, Array<{ id: number; nomor_sk: string; jenis: string }>>;
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        jenis: string;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

export default function OperasionalMutasiPromosi({
    items,
    pegawaiOptions,
    jabatanOptions,
    skByPegawai,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: MutasiPromosiProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [jenis, setJenis] = useState(filters.jenis);
    const [openCreate, setOpenCreate] = useState(false);
    const [archiving, setArchiving] = useState<MutasiRow | null>(null);

    const activePegawai = pegawaiOptions.filter((p) => !p.is_nonaktif);
    const firstPegawai = activePegawai[0] ?? null;
    const form = useForm({
        pegawai_id: firstPegawai ? String(firstPegawai.id) : '',
        jenis_perubahan: 'promosi',
        jabatan_lama_id: firstPegawai?.jabatan_aktif_id ? String(firstPegawai.jabatan_aktif_id) : '',
        jabatan_baru_id: '',
        unit_lama: '',
        unit_baru: '',
        tanggal_efektif: new Date().toISOString().slice(0, 10),
        tanggal_selesai: '',
        sk_id: '',
        keterangan: '',
        akhiri_jabatan_lama: true,
    });

    const skOptions = form.data.pegawai_id ? skByPegawai[Number(form.data.pegawai_id)] ?? [] : [];

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; jenis: string }> = {}) => {
        router.get(
            '/mutasi-promosi',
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
        form.post(`/pegawai/${form.data.pegawai_id}/riwayat-jabatan`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('jabatan_lama_id', 'jabatan_baru_id', 'unit_lama', 'unit_baru', 'tanggal_selesai', 'sk_id', 'keterangan');
            },
        });
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${archiving.pegawai_id}/riwayat-jabatan/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <AppLayout
            title="Mutasi & Promosi Jabatan"
            description="Rekap riwayat promosi, mutasi, rotasi, dan pengangkatan jabatan lintas pegawai (FR-13)."
        >
            <Head title="Mutasi & Promosi" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Riwayat Mutasi &amp; Promosi ({items.length})</CardTitle>
                        <CardDescription>
                            Pengalaman jabatan struktural yang tercatat di sini ikut diperhitungkan dalam kriteria SAW.
                        </CardDescription>
                    </div>
                    {abilities.can_create && activePegawai.length > 0 && (
                        <Button size="sm" onClick={() => setOpenCreate(true)}>
                            <Plus className="h-4 w-4" />
                            Catat Mutasi / Promosi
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
                            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="Cari nama pegawai, jabatan, nomor SK..."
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
                                <option value="">Semua Jenis Perubahan</option>
                                <option value="promosi">Promosi</option>
                                <option value="mutasi">Mutasi</option>
                                <option value="rotasi">Rotasi</option>
                                <option value="pengangkatan">Pengangkatan</option>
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
                                    <TableHead>Jabatan Lama → Baru</TableHead>
                                    <TableHead>Periode</TableHead>
                                    <TableHead>SK</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada riwayat mutasi / promosi jabatan.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <Link
                                                    href={`/pegawai/${item.pegawai_id}`}
                                                    className="font-medium text-primary hover:underline"
                                                >
                                                    {item.pegawai_nama}
                                                </Link>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang_kode}</Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="capitalize">
                                                    {item.jenis_perubahan}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                <span className="text-muted-foreground">{item.jabatan_lama_nama}</span>
                                                <span className="mx-1.5">→</span>
                                                <span className="font-medium">{item.jabatan_baru_nama}</span>
                                                {item.keterangan && (
                                                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                                                        {item.keterangan}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                {item.tanggal_efektif} s.d. {item.tanggal_selesai ?? 'Sekarang'}
                                            </TableCell>
                                            <TableCell className="font-mono text-xs">{item.nomor_sk ?? '—'}</TableCell>
                                            <TableCell className="text-right">
                                                {abilities.can_archive && (
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={() => setArchiving(item)}
                                                    >
                                                        <Archive className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
                <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Catat Mutasi / Promosi Jabatan</DialogTitle>
                            <DialogDescription>
                                Catat perubahan jabatan pegawai beserta SK rujukannya bila tersedia.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Pegawai *</Label>
                                <NativeSelect
                                    value={form.data.pegawai_id}
                                    onChange={(e) => {
                                        const picked = activePegawai.find((p) => String(p.id) === e.target.value);
                                        form.setData({
                                            ...form.data,
                                            pegawai_id: e.target.value,
                                            jabatan_lama_id: picked?.jabatan_aktif_id
                                                ? String(picked.jabatan_aktif_id)
                                                : '',
                                            sk_id: '',
                                        });
                                    }}
                                    required
                                >
                                    {activePegawai.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            [{p.jenjang_kode}] {p.nama}
                                            {p.jabatan_aktif_nama ? ` — ${p.jabatan_aktif_nama}` : ''}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jenis Perubahan *</Label>
                                <NativeSelect
                                    value={form.data.jenis_perubahan}
                                    onChange={(e) => form.setData('jenis_perubahan', e.target.value)}
                                >
                                    <option value="promosi">Promosi</option>
                                    <option value="mutasi">Mutasi</option>
                                    <option value="rotasi">Rotasi</option>
                                    <option value="pengangkatan">Pengangkatan</option>
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>SK Terkait (Opsional)</Label>
                                <NativeSelect
                                    value={form.data.sk_id}
                                    onChange={(e) => form.setData('sk_id', e.target.value)}
                                >
                                    <option value="">-- Tanpa SK --</option>
                                    {skOptions.map((sk) => (
                                        <option key={sk.id} value={sk.id}>
                                            {sk.nomor_sk} ({sk.jenis})
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jabatan Lama (Opsional)</Label>
                                <NativeSelect
                                    value={form.data.jabatan_lama_id}
                                    onChange={(e) => form.setData('jabatan_lama_id', e.target.value)}
                                >
                                    <option value="">-- Tidak dipilih --</option>
                                    {jabatanOptions.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jabatan Baru (Opsional)</Label>
                                <NativeSelect
                                    value={form.data.jabatan_baru_id}
                                    onChange={(e) => form.setData('jabatan_baru_id', e.target.value)}
                                >
                                    <option value="">-- Tidak dipilih --</option>
                                    {jabatanOptions.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Unit Lama (Opsional)</Label>
                                <Input
                                    value={form.data.unit_lama}
                                    onChange={(e) => form.setData('unit_lama', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Unit Baru (Opsional)</Label>
                                <Input
                                    value={form.data.unit_baru}
                                    onChange={(e) => form.setData('unit_baru', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Efektif *</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal_efektif}
                                    onChange={(e) => form.setData('tanggal_efektif', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Selesai (Opsional)</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal_selesai}
                                    onChange={(e) => form.setData('tanggal_selesai', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Keterangan</Label>
                                <Textarea
                                    rows={2}
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                />
                            </div>
                            <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-muted/40 p-2.5 text-xs sm:col-span-2">
                                <input
                                    type="checkbox"
                                    className="mt-0.5 h-4 w-4 rounded border-input"
                                    checked={form.data.akhiri_jabatan_lama}
                                    onChange={(e) => form.setData('akhiri_jabatan_lama', e.target.checked)}
                                />
                                <span>
                                    Akhiri masa jabatan struktural aktif sebelumnya secara otomatis (hapus centang bila
                                    pegawai merangkap jabatan).
                                </span>
                            </label>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenCreate(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={archiving !== null} onOpenChange={(o) => !o && setArchiving(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Arsipkan Riwayat Jabatan?</DialogTitle>
                        <DialogDescription>
                            Riwayat <strong>{archiving?.jenis_perubahan}</strong> milik{' '}
                            <strong>{archiving?.pegawai_nama}</strong> akan diarsipkan tanpa dihapus permanen.
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setArchiving(null)}>
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={handleArchive}>
                            Ya, Arsipkan
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
