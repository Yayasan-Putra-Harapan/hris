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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface PegawaiOption {
    id: number;
    nama: string;
    jenjang_kode: string;
    is_nonaktif: boolean;
}

interface PelatihanRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    nama: string;
    penyelenggara: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    jam: number;
    status: string;
}

interface TargetRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    target: string;
    target_selesai: string;
    progres: number;
    status: string;
    catatan: string | null;
}

interface PelatihanPageProps {
    pelatihanItems: PelatihanRow[];
    targetItems: TargetRow[];
    pegawaiOptions: PegawaiOption[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        status: string;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

export default function OperasionalPelatihan({
    pelatihanItems,
    targetItems,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: PelatihanPageProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [status, setStatus] = useState(filters.status);
    const [openPelatihan, setOpenPelatihan] = useState(false);
    const [openTarget, setOpenTarget] = useState(false);
    const [archiving, setArchiving] = useState<{ kind: 'pelatihan' | 'target'; pegawai_id: number; id: number; label: string } | null>(null);

    const activePegawai = pegawaiOptions.filter((p) => !p.is_nonaktif);
    const defaultPegawaiId = activePegawai[0] ? String(activePegawai[0].id) : '';

    const pelatihanForm = useForm({
        pegawai_id: defaultPegawaiId,
        nama: '',
        penyelenggara: '',
        tanggal_mulai: new Date().toISOString().slice(0, 10),
        tanggal_selesai: new Date().toISOString().slice(0, 10),
        jam: '8',
        status: 'selesai',
    });

    const targetForm = useForm({
        pegawai_id: defaultPegawaiId,
        target: '',
        target_selesai: new Date().toISOString().slice(0, 10),
        progres: '0',
        status: 'berjalan',
        catatan: '',
    });

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; status: string }> = {}) => {
        router.get(
            '/pelatihan',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                status: overrides.status ?? status,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreatePelatihan = (e: FormEvent) => {
        e.preventDefault();
        if (!pelatihanForm.data.pegawai_id) return;
        pelatihanForm.post(`/pegawai/${pelatihanForm.data.pegawai_id}/pelatihan`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpenPelatihan(false);
                pelatihanForm.reset('nama', 'penyelenggara');
            },
        });
    };

    const handleCreateTarget = (e: FormEvent) => {
        e.preventDefault();
        if (!targetForm.data.pegawai_id) return;
        targetForm.post(`/pegawai/${targetForm.data.pegawai_id}/target-peningkatan`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpenTarget(false);
                targetForm.reset('target', 'catatan');
            },
        });
    };

    const handleArchive = () => {
        if (!archiving) return;
        const url =
            archiving.kind === 'pelatihan'
                ? `/pegawai/${archiving.pegawai_id}/pelatihan/${archiving.id}/arsip`
                : `/pegawai/${archiving.pegawai_id}/target-peningkatan/${archiving.id}/arsip`;
        router.post(url, {}, { preserveScroll: true, onFinish: () => setArchiving(null) });
    };

    return (
        <AppLayout
            title="Pelatihan & Target Kompetensi"
            description="Rekap riwayat pelatihan dan target peningkatan kompetensi seluruh pegawai (FR-15)."
        >
            <Head title="Pelatihan & Target" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Pengembangan Kompetensi Pegawai</CardTitle>
                        <CardDescription>
                            Pelatihan berstatus Selesai ikut dihitung pada kriteria Pelatihan di SAW.
                        </CardDescription>
                    </div>
                    {abilities.can_create && activePegawai.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                            <Button size="sm" variant="outline" onClick={() => setOpenTarget(true)}>
                                <Plus className="h-4 w-4" />
                                Tambah Target
                            </Button>
                            <Button size="sm" onClick={() => setOpenPelatihan(true)}>
                                <Plus className="h-4 w-4" />
                                Tambah Pelatihan
                            </Button>
                        </div>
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
                                placeholder="Cari pegawai, judul pelatihan, atau target..."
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
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilter({ status: e.target.value });
                                }}
                            >
                                <option value="">Semua Status Pelatihan</option>
                                <option value="selesai">Selesai</option>
                                <option value="sedang_berjalan">Sedang Berjalan</option>
                                <option value="dibatalkan">Dibatalkan</option>
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-2">
                            <Button type="submit" variant="secondary" className="w-full">
                                Cari
                            </Button>
                        </div>
                    </form>

                    <Tabs defaultValue="pelatihan">
                        <TabsList>
                            <TabsTrigger value="pelatihan">Riwayat Pelatihan ({pelatihanItems.length})</TabsTrigger>
                            <TabsTrigger value="target">Target Peningkatan ({targetItems.length})</TabsTrigger>
                        </TabsList>

                        <TabsContent value="pelatihan" className="mt-3">
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pegawai</TableHead>
                                            <TableHead>Jenjang</TableHead>
                                            <TableHead>Pelatihan &amp; Penyelenggara</TableHead>
                                            <TableHead>Tanggal</TableHead>
                                            <TableHead>Durasi</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {pelatihanItems.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                                    Belum ada data pelatihan.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            pelatihanItems.map((item) => (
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
                                                        <div className="font-medium">{item.nama}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {item.penyelenggara}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-xs">
                                                        {item.tanggal_mulai} s.d. {item.tanggal_selesai}
                                                    </TableCell>
                                                    <TableCell className="text-xs">{item.jam} jam</TableCell>
                                                    <TableCell>
                                                        <Badge
                                                            variant={item.status === 'selesai' ? 'default' : 'secondary'}
                                                            className="capitalize"
                                                        >
                                                            {item.status.replaceAll('_', ' ')}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {abilities.can_archive && (
                                                            <Button
                                                                size="sm"
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setArchiving({
                                                                        kind: 'pelatihan',
                                                                        pegawai_id: item.pegawai_id,
                                                                        id: item.id,
                                                                        label: `${item.nama} (${item.pegawai_nama})`,
                                                                    })
                                                                }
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
                        </TabsContent>

                        <TabsContent value="target" className="mt-3">
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Pegawai</TableHead>
                                            <TableHead>Jenjang</TableHead>
                                            <TableHead>Target Kompetensi</TableHead>
                                            <TableHead>Target Selesai</TableHead>
                                            <TableHead>Progres</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {targetItems.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                                    Belum ada target peningkatan kompetensi.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            targetItems.map((item) => (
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
                                                        <div className="font-medium">{item.target}</div>
                                                        {item.catatan && (
                                                            <div className="text-xs text-muted-foreground">
                                                                {item.catatan}
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-xs">{item.target_selesai}</TableCell>
                                                    <TableCell className="text-xs font-medium">{item.progres}%</TableCell>
                                                    <TableCell>
                                                        <Badge
                                                            variant={item.status === 'tercapai' ? 'default' : 'secondary'}
                                                            className="capitalize"
                                                        >
                                                            {item.status}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        {abilities.can_archive && (
                                                            <Button
                                                                size="sm"
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setArchiving({
                                                                        kind: 'target',
                                                                        pegawai_id: item.pegawai_id,
                                                                        id: item.id,
                                                                        label: `${item.target} (${item.pegawai_nama})`,
                                                                    })
                                                                }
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
                        </TabsContent>
                    </Tabs>
                </CardContent>
            </Card>

            <Dialog open={openPelatihan} onOpenChange={setOpenPelatihan}>
                <DialogContent>
                    <form onSubmit={handleCreatePelatihan} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Tambah Riwayat Pelatihan</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Pegawai *</Label>
                                <NativeSelect
                                    value={pelatihanForm.data.pegawai_id}
                                    onChange={(e) => pelatihanForm.setData('pegawai_id', e.target.value)}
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
                                <Label>Nama Pelatihan *</Label>
                                <Input
                                    value={pelatihanForm.data.nama}
                                    onChange={(e) => pelatihanForm.setData('nama', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Penyelenggara *</Label>
                                <Input
                                    value={pelatihanForm.data.penyelenggara}
                                    onChange={(e) => pelatihanForm.setData('penyelenggara', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Tanggal Mulai *</Label>
                                    <Input
                                        type="date"
                                        value={pelatihanForm.data.tanggal_mulai}
                                        onChange={(e) => pelatihanForm.setData('tanggal_mulai', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Tanggal Selesai *</Label>
                                    <Input
                                        type="date"
                                        value={pelatihanForm.data.tanggal_selesai}
                                        onChange={(e) => pelatihanForm.setData('tanggal_selesai', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Durasi (Jam) *</Label>
                                    <Input
                                        type="number"
                                        min={1}
                                        value={pelatihanForm.data.jam}
                                        onChange={(e) => pelatihanForm.setData('jam', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Status *</Label>
                                    <NativeSelect
                                        value={pelatihanForm.data.status}
                                        onChange={(e) => pelatihanForm.setData('status', e.target.value)}
                                    >
                                        <option value="selesai">Selesai</option>
                                        <option value="sedang_berjalan">Sedang Berjalan</option>
                                        <option value="dibatalkan">Dibatalkan</option>
                                    </NativeSelect>
                                </div>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenPelatihan(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={pelatihanForm.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={openTarget} onOpenChange={setOpenTarget}>
                <DialogContent>
                    <form onSubmit={handleCreateTarget} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Tambah Target Peningkatan Kompetensi</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Pegawai *</Label>
                                <NativeSelect
                                    value={targetForm.data.pegawai_id}
                                    onChange={(e) => targetForm.setData('pegawai_id', e.target.value)}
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
                                <Label>Uraian Target *</Label>
                                <Input
                                    value={targetForm.data.target}
                                    onChange={(e) => targetForm.setData('target', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1.5">
                                    <Label>Target Selesai *</Label>
                                    <Input
                                        type="date"
                                        value={targetForm.data.target_selesai}
                                        onChange={(e) => targetForm.setData('target_selesai', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Progres (%)</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={targetForm.data.progres}
                                        onChange={(e) => targetForm.setData('progres', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Status *</Label>
                                    <NativeSelect
                                        value={targetForm.data.status}
                                        onChange={(e) => targetForm.setData('status', e.target.value)}
                                    >
                                        <option value="berjalan">Berjalan</option>
                                        <option value="tercapai">Tercapai</option>
                                        <option value="tertunda">Tertunda</option>
                                    </NativeSelect>
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Catatan</Label>
                                <Textarea
                                    rows={2}
                                    value={targetForm.data.catatan}
                                    onChange={(e) => targetForm.setData('catatan', e.target.value)}
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenTarget(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={targetForm.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={archiving !== null} onOpenChange={(o) => !o && setArchiving(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Arsipkan Data?</DialogTitle>
                        <DialogDescription>
                            Data <strong>{archiving?.label}</strong> akan diarsipkan tanpa dihapus permanen.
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
