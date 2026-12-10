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

export interface PelatihanItem {
    id: number;
    nama: string;
    penyelenggara: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    jam: number;
    status: string;
}

interface PelatihanTabProps {
    pegawaiId: number;
    items: PelatihanItem[];
    jumlahSelesai: number;
    totalJam: number;
    canUpdate: boolean;
    canArchive: boolean;
}

export default function PelatihanTab({
    pegawaiId,
    items,
    jumlahSelesai,
    totalJam,
    canUpdate,
    canArchive,
}: PelatihanTabProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<PelatihanItem | null>(null);
    const [archiving, setArchiving] = useState<PelatihanItem | null>(null);

    const form = useForm({
        nama: '',
        penyelenggara: '',
        tanggal_mulai: new Date().toISOString().slice(0, 10),
        tanggal_selesai: new Date().toISOString().slice(0, 10),
        jam: '16',
        status: 'selesai',
    });

    const openCreate = () => {
        setEditing(null);
        const today = new Date().toISOString().slice(0, 10);
        form.setData({
            nama: '',
            penyelenggara: '',
            tanggal_mulai: today,
            tanggal_selesai: today,
            jam: '16',
            status: 'selesai',
        });
        setOpenForm(true);
    };

    const openEdit = (item: PelatihanItem) => {
        setEditing(item);
        form.setData({
            nama: item.nama,
            penyelenggara: item.penyelenggara,
            tanggal_mulai: item.tanggal_mulai,
            tanggal_selesai: item.tanggal_selesai,
            jam: String(item.jam),
            status: item.status,
        });
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pegawai/${pegawaiId}/pelatihan/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/pelatihan`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/pelatihan/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">Riwayat Pelatihan (FR-15)</CardTitle>
                        <Badge variant="secondary">
                            {jumlahSelesai} Pelatihan Selesai · {totalJam} Jam
                        </Badge>
                    </div>
                    <CardDescription>
                        Jumlah pelatihan selesai dihitung otomatis untuk penilaian SAW. *(Target peningkatan disiapkan pada Siklus 4).*
                    </CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Tambah Pelatihan
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nama Pelatihan</TableHead>
                                <TableHead>Penyelenggara</TableHead>
                                <TableHead>Tanggal</TableHead>
                                <TableHead>Durasi</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                        Belum ada riwayat pelatihan.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="font-medium">{item.nama}</TableCell>
                                        <TableCell className="text-sm">{item.penyelenggara}</TableCell>
                                        <TableCell className="text-xs">
                                            {item.tanggal_mulai} s.d. {item.tanggal_selesai}
                                        </TableCell>
                                        <TableCell className="text-xs">{item.jam} jam</TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    item.status === 'selesai'
                                                        ? 'default'
                                                        : item.status === 'dibatalkan'
                                                          ? 'destructive'
                                                          : 'secondary'
                                                }
                                                className="capitalize"
                                            >
                                                {item.status.replaceAll('_', ' ')}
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
                            <DialogTitle>{editing ? 'Ubah Pelatihan' : 'Tambah Pelatihan'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Nama Pelatihan *</Label>
                                <Input
                                    value={form.data.nama}
                                    onChange={(e) => form.setData('nama', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Penyelenggara *</Label>
                                <Input
                                    value={form.data.penyelenggara}
                                    onChange={(e) => form.setData('penyelenggara', e.target.value)}
                                    required
                                />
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
                                    <Label>Tanggal Selesai *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal_selesai}
                                        onChange={(e) => form.setData('tanggal_selesai', e.target.value)}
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
                                        value={form.data.jam}
                                        onChange={(e) => form.setData('jam', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Status *</Label>
                                    <NativeSelect
                                        value={form.data.status}
                                        onChange={(e) => form.setData('status', e.target.value)}
                                    >
                                        <option value="selesai">Selesai</option>
                                        <option value="sedang_berjalan">Sedang Berjalan</option>
                                        <option value="dibatalkan">Dibatalkan</option>
                                    </NativeSelect>
                                </div>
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
                        <DialogTitle>Arsipkan Riwayat Pelatihan?</DialogTitle>
                        <DialogDescription>
                            Data pelatihan <strong>{archiving?.nama}</strong> akan diarsipkan (tidak dihapus permanen).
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
