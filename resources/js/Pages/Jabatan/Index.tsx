import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Briefcase, Pencil, Plus, Search } from 'lucide-react';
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

interface JabatanRow {
    id: number;
    jenjang_id: number;
    jenjang_kode: string;
    jenjang_nama: string;
    nama: string;
    is_kepala_sekolah: boolean;
    aktif: boolean;
    pemegang_aktif: Array<{
        pegawai_id: number;
        nama: string;
        tanggal_efektif: string | null;
    }>;
}

interface JabatanIndexProps {
    items: JabatanRow[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
    };
    mdmError: string | null;
    abilities: {
        can_manage: boolean;
    };
}

export default function JabatanIndex({ items, jenjangList, filters, mdmError, abilities }: JabatanIndexProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [openDialog, setOpenDialog] = useState(false);
    const [editing, setEditing] = useState<JabatanRow | null>(null);

    const form = useForm({
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        nama: '',
        is_kepala_sekolah: false,
        aktif: true,
    });

    const applyFilter = (overrides: Partial<{ q: string; jenjang_id: string }> = {}) => {
        router.get(
            '/jabatan',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
            },
            { preserveState: true, replace: true }
        );
    };

    const openCreate = () => {
        setEditing(null);
        form.clearErrors();
        form.setData({
            jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
            nama: '',
            is_kepala_sekolah: false,
            aktif: true,
        });
        setOpenDialog(true);
    };

    const openEdit = (item: JabatanRow) => {
        setEditing(item);
        form.clearErrors();
        form.setData({
            jenjang_id: String(item.jenjang_id),
            nama: item.nama,
            is_kepala_sekolah: item.is_kepala_sekolah,
            aktif: item.aktif,
        });
        setOpenDialog(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/jabatan/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenDialog(false),
            });
        } else {
            form.post('/jabatan', {
                preserveScroll: true,
                onSuccess: () => setOpenDialog(false),
            });
        }
    };

    return (
        <AppLayout
            title="Jabatan Struktural Sekolah"
            description="Daftar jabatan struktural (Kepala Sekolah, Waka Kurikulum, Waka Kesiswaan, Koordinator, dll.) beserta pemegang aktifnya di HRIS."
        >
            <Head title="Jabatan Struktural" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-4">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Briefcase className="h-4 w-4" />
                            Daftar Jabatan Struktural ({items.length})
                        </CardTitle>
                        <CardDescription>
                            Pemegang jabatan aktif ditarik otomatis dari riwayat pengangkatan/promosi pada menu{' '}
                            <Link href="/mutasi-promosi" className="text-primary underline-offset-2 hover:underline">
                                Mutasi &amp; Promosi
                            </Link>
                            .
                        </CardDescription>
                    </div>
                    {abilities.can_manage && (
                        <Button size="sm" onClick={openCreate}>
                            <Plus className="h-4 w-4" />
                            Tambah Jabatan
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
                        <div className="relative md:col-span-7">
                            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                className="pl-9"
                                placeholder="Cari nama jabatan (mis. Kurikulum, Kesiswaan, Kepala Sekolah)..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        {jenjangList.length > 1 && (
                            <div className="md:col-span-3">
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
                                            {j.kode} — {j.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                        )}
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
                                    <TableHead>Jenjang</TableHead>
                                    <TableHead>Nama Jabatan</TableHead>
                                    <TableHead>Kategori</TableHead>
                                    <TableHead>Pemegang Jabatan Saat Ini</TableHead>
                                    <TableHead>Status</TableHead>
                                    {abilities.can_manage && <TableHead className="text-right">Aksi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={abilities.can_manage ? 6 : 5}
                                            className="py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada jabatan struktural pada tampilan ini.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang_kode}</Badge>
                                            </TableCell>
                                            <TableCell className="font-medium">{item.nama}</TableCell>
                                            <TableCell>
                                                <Badge variant={item.is_kepala_sekolah ? 'default' : 'secondary'}>
                                                    {item.is_kepala_sekolah ? 'Kepala Sekolah' : 'Struktural'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                {item.pemegang_aktif.length === 0 ? (
                                                    <span className="text-xs text-muted-foreground">
                                                        Belum ada pejabat aktif
                                                    </span>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {item.pemegang_aktif.map((holder) => (
                                                            <Link
                                                                key={holder.pegawai_id}
                                                                href={`/pegawai/${holder.pegawai_id}`}
                                                                className="inline-flex items-center gap-1 rounded-md border bg-muted/50 px-2 py-0.5 text-xs font-medium text-primary hover:underline"
                                                            >
                                                                {holder.nama}
                                                                {holder.tanggal_efektif && (
                                                                    <span className="text-[10px] text-muted-foreground">
                                                                        (sejak {holder.tanggal_efektif})
                                                                    </span>
                                                                )}
                                                            </Link>
                                                        ))}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={item.aktif ? 'default' : 'secondary'}>
                                                    {item.aktif ? 'Aktif' : 'Nonaktif'}
                                                </Badge>
                                            </TableCell>
                                            {abilities.can_manage && (
                                                <TableCell className="text-right">
                                                    <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                                                        <Pencil className="h-3.5 w-3.5" />
                                                        Ubah
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={openDialog} onOpenChange={setOpenDialog}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>
                                {editing ? 'Ubah Jabatan Struktural' : 'Tambah Jabatan Struktural'}
                            </DialogTitle>
                            <DialogDescription>
                                Jabatan struktural dikelola di database HRIS dan dapat langsung digunakan pada Mutasi &amp;
                                Promosi maupun Skema SAW.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Jenjang *</Label>
                                <NativeSelect
                                    value={form.data.jenjang_id}
                                    onChange={(e) => form.setData('jenjang_id', e.target.value)}
                                    required
                                >
                                    {jenjangList.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.kode} — {j.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                                {form.errors.jenjang_id && (
                                    <p className="text-xs text-destructive">{form.errors.jenjang_id}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label>Nama Jabatan *</Label>
                                <Input
                                    placeholder="Mis. Wakil Kepala Sekolah Bidang Kurikulum"
                                    value={form.data.nama}
                                    onChange={(e) => form.setData('nama', e.target.value)}
                                    required
                                />
                                {form.errors.nama && <p className="text-xs text-destructive">{form.errors.nama}</p>}
                            </div>
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-input"
                                    checked={form.data.is_kepala_sekolah}
                                    onChange={(e) => form.setData('is_kepala_sekolah', e.target.checked)}
                                />
                                <span>Termasuk jabatan Kepala Sekolah / Kepala Unit</span>
                            </label>
                            <label className="flex cursor-pointer items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4 rounded border-input"
                                    checked={form.data.aktif}
                                    onChange={(e) => form.setData('aktif', e.target.checked)}
                                />
                                <span>Jabatan aktif digunakan</span>
                            </label>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenDialog(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
