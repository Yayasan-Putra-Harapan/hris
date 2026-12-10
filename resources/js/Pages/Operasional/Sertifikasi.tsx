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
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface PegawaiOption {
    id: number;
    nama: string;
    jenjang_kode: string;
    is_nonaktif: boolean;
}

interface SertifikasiRow {
    id: number;
    pegawai_id: number;
    pegawai_nama: string;
    jenjang_kode: string;
    jenis: string;
    nomor: string;
    tanggal_terbit: string;
    masa_berlaku: string | null;
    status: string;
    status_efektif: string;
}

interface SertifikasiPageProps {
    items: SertifikasiRow[];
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

export default function OperasionalSertifikasi({
    items,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: SertifikasiPageProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [status, setStatus] = useState(filters.status);
    const [openCreate, setOpenCreate] = useState(false);
    const [archiving, setArchiving] = useState<SertifikasiRow | null>(null);

    const activePegawai = pegawaiOptions.filter((p) => !p.is_nonaktif);
    const form = useForm({
        pegawai_id: activePegawai[0] ? String(activePegawai[0].id) : '',
        jenis: '',
        nomor: '',
        tanggal_terbit: new Date().toISOString().slice(0, 10),
        masa_berlaku: '',
        status: 'berlaku',
    });

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string; status: string }> = {}) => {
        router.get(
            '/sertifikasi',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                status: overrides.status ?? status,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleCreateSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!form.data.pegawai_id) return;
        form.post(`/pegawai/${form.data.pegawai_id}/sertifikasi`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpenCreate(false);
                form.reset('jenis', 'nomor', 'masa_berlaku');
            },
        });
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${archiving.pegawai_id}/sertifikasi/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <AppLayout
            title="Sertifikasi Guru & Pegawai"
            description="Rekap sertifikat pendidik dan sertifikasi profesi seluruh pegawai sesuai jenjang (FR-16)."
        >
            <Head title="Sertifikasi" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="text-base">Daftar Sertifikasi ({items.length})</CardTitle>
                        <CardDescription>
                            Status efektif otomatis menandai kedaluwarsa apabila melewati masa berlaku.
                        </CardDescription>
                    </div>
                    {abilities.can_create && activePegawai.length > 0 && (
                        <Button size="sm" onClick={() => setOpenCreate(true)}>
                            <Plus className="h-4 w-4" />
                            Tambah Sertifikasi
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
                                placeholder="Cari nama pegawai, jenis, atau nomor sertifikat..."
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
                                <option value="">Semua Status</option>
                                <option value="berlaku">Berlaku</option>
                                <option value="kedaluwarsa">Kedaluwarsa</option>
                                <option value="proses">Proses</option>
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
                                    <TableHead>Jenis Sertifikasi</TableHead>
                                    <TableHead>Nomor</TableHead>
                                    <TableHead>Terbit / Berlaku</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada data sertifikasi.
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
                                            <TableCell className="font-medium">{item.jenis}</TableCell>
                                            <TableCell className="font-mono text-xs">{item.nomor}</TableCell>
                                            <TableCell className="text-xs">
                                                <div>Terbit: {item.tanggal_terbit}</div>
                                                <div className="text-muted-foreground">
                                                    Berlaku s.d.: {item.masa_berlaku ?? 'Seumur hidup'}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        item.status_efektif === 'berlaku'
                                                            ? 'default'
                                                            : item.status_efektif === 'kedaluwarsa'
                                                              ? 'destructive'
                                                              : 'secondary'
                                                    }
                                                    className="capitalize"
                                                >
                                                    {item.status_efektif}
                                                </Badge>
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
                <DialogContent>
                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Tambah Sertifikasi Pegawai</DialogTitle>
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
                                <Label>Jenis Sertifikasi *</Label>
                                <Input
                                    placeholder="Mis. Sertifikat Pendidik (Serdik), PPG, Tahfidz"
                                    value={form.data.jenis}
                                    onChange={(e) => form.setData('jenis', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Nomor Sertifikat *</Label>
                                <Input
                                    value={form.data.nomor}
                                    onChange={(e) => form.setData('nomor', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Tanggal Terbit *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal_terbit}
                                        onChange={(e) => form.setData('tanggal_terbit', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Masa Berlaku (Opsional)</Label>
                                    <Input
                                        type="date"
                                        value={form.data.masa_berlaku}
                                        onChange={(e) => form.setData('masa_berlaku', e.target.value)}
                                    />
                                </div>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Status *</Label>
                                <NativeSelect
                                    value={form.data.status}
                                    onChange={(e) => form.setData('status', e.target.value)}
                                >
                                    <option value="berlaku">Berlaku</option>
                                    <option value="kedaluwarsa">Kedaluwarsa</option>
                                    <option value="proses">Proses</option>
                                </NativeSelect>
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
                        <DialogTitle>Arsipkan Sertifikasi?</DialogTitle>
                        <DialogDescription>
                            Sertifikasi <strong>{archiving?.jenis}</strong> milik{' '}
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
