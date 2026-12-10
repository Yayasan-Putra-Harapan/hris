import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Archive, Clock, Download, Plus, Search } from 'lucide-react';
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
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface PegawaiOption {
    id: number;
    rujukan_master_id: number;
    nama: string;
    jenjang_id: number;
    jenjang_kode: string;
    status_kepegawaian: string;
    is_nonaktif: boolean;
}

interface KontrakRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    pegawai_status: string;
    jenjang_kode: string;
    nomor_sk: string;
    jenis: string;
    tanggal_mulai: string;
    tanggal_berakhir: string | null;
    status: string;
    expiry_state: 'kadaluarsa' | 'akan_berakhir' | null;
    days_remaining: number | null;
    has_berkas: boolean;
}

interface KontrakSkPageProps {
    items: KontrakRow[];
    pegawaiOptions: PegawaiOption[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        status: string;
        peringatan: string;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

const SK_PRESETS = [
    { value: 'Kontrak Kerja (PKWT)', label: 'Kontrak Kerja (PKWT)', status: 'kontrak', clearEnd: false, closePrev: true },
    { value: 'Perpanjangan Kontrak Kerja', label: 'Perpanjangan Kontrak Kerja', status: 'kontrak', clearEnd: false, closePrev: true },
    { value: 'SK Honorer / Tidak Tetap', label: 'SK Honorer / Tidak Tetap (GTT/PTT)', status: 'honorer', clearEnd: false, closePrev: true },
    { value: 'SK Pengangkatan Pegawai Tetap', label: 'SK Pengangkatan Pegawai Tetap (GTY/PTY)', status: 'tetap', clearEnd: true, closePrev: true },
    { value: 'SK Jabatan Struktural', label: 'SK Jabatan Struktural', status: '', clearEnd: false, closePrev: false },
];

export default function OperasionalKontrakSk({
    items,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: KontrakSkPageProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [status, setStatus] = useState(filters.status);
    const [peringatan, setPeringatan] = useState(filters.peringatan);

    const [openCreate, setOpenCreate] = useState(false);
    const [jenisPreset, setJenisPreset] = useState('Kontrak Kerja (PKWT)');
    const [archiving, setArchiving] = useState<KontrakRow | null>(null);

    const activePegawaiOptions = pegawaiOptions.filter((p) => !p.is_nonaktif);
    const defaultPegawaiId = activePegawaiOptions[0] ? String(activePegawaiOptions[0].id) : '';

    const form = useForm<{
        pegawai_id: string;
        nomor_sk: string;
        jenis: string;
        tanggal_mulai: string;
        tanggal_berakhir: string;
        status: string;
        ubah_status_kepegawaian: string;
        akhiri_kontrak_lama: boolean;
        berkas: File | null;
    }>({
        pegawai_id: defaultPegawaiId,
        nomor_sk: '',
        jenis: 'Kontrak Kerja (PKWT)',
        tanggal_mulai: new Date().toISOString().slice(0, 10),
        tanggal_berakhir: '',
        status: 'aktif',
        ubah_status_kepegawaian: 'kontrak',
        akhiri_kontrak_lama: true,
        berkas: null,
    });

    const selectedPegawai = activePegawaiOptions.find((p) => String(p.id) === form.data.pegawai_id) ?? null;

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; status: string; peringatan: string }> = {}) => {
        router.get(
            '/kontrak-sk',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                status: overrides.status ?? status,
                peringatan: overrides.peringatan ?? peringatan,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilter();
    };

    const handleChangePreset = (val: string) => {
        setJenisPreset(val);
        if (val === '__custom__') {
            form.setData({ ...form.data, jenis: '', ubah_status_kepegawaian: '', akhiri_kontrak_lama: false });
            return;
        }
        const preset = SK_PRESETS.find((p) => p.value === val);
        form.setData({
            ...form.data,
            jenis: val,
            tanggal_berakhir: preset?.clearEnd ? '' : form.data.tanggal_berakhir,
            ubah_status_kepegawaian: form.data.status === 'aktif' ? (preset?.status ?? '') : '',
            akhiri_kontrak_lama: preset?.closePrev ?? false,
        });
    };

    const handleCreateSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!form.data.pegawai_id) return;
        form.post(`/pegawai/${form.data.pegawai_id}/kontrak-sk`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('nomor_sk', 'tanggal_berakhir', 'berkas');
            },
        });
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${archiving.pegawai_id}/kontrak-sk/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <AppLayout
            title="Kontrak & SK"
            description="Rekap kontrak kerja & Surat Keputusan seluruh pegawai sesuai kewenangan jenjang (FR-12)."
        >
            <Head title="Kontrak & SK" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Daftar Kontrak &amp; SK Pegawai ({items.length})</CardTitle>
                        <CardDescription>
                            Pantau masa berlaku kontrak (H-30) dan terbitkan SK baru langsung tanpa membuka profil satu
                            per satu.
                        </CardDescription>
                    </div>
                    {abilities.can_create && activePegawaiOptions.length > 0 && (
                        <Button
                            size="sm"
                            onClick={() => {
                                form.clearErrors();
                                setOpenCreate(true);
                            }}
                        >
                            <Plus className="h-4 w-4" />
                            Tambah Kontrak / SK
                        </Button>
                    )}
                </CardHeader>
                <CardContent className="space-y-4">
                    <form onSubmit={handleSearch} className="grid gap-3 md:grid-cols-12">
                        <div className="relative md:col-span-4">
                            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="Cari nama pegawai, nomor SK, jenis..."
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
                        <div className="md:col-span-2">
                            <NativeSelect
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilter({ status: e.target.value });
                                }}
                            >
                                <option value="">Semua Status</option>
                                <option value="aktif">Aktif</option>
                                <option value="berakhir">Berakhir</option>
                                <option value="dibatalkan">Dibatalkan</option>
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-2">
                            <NativeSelect
                                value={peringatan}
                                onChange={(e) => {
                                    setPeringatan(e.target.value);
                                    applyFilter({ peringatan: e.target.value });
                                }}
                            >
                                <option value="">Semua Masa Berlaku</option>
                                <option value="h30">Akan Berakhir / Lewat (H-30)</option>
                                <option value="kadaluarsa">Sudah Lewat Tanggal</option>
                            </NativeSelect>
                        </div>
                        <div className="flex gap-2 md:col-span-2">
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
                                    <TableHead>Nomor &amp; Jenis SK</TableHead>
                                    <TableHead>Periode</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Berkas</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada data kontrak / SK sesuai filter.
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
                                                <div className="text-xs capitalize text-muted-foreground">
                                                    Status: {item.pegawai_status}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang_kode}</Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="text-sm font-medium">{item.jenis}</div>
                                                <div className="font-mono text-xs text-muted-foreground">
                                                    {item.nomor_sk}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                <div>
                                                    {item.tanggal_mulai} s.d. {item.tanggal_berakhir ?? 'Tidak terbatas'}
                                                </div>
                                                {item.expiry_state === 'kadaluarsa' && (
                                                    <Badge variant="destructive" className="mt-1 gap-1 text-[10px]">
                                                        <Clock className="h-3 w-3" />
                                                        Lewat {Math.abs(item.days_remaining ?? 0)} hari
                                                    </Badge>
                                                )}
                                                {item.expiry_state === 'akan_berakhir' && (
                                                    <Badge
                                                        variant="outline"
                                                        className="mt-1 gap-1 border-amber-400 bg-amber-50 text-[10px] text-amber-800"
                                                    >
                                                        <Clock className="h-3 w-3" />
                                                        {item.days_remaining === 0
                                                            ? 'Berakhir hari ini'
                                                            : `H-${item.days_remaining} hari`}
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        item.status === 'aktif'
                                                            ? 'default'
                                                            : item.status === 'dibatalkan'
                                                              ? 'destructive'
                                                              : 'secondary'
                                                    }
                                                    className="capitalize"
                                                >
                                                    {item.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {item.has_berkas ? (
                                                    <Button size="sm" variant="outline" asChild>
                                                        <a href={`/pegawai/${item.pegawai_id}/kontrak-sk/${item.id}/berkas`}>
                                                            <Download className="h-3.5 w-3.5" />
                                                            Unduh
                                                        </a>
                                                    </Button>
                                                ) : (
                                                    <span className="text-xs text-muted-foreground">—</span>
                                                )}
                                            </TableCell>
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
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Tambah Kontrak / SK Pegawai</DialogTitle>
                            <DialogDescription>
                                Pilih pegawai, isi rincian SK, dan selaraskan status kepegawaian bila diperlukan.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Pegawai *</Label>
                                <NativeSelect
                                    value={form.data.pegawai_id}
                                    onChange={(e) => form.setData('pegawai_id', e.target.value)}
                                    required
                                >
                                    {activePegawaiOptions.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            [{p.jenjang_kode}] {p.nama} (status: {p.status_kepegawaian})
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Nomor SK / Kontrak *</Label>
                                <Input
                                    placeholder="Mis. SK-YPH/2026/015"
                                    value={form.data.nomor_sk}
                                    onChange={(e) => form.setData('nomor_sk', e.target.value)}
                                    required
                                />
                                {form.errors.nomor_sk && (
                                    <p className="text-xs text-destructive">{form.errors.nomor_sk}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jenis SK / Kontrak *</Label>
                                <NativeSelect
                                    value={jenisPreset}
                                    onChange={(e) => handleChangePreset(e.target.value)}
                                >
                                    {SK_PRESETS.map((p) => (
                                        <option key={p.value} value={p.value}>
                                            {p.label}
                                        </option>
                                    ))}
                                    <option value="__custom__">Lainnya (Tulis Manual)</option>
                                </NativeSelect>
                                {jenisPreset === '__custom__' && (
                                    <Input
                                        className="mt-2"
                                        placeholder="Tulis jenis SK..."
                                        value={form.data.jenis}
                                        onChange={(e) => form.setData('jenis', e.target.value)}
                                        required
                                    />
                                )}
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Tanggal Mulai *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal_mulai}
                                        onChange={(e) => form.setData('tanggal_mulai', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Tanggal Berakhir</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal_berakhir}
                                        onChange={(e) => form.setData('tanggal_berakhir', e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Status Dokumen SK *</Label>
                                <NativeSelect
                                    value={form.data.status}
                                    onChange={(e) =>
                                        form.setData({
                                            ...form.data,
                                            status: e.target.value,
                                            ubah_status_kepegawaian:
                                                e.target.value === 'aktif' ? form.data.ubah_status_kepegawaian : '',
                                        })
                                    }
                                >
                                    <option value="aktif">Aktif</option>
                                    <option value="berakhir">Berakhir</option>
                                    <option value="dibatalkan">Dibatalkan</option>
                                </NativeSelect>
                            </div>
                            {form.data.status === 'aktif' && (
                                <div className="space-y-2 rounded-md border bg-muted/40 p-3">
                                    <div className="space-y-1.5">
                                        <Label>Perbarui Status Kepegawaian Pegawai?</Label>
                                        <NativeSelect
                                            value={form.data.ubah_status_kepegawaian}
                                            onChange={(e) => form.setData('ubah_status_kepegawaian', e.target.value)}
                                        >
                                            <option value="">
                                                Tidak mengubah (tetap {selectedPegawai?.status_kepegawaian ?? '-'})
                                            </option>
                                            <option value="honorer">Ubah menjadi Honorer (GTT/PTT)</option>
                                            <option value="kontrak">Ubah menjadi Kontrak (PKWT)</option>
                                            <option value="tetap">Ubah menjadi Pegawai Tetap (GTY/PTY)</option>
                                        </NativeSelect>
                                    </div>
                                    {form.data.ubah_status_kepegawaian !== '' && (
                                        <label className="flex cursor-pointer items-start gap-2 text-xs">
                                            <input
                                                type="checkbox"
                                                className="mt-0.5 h-4 w-4 rounded border-input"
                                                checked={form.data.akhiri_kontrak_lama}
                                                onChange={(e) => form.setData('akhiri_kontrak_lama', e.target.checked)}
                                            />
                                            <span>Tandai kontrak/SK status aktif sebelumnya sebagai Berakhir.</span>
                                        </label>
                                    )}
                                </div>
                            )}
                            <div className="space-y-1.5">
                                <Label>Unggah Berkas SK (PDF/JPG/PNG, maks. 2 MB)</Label>
                                <Input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => form.setData('berkas', e.target.files?.[0] ?? null)}
                                />
                                {form.errors.berkas && <p className="text-xs text-destructive">{form.errors.berkas}</p>}
                            </div>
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
                        <DialogTitle>Arsipkan Kontrak / SK?</DialogTitle>
                        <DialogDescription>
                            SK <strong>{archiving?.nomor_sk}</strong> milik{' '}
                            <strong>{archiving?.pegawai_nama}</strong> akan diarsipkan tanpa dihapus permanen (FR-19).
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
