import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { Archive, Eye, FileText, Plus, Search } from 'lucide-react';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import PendidikanInput from '@/components/PendidikanInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface PelamarRow {
    id: number;
    nama_pelamar: string;
    kontak: string;
    telepon: string | null;
    email: string | null;
    pendidikan_terakhir: string;
    posisi: string;
    status: string;
    status_label: string;
    tanggal_daftar: string;
    jenjang: JenjangOption;
    pegawai_id: number | null;
    berkas_count: number;
    diarsipkan_pada: string | null;
}

interface PelamarIndexProps {
    pendaftaranList: PelamarRow[];
    jenjangList: JenjangOption[];
    statusOptions: Array<{ value: string; label: string }>;
    pendidikanOptions: string[];
    filters: {
        q: string;
        status: string;
        jenjang_id: number | null;
        arsip: boolean;
    };
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

function statusBadgeVariant(status: string): 'default' | 'secondary' | 'destructive' | 'outline' {
    switch (status) {
        case 'diterima':
            return 'default';
        case 'ditolak':
            return 'destructive';
        case 'wawancara':
        case 'seleksi_administrasi':
            return 'secondary';
        default:
            return 'outline';
    }
}

export default function PelamarIndex({
    pendaftaranList,
    jenjangList,
    statusOptions,
    pendidikanOptions,
    filters,
    abilities,
}: PelamarIndexProps) {
    const [search, setSearch] = useState(filters.q);
    const [status, setStatus] = useState(filters.status);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [openCreate, setOpenCreate] = useState(false);

    const createForm = useForm({
        nama_pelamar: '',
        telepon: '',
        email: '',
        pendidikan_terakhir: pendidikanOptions[2] ?? 'S1',
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        posisi: '',
    });

    const applyFilter = (overrides: Partial<{ q: string; status: string; jenjang_id: string; arsip: boolean }> = {}) => {
        router.get(
            '/pelamar',
            {
                q: overrides.q ?? search,
                status: overrides.status ?? status,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                arsip: (overrides.arsip ?? filters.arsip) ? 1 : 0,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearchSubmit = (e: FormEvent) => {
        e.preventDefault();
        applyFilter();
    };

    const handleCreateSubmit = (e: FormEvent) => {
        e.preventDefault();
        createForm.post('/pelamar', {
            onSuccess: () => {
                setOpenCreate(false);
                createForm.reset();
            },
        });
    };

    return (
        <AppLayout
            title="Data Pelamar & Penerimaan"
            description="Kelola seleksi pelamar, perbarui status, dan jadikan pelamar diterima sebagai pegawai (FR-08 s.d. FR-10)."
        >
            <Head title="Pelamar & Penerimaan" />

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                    <div>
                        <CardTitle>
                            {filters.arsip ? 'Arsip Data Pelamar' : 'Daftar Pelamar Aktif'}
                        </CardTitle>
                        <CardDescription>
                            Menampilkan {pendaftaranList.length} pelamar sesuai cakupan kewenangan jenjang Anda.
                        </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {abilities.can_archive && (
                            <Button
                                type="button"
                                variant={filters.arsip ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => applyFilter({ arsip: !filters.arsip })}
                            >
                                <Archive className="h-4 w-4" />
                                {filters.arsip ? 'Lihat Pelamar Aktif' : 'Lihat Arsip'}
                            </Button>
                        )}

                        {abilities.can_create && (
                            <Dialog open={openCreate} onOpenChange={setOpenCreate}>
                                <DialogTrigger asChild>
                                    <Button size="sm">
                                        <Plus className="h-4 w-4" />
                                        Tambah Pelamar
                                    </Button>
                                </DialogTrigger>
                                <DialogContent>
                                    <form onSubmit={handleCreateSubmit} className="space-y-4">
                                        <DialogHeader>
                                            <DialogTitle>Tambah Data Pelamar</DialogTitle>
                                            <DialogDescription>
                                                Khusus Ketua SDM dan Pimpinan Yayasan (Matriks 4.2 PRD).
                                            </DialogDescription>
                                        </DialogHeader>

                                        <div className="space-y-3">
                                            <div className="space-y-1.5">
                                                <Label htmlFor="nama_pelamar">Nama Pelamar *</Label>
                                                <Input
                                                    id="nama_pelamar"
                                                    value={createForm.data.nama_pelamar}
                                                    onChange={(e) => createForm.setData('nama_pelamar', e.target.value)}
                                                    required
                                                />
                                                {createForm.errors.nama_pelamar && (
                                                    <p className="text-xs text-destructive">
                                                        {createForm.errors.nama_pelamar}
                                                    </p>
                                                )}
                                            </div>

                                            <div className="grid gap-3 sm:grid-cols-2">
                                                <div className="space-y-1.5">
                                                    <Label htmlFor="telepon">Nomor Telepon *</Label>
                                                    <Input
                                                        id="telepon"
                                                        type="tel"
                                                        placeholder="081234567890"
                                                        value={createForm.data.telepon}
                                                        onChange={(e) => createForm.setData('telepon', e.target.value)}
                                                        required
                                                    />
                                                    {createForm.errors.telepon && (
                                                        <p className="text-xs text-destructive">
                                                            {createForm.errors.telepon}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="email">Alamat Surel (Email) *</Label>
                                                    <Input
                                                        id="email"
                                                        type="email"
                                                        placeholder="nama@email.com"
                                                        value={createForm.data.email}
                                                        onChange={(e) => createForm.setData('email', e.target.value)}
                                                        required
                                                    />
                                                    {createForm.errors.email && (
                                                        <p className="text-xs text-destructive">
                                                            {createForm.errors.email}
                                                        </p>
                                                    )}
                                                </div>
                                            </div>

                                            <PendidikanInput
                                                idPrefix="pelamar_pendidikan"
                                                label="Pendidikan Terakhir & Jurusan"
                                                value={createForm.data.pendidikan_terakhir}
                                                options={pendidikanOptions}
                                                onChange={(val) => createForm.setData('pendidikan_terakhir', val)}
                                                required
                                                error={createForm.errors.pendidikan_terakhir}
                                            />

                                            <div className="space-y-1.5">
                                                <Label htmlFor="jenjang_id">Jenjang *</Label>
                                                <NativeSelect
                                                    id="jenjang_id"
                                                    value={createForm.data.jenjang_id}
                                                    onChange={(e) => createForm.setData('jenjang_id', e.target.value)}
                                                >
                                                    {jenjangList.map((j) => (
                                                        <option key={j.id} value={j.id}>
                                                            {j.kode} — {j.nama}
                                                        </option>
                                                    ))}
                                                </NativeSelect>
                                            </div>

                                            <div className="space-y-1.5">
                                                <Label htmlFor="posisi">Posisi yang Dilamar *</Label>
                                                <Input
                                                    id="posisi"
                                                    value={createForm.data.posisi}
                                                    onChange={(e) => createForm.setData('posisi', e.target.value)}
                                                    required
                                                />
                                            </div>
                                        </div>

                                        <DialogFooter>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() => setOpenCreate(false)}
                                            >
                                                Batal
                                            </Button>
                                            <Button type="submit" disabled={createForm.processing}>
                                                Simpan Pelamar
                                            </Button>
                                        </DialogFooter>
                                    </form>
                                </DialogContent>
                            </Dialog>
                        )}
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    <form onSubmit={handleSearchSubmit} className="grid gap-3 md:grid-cols-12">
                        <div className="md:col-span-5">
                            <Input
                                placeholder="Cari nama pelamar, posisi, atau kontak..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="md:col-span-3">
                            <NativeSelect
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilter({ status: e.target.value });
                                }}
                            >
                                <option value="">Semua Status</option>
                                {statusOptions.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                        {opt.label}
                                    </option>
                                ))}
                            </NativeSelect>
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
                            <Button type="submit" variant="secondary" className="w-full">
                                <Search className="h-4 w-4" />
                                Cari
                            </Button>
                        </div>
                    </form>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Pelamar</TableHead>
                                    <TableHead>Jenjang &amp; Posisi</TableHead>
                                    <TableHead>Pendidikan</TableHead>
                                    <TableHead>Tanggal Daftar</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Berkas</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pendaftaranList.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada data pelamar yang sesuai.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    pendaftaranList.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <div className="font-medium">{item.nama_pelamar}</div>
                                                <div className="text-xs text-muted-foreground">
                                                    {item.telepon || item.email ? (
                                                        <>
                                                            <span>{item.telepon ?? '—'}</span>
                                                            {' · '}
                                                            <span>{item.email ?? '—'}</span>
                                                        </>
                                                    ) : (
                                                        item.kontak
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant="outline">{item.jenjang.kode}</Badge>
                                                    <span>{item.posisi}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>{item.pendidikan_terakhir}</TableCell>
                                            <TableCell className="text-xs">{item.tanggal_daftar}</TableCell>
                                            <TableCell>
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <Badge variant={statusBadgeVariant(item.status)}>
                                                        {item.status_label}
                                                    </Badge>
                                                    {item.pegawai_id && (
                                                        <Badge variant="outline" className="text-[11px]">
                                                            Sudah Jadi Pegawai
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                                                    <FileText className="h-3.5 w-3.5" />
                                                    {item.berkas_count}
                                                </span>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link href={`/pelamar/${item.id}`}>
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
        </AppLayout>
    );
}
