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
}

interface PelanggaranRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    jenis: string;
    tingkat: string;
    sanksi: string;
    tanggal: string;
    keterangan: string | null;
}

interface PelanggaranPageProps {
    items: PelanggaranRow[];
    pegawaiOptions: PegawaiOption[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        tingkat: string;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

export default function OperasionalPelanggaran({
    items,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: PelanggaranPageProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [tingkat, setTingkat] = useState(filters.tingkat);
    const [openCreate, setOpenCreate] = useState(false);
    const [archiving, setArchiving] = useState<PelanggaranRow | null>(null);

    const activePegawai = pegawaiOptions.filter((p) => !p.is_nonaktif);
    const form = useForm({
        pegawai_id: activePegawai[0] ? String(activePegawai[0].id) : '',
        jenis: '',
        tingkat: 'ringan',
        sanksi: '',
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: '',
    });

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; tingkat: string }> = {}) => {
        router.get(
            '/pelanggaran',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                tingkat: overrides.tingkat ?? tingkat,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreateSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!form.data.pegawai_id) return;
        form.post(`/pegawai/${form.data.pegawai_id}/pelanggaran`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('jenis', 'sanksi', 'keterangan');
            },
        });
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${archiving.pegawai_id}/pelanggaran/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <AppLayout
            title="Riwayat Pelanggaran & Hukuman"
            description="Rekap pencatatan pelanggaran disiplin dan sanksi seluruh pegawai sesuai jenjang (FR-14)."
        >
            <Head title="Pelanggaran" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Daftar Pelanggaran ({items.length})</CardTitle>
                        <CardDescription>
                            Data pelanggaran ikut diperhitungkan sebagai kriteria Cost pada rekomendasi promosi SAW.
                        </CardDescription>
                    </div>
                    {abilities.can_create && activePegawai.length > 0 && (
                        <Button size="sm" onClick={() => setOpenCreate(true)}>
                            <Plus className="h-4 w-4" />
                            Catat Pelanggaran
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
                                placeholder="Cari nama pegawai, jenis pelanggaran, sanksi..."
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
                                value={tingkat}
                                onChange={(e) => {
                                    setTingkat(e.target.value);
                                    applyFilter({ tingkat: e.target.value });
                                }}
                            >
                                <option value="">Semua Tingkat</option>
                                <option value="ringan">Ringan</option>
                                <option value="sedang">Sedang</option>
                                <option value="berat">Berat</option>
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
                                    <TableHead>Tanggal</TableHead>
                                    <TableHead>Jenis Pelanggaran</TableHead>
                                    <TableHead>Tingkat</TableHead>
                                    <TableHead>Sanksi</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada catatan pelanggaran.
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
                                            <TableCell className="text-xs">{item.tanggal}</TableCell>
                                            <TableCell>
                                                <div className="font-medium">{item.jenis}</div>
                                                {item.keterangan && (
                                                    <div className="text-xs text-muted-foreground">
                                                        {item.keterangan}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        item.tingkat === 'berat'
                                                            ? 'destructive'
                                                            : item.tingkat === 'sedang'
                                                              ? 'default'
                                                              : 'secondary'
                                                    }
                                                    className="capitalize"
                                                >
                                                    {item.tingkat}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-xs">{item.sanksi}</TableCell>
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
                <DialogContent>
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Catat Pelanggaran Pegawai</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Pegawai *</Label>
                                <NativeSelect
                                    value={form.data.pegawai_id}
                                    onChange={(e) => form.setData('pegawai_id', e.target.value)}
                                    required
                                >
                                    {activePegawai.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            [{p.jenjang_kode}] {p.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jenis Pelanggaran *</Label>
                                <Input
                                    value={form.data.jenis}
                                    onChange={(e) => form.setData('jenis', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Tingkat *</Label>
                                    <NativeSelect
                                        value={form.data.tingkat}
                                        onChange={(e) => form.setData('tingkat', e.target.value)}
                                    >
                                        <option value="ringan">Ringan</option>
                                        <option value="sedang">Sedang</option>
                                        <option value="berat">Berat</option>
                                    </NativeSelect>
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Tanggal *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal}
                                        onChange={(e) => form.setData('tanggal', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Sanksi *</Label>
                                <Input
                                    placeholder="Mis. Teguran Lisan, SP 1, SP 2"
                                    value={form.data.sanksi}
                                    onChange={(e) => form.setData('sanksi', e.target.value)}
                                    required
                                />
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
                            <Button type="submit" disabled={form.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={archiving !== null} onOpenChange={(o) => !o && setArchiving(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Arsipkan Riwayat Pelanggaran?</DialogTitle>
                        <DialogDescription>
                            Pelanggaran <strong>{archiving?.jenis}</strong> milik{' '}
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
