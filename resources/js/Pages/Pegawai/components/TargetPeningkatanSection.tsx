import { type FormEvent, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { Archive, Pencil, Plus, Target } from 'lucide-react';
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

export interface TargetPeningkatanItem {
    id: number;
    target: string;
    target_selesai: string;
    progres: number;
    status: string;
    catatan: string | null;
}

interface TargetPeningkatanSectionProps {
    pegawaiId: number;
    items: TargetPeningkatanItem[];
    canUpdate: boolean;
    canArchive: boolean;
}

export default function TargetPeningkatanSection({
    pegawaiId,
    items,
    canUpdate,
    canArchive,
}: TargetPeningkatanSectionProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<TargetPeningkatanItem | null>(null);
    const [archiving, setArchiving] = useState<TargetPeningkatanItem | null>(null);

    const form = useForm({
        target: '',
        target_selesai: new Date().toISOString().slice(0, 10),
        progres: '0',
        status: 'berjalan',
        catatan: '',
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            target: '',
            target_selesai: new Date().toISOString().slice(0, 10),
            progres: '0',
            status: 'berjalan',
            catatan: '',
        });
        setOpenForm(true);
    };

    const openEdit = (item: TargetPeningkatanItem) => {
        setEditing(item);
        form.setData({
            target: item.target,
            target_selesai: item.target_selesai,
            progres: String(item.progres),
            status: item.status,
            catatan: item.catatan ?? '',
        });
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pegawai/${pegawaiId}/target-peningkatan/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/target-peningkatan`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/target-peningkatan/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <Target className="h-4 w-4" />
                        Target Peningkatan Kompetensi (FR-15)
                    </CardTitle>
                    <CardDescription>Rencana target peningkatan dan progres pencapaian pegawai.</CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" variant="outline" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Tambah Target
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Target Peningkatan</TableHead>
                                <TableHead>Target Selesai</TableHead>
                                <TableHead>Progres</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={5} className="py-6 text-center text-muted-foreground">
                                        Belum ada target peningkatan kompetensi.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell>
                                            <div className="font-medium">{item.target}</div>
                                            {item.catatan && (
                                                <div className="text-xs text-muted-foreground">{item.catatan}</div>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs">{item.target_selesai}</TableCell>
                                        <TableCell className="font-mono text-xs">{item.progres}%</TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    item.status === 'tercapai'
                                                        ? 'default'
                                                        : item.status === 'tertunda'
                                                          ? 'destructive'
                                                          : 'secondary'
                                                }
                                                className="capitalize"
                                            >
                                                {item.status}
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
                            <DialogTitle>{editing ? 'Ubah Target Peningkatan' : 'Tambah Target Peningkatan'}</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Uraian Target *</Label>
                                <Input
                                    value={form.data.target}
                                    onChange={(e) => form.setData('target', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="grid gap-3 sm:grid-cols-3">
                                <div className="space-y-1.5">
                                    <Label>Target Selesai *</Label>
                                    <Input
                                        type="date"
                                        value={form.data.target_selesai}
                                        onChange={(e) => form.setData('target_selesai', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Progres (0–100%)</Label>
                                    <Input
                                        type="number"
                                        min={0}
                                        max={100}
                                        value={form.data.progres}
                                        onChange={(e) => form.setData('progres', e.target.value)}
                                        required
                                    />
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Status *</Label>
                                    <NativeSelect
                                        value={form.data.status}
                                        onChange={(e) => form.setData('status', e.target.value)}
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
                                    value={form.data.catatan}
                                    onChange={(e) => form.setData('catatan', e.target.value)}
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
                        <DialogTitle>Arsipkan Target Peningkatan?</DialogTitle>
                        <DialogDescription>
                            Target <strong>{archiving?.target}</strong> akan diarsipkan (tidak dihapus permanen).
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
