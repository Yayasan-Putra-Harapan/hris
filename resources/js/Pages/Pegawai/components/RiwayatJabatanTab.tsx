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
import type { KontrakSkItem } from './KontrakSkTab';

export interface RiwayatJabatanItem {
    id: number;
    jabatan_lama_id: number | null;
    jabatan_lama_nama: string | null;
    jabatan_baru_id: number | null;
    jabatan_baru_nama: string | null;
    unit_lama: string | null;
    unit_baru: string | null;
    jenis_perubahan: string;
    tanggal_efektif: string;
    tanggal_selesai: string | null;
    sk_id: number | null;
    nomor_sk: string | null;
    keterangan: string | null;
}

export interface JabatanOption {
    id: number;
    nama: string;
    jenjang_kode: string;
    label: string;
}

interface RiwayatJabatanTabProps {
    pegawaiId: number;
    items: RiwayatJabatanItem[];
    jabatanOptions: JabatanOption[];
    kontrakSkList: KontrakSkItem[];
    masaMenjabatLabel: string;
    canUpdate: boolean;
    canArchive: boolean;
}

export default function RiwayatJabatanTab({
    pegawaiId,
    items,
    jabatanOptions,
    kontrakSkList,
    masaMenjabatLabel,
    canUpdate,
    canArchive,
}: RiwayatJabatanTabProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<RiwayatJabatanItem | null>(null);
    const [archiving, setArchiving] = useState<RiwayatJabatanItem | null>(null);

    const form = useForm({
        jabatan_lama_id: '',
        jabatan_baru_id: '',
        unit_lama: '',
        unit_baru: '',
        jenis_perubahan: 'promosi',
        tanggal_efektif: new Date().toISOString().slice(0, 10),
        tanggal_selesai: '',
        sk_id: '',
        keterangan: '',
        akhiri_jabatan_lama: true,
    });

    const openCreate = () => {
        setEditing(null);
        const latestActive = items.find((it) => it.jabatan_baru_id !== null && !it.tanggal_selesai);
        form.setData({
            jabatan_lama_id: latestActive?.jabatan_baru_id ? String(latestActive.jabatan_baru_id) : '',
            jabatan_baru_id: '',
            unit_lama: '',
            unit_baru: '',
            jenis_perubahan: 'promosi',
            tanggal_efektif: new Date().toISOString().slice(0, 10),
            tanggal_selesai: '',
            sk_id: '',
            keterangan: '',
            akhiri_jabatan_lama: true,
        });
        setOpenForm(true);
    };

    const openEdit = (item: RiwayatJabatanItem) => {
        setEditing(item);
        form.setData({
            jabatan_lama_id: item.jabatan_lama_id ? String(item.jabatan_lama_id) : '',
            jabatan_baru_id: item.jabatan_baru_id ? String(item.jabatan_baru_id) : '',
            unit_lama: item.unit_lama ?? '',
            unit_baru: item.unit_baru ?? '',
            jenis_perubahan: item.jenis_perubahan,
            tanggal_efektif: item.tanggal_efektif,
            tanggal_selesai: item.tanggal_selesai ?? '',
            sk_id: item.sk_id ? String(item.sk_id) : '',
            keterangan: item.keterangan ?? '',
            akhiri_jabatan_lama: false,
        });
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pegawai/${pegawaiId}/riwayat-jabatan/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/riwayat-jabatan`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/riwayat-jabatan/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="text-base">Riwayat Mutasi &amp; Promosi Jabatan (FR-13)</CardTitle>
                        <Badge variant="secondary">Akumulasi Masa Menjabat: {masaMenjabatLabel}</Badge>
                    </div>
                    <CardDescription>
                        Masa menjabat struktural dihitung otomatis dari riwayat jabatan aktif.
                    </CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Tambah Riwayat Jabatan
                    </Button>
                )}
            </CardHeader>
            <CardContent>
                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Tanggal Efektif</TableHead>
                                <TableHead>Jenis</TableHead>
                                <TableHead>Jabatan / Unit Lama</TableHead>
                                <TableHead>Jabatan / Unit Baru</TableHead>
                                <TableHead>Nomor SK</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                        Belum ada riwayat mutasi atau promosi jabatan.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="text-xs">
                                            <div>{item.tanggal_efektif}</div>
                                            {item.tanggal_selesai && (
                                                <div className="text-muted-foreground">s.d. {item.tanggal_selesai}</div>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge variant="outline" className="capitalize">
                                                {item.jenis_perubahan}
                                            </Badge>
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            <div className="font-medium">{item.jabatan_lama_nama ?? '—'}</div>
                                            {item.unit_lama && (
                                                <div className="text-muted-foreground">{item.unit_lama}</div>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            <div className="font-medium">{item.jabatan_baru_nama ?? '—'}</div>
                                            {item.unit_baru && (
                                                <div className="text-muted-foreground">{item.unit_baru}</div>
                                            )}
                                        </TableCell>
                                        <TableCell className="font-mono text-xs">{item.nomor_sk ?? '—'}</TableCell>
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
                <DialogContent className="max-w-xl">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>
                                {editing ? 'Ubah Riwayat Mutasi / Promosi' : 'Tambah Riwayat Mutasi / Promosi'}
                            </DialogTitle>
                        </DialogHeader>
                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Jenis Perubahan *</Label>
                                <NativeSelect
                                    value={form.data.jenis_perubahan}
                                    onChange={(e) => form.setData('jenis_perubahan', e.target.value)}
                                >
                                    <option value="promosi">Promosi</option>
                                    <option value="mutasi">Mutasi</option>
                                    <option value="rotasi">Rotasi</option>
                                    <option value="pengangkatan">Pengangkatan</option>
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tautan SK (Opsional)</Label>
                                <NativeSelect
                                    value={form.data.sk_id}
                                    onChange={(e) => form.setData('sk_id', e.target.value)}
                                >
                                    <option value="">-- Tanpa tautan SK --</option>
                                    {kontrakSkList.map((sk) => (
                                        <option key={sk.id} value={sk.id}>
                                            {sk.nomor_sk} ({sk.jenis})
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jabatan Lama</Label>
                                <NativeSelect
                                    value={form.data.jabatan_lama_id}
                                    onChange={(e) => form.setData('jabatan_lama_id', e.target.value)}
                                >
                                    <option value="">-- Tidak ada / Guru --</option>
                                    {jabatanOptions.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Jabatan Baru</Label>
                                <NativeSelect
                                    value={form.data.jabatan_baru_id}
                                    onChange={(e) => form.setData('jabatan_baru_id', e.target.value)}
                                >
                                    <option value="">-- Tidak ada / Guru --</option>
                                    {jabatanOptions.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.label}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Unit Lama (Opsional)</Label>
                                <Input
                                    value={form.data.unit_lama}
                                    onChange={(e) => form.setData('unit_lama', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Unit Baru (Opsional)</Label>
                                <Input
                                    value={form.data.unit_baru}
                                    onChange={(e) => form.setData('unit_baru', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Efektif *</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal_efektif}
                                    onChange={(e) => form.setData('tanggal_efektif', e.target.value)}
                                    required
                                />
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Selesai (Opsional)</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal_selesai}
                                    onChange={(e) => form.setData('tanggal_selesai', e.target.value)}
                                />
                            </div>
                            <div className="space-y-1.5 sm:col-span-2">
                                <Label>Keterangan</Label>
                                <Textarea
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                />
                            </div>
                            {!editing && (
                                <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-muted/40 p-2.5 text-xs sm:col-span-2">
                                    <input
                                        type="checkbox"
                                        className="mt-0.5 h-4 w-4 rounded border-input"
                                        checked={form.data.akhiri_jabatan_lama}
                                        onChange={(e) => form.setData('akhiri_jabatan_lama', e.target.checked)}
                                    />
                                    <span>
                                        Akhiri masa jabatan struktural aktif sebelumnya secara otomatis (hapus centang
                                        bila merangkap jabatan).
                                    </span>
                                </label>
                            )}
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
                        <DialogTitle>Arsipkan Riwayat Jabatan?</DialogTitle>
                        <DialogDescription>
                            Riwayat jabatan ini akan diarsipkan tanpa dihapus permanen.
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
