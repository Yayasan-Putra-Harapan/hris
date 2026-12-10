import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Eye, Plus, Search } from 'lucide-react';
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
    keterangan: string | null;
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

    const form = useForm({
        pegawai_id: pegawaiOptions[0] ? String(pegawaiOptions[0].id) : '',
        jenis: 'pensiun',
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: '',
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
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('keterangan');
            },
        });
    };

    return (
        <AppLayout
            title="Pengakhiran Hubungan Kerja"
            description="Rekap pegawai yang pensiun, mengundurkan diri, meninggal, atau diberhentikan (FR-17)."
        >
            <Head title="Pengakhiran Kerja" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Daftar Pengakhiran Kerja ({items.length})</CardTitle>
                        <CardDescription>
                            Pegawai yang tercatat di sini otomatis berstatus nonaktif dan tidak muncul sebagai kandidat
                            promosi SAW.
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
                            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="Cari nama pegawai atau keterangan..."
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
                                    <TableHead>Keterangan</TableHead>
                                    <TableHead>Pencatat</TableHead>
                                    <TableHead className="text-right">Profil</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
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
                                            <TableCell className="text-xs">{item.keterangan ?? '—'}</TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.pencatat}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link href={`/pegawai/${item.pegawai_id}`}>
                                                        <Eye className="h-3.5 w-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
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
                <DialogContent>
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Catat Pengakhiran Hubungan Kerja</DialogTitle>
                            <DialogDescription>
                                Pencatatan bersifat 1:1 per pegawai dan langsung menonaktifkan pegawai dari kandidat
                                promosi SAW.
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
                            <div className="space-y-1.5">
                                <Label>Keterangan</Label>
                                <Textarea
                                    rows={2}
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
        </AppLayout>
    );
}
