import { type FormEvent, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Archive, Pencil, Plus } from 'lucide-react';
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

export interface SertifikasiItem {
    id: number;
    jenis: string;
    nomor: string;
    tanggal_terbit: string;
    masa_berlaku: string | null;
    status: string;
    status_efektif: string;
}

interface SertifikasiTabProps {
    pegawaiId: number;
    items: SertifikasiItem[];
    canUpdate: boolean;
    canArchive: boolean;
}

export default function SertifikasiTab({ pegawaiId, items, canUpdate, canArchive }: SertifikasiTabProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<SertifikasiItem | null>(null);
    const [archiving, setArchiving] = useState<SertifikasiItem | null>(null);

    const form = useForm({
        jenis: 'Sertifikat Pendidik (Serdik)',
        nomor: '',
        tanggal_terbit: new Date().toISOString().slice(0, 10),
        masa_berlaku: '',
        status: 'berlaku',
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            jenis: 'Sertifikat Pendidik (Serdik)',
            nomor: '',
            tanggal_terbit: new Date().toISOString().slice(0, 10),
            masa_berlaku: '',
            status: 'berlaku',
        });
        setOpenForm(true);
    };

    const openEdit = (item: SertifikasiItem) => {
        setEditing(item);
        form.setData({
            jenis: item.jenis,
            nomor: item.nomor,
            tanggal_terbit: item.tanggal_terbit,
            masa_berlaku: item.masa_berlaku ?? '',
            status: item.status,
        });
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pegawai/${pegawaiId}/sertifikasi/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/sertifikasi`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/sertifikasi/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <CardTitle className="text-base">Sertifikasi Guru &amp; Pegawai (FR-16)</CardTitle>
                    <CardDescription>
                        Status berlaku dan kedaluwarsa dihitung otomatis dari tanggal masa berlaku.
                    </CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Tambah Sertifikasi
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Jenis Sertifikasi</TableHead>
                                <TableHead>Nomor</TableHead>
                                <TableHead>Tanggal Terbit</TableHead>
                                <TableHead>Masa Berlaku</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                        Belum ada data sertifikasi.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="font-medium">{item.jenis}</TableCell>
                                        <TableCell className="font-mono text-xs">{item.nomor}</TableCell>
                                        <TableCell className="text-xs">{item.tanggal_terbit}</TableCell>
                                        <TableCell className="text-xs">{item.masa_berlaku ?? 'Seumur hidup'}</TableCell>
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
                                            <div className="flex justify-end gap-1.5">
                                                {canUpdate && (
                                                    <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                                                        <Pencil className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                                {canArchive && (
                                                    <Button
                                                        size="sm"
                                                        variant="destructive"
                                                        onClick={() => setArchiving(item)}
                                                    >
                                                        <Archive className="h-3.5 w-3.5" />
                                                    </Button>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </div>
            </CardContent>

            <Dialog open={openForm} onOpenChange={setOpenForm}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Ubah Sertifikasi' : 'Tambah Sertifikasi'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Jenis Sertifikasi *</Label>
                                <Input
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
                                    <Label>Masa Berlaku (Kosongkan jika seumur hidup)</Label>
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
                            <Button type="button" variant="outline" onClick={() => setOpenForm(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={archiving !== null} onOpenChange={(open) => !open && setArchiving(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Arsipkan Sertifikasi?</DialogTitle>
                        <DialogDescription>
                            Data sertifikasi <strong>{archiving?.nomor}</strong> akan diarsipkan tanpa dihapus permanen.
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
        </Card>
    );
}
