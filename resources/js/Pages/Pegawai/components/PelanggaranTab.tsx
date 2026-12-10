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
import { Textarea } from '@/components/ui/textarea';

export interface PelanggaranItem {
    id: number;
    jenis: string;
    tingkat: string;
    sanksi: string;
    tanggal: string;
    keterangan: string | null;
}

interface PelanggaranTabProps {
    pegawaiId: number;
    items: PelanggaranItem[];
    canUpdate: boolean;
    canArchive: boolean;
}

export default function PelanggaranTab({ pegawaiId, items, canUpdate, canArchive }: PelanggaranTabProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<PelanggaranItem | null>(null);
    const [archiving, setArchiving] = useState<PelanggaranItem | null>(null);

    const form = useForm({
        jenis: '',
        tingkat: 'ringan',
        sanksi: '',
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: '',
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            jenis: '',
            tingkat: 'ringan',
            sanksi: '',
            tanggal: new Date().toISOString().slice(0, 10),
            keterangan: '',
        });
        setOpenForm(true);
    };

    const openEdit = (item: PelanggaranItem) => {
        setEditing(item);
        form.setData({
            jenis: item.jenis,
            tingkat: item.tingkat,
            sanksi: item.sanksi,
            tanggal: item.tanggal,
            keterangan: item.keterangan ?? '',
        });
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pegawai/${pegawaiId}/pelanggaran/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/pelanggaran`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/pelanggaran/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <CardTitle className="text-base">Riwayat Pelanggaran &amp; Hukuman (FR-14)</CardTitle>
                    <CardDescription>
                        Menjadi sumber data kriteria cost &ldquo;Riwayat Pelanggaran&rdquo; pada rekomendasi SAW.
                    </CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Catat Pelanggaran
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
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
                                    <TableCell colSpan={5} className="py-8 text-center text-muted-foreground">
                                        Tidak ada catatan pelanggaran (bersih).
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="text-xs">{item.tanggal}</TableCell>
                                        <TableCell>
                                            <div className="font-medium">{item.jenis}</div>
                                            {item.keterangan && (
                                                <div className="text-xs text-muted-foreground">{item.keterangan}</div>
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
                                        <TableCell className="text-sm">{item.sanksi}</TableCell>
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
                            <DialogTitle>{editing ? 'Ubah Riwayat Pelanggaran' : 'Catat Pelanggaran'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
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
                                    placeholder="Mis. Teguran lisan, SP 1, SP 2"
                                    value={form.data.sanksi}
                                    onChange={(e) => form.setData('sanksi', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Keterangan</Label>
                                <Textarea
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                />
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
                        <DialogTitle>Arsipkan Riwayat Pelanggaran?</DialogTitle>
                        <DialogDescription>
                            Catatan pelanggaran ini akan diarsipkan (tidak dihapus permanen).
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
