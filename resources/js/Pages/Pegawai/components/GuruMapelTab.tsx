import { type FormEvent } from 'react';
import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, BookOpen, Plus, Trash2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface GuruMapelOptionKelas {
    id: number;
    kode_kelas: string;
    nama_kelas: string;
    tingkat: number;
    tahun_ajaran_nama: string | null;
    tahun_ajaran_aktif: boolean;
}

export interface GuruMapelOptionMapel {
    id: number;
    kode_mapel: string;
    nama_mapel: string;
    kelompok: string;
    beban_jam: number;
}

export interface GuruMapelRow {
    id: number;
    kelas_id: number;
    kelas: {
        nama_kelas: string;
        kode_kelas: string;
        unit: { jenjang: string } | null;
    } | null;
    mata_pelajaran_id: number;
    mata_pelajaran: {
        nama_mapel: string;
        kode_mapel: string;
        beban_jam: number;
    } | null;
    tahun_ajaran_nama: string | null;
    is_aktif: boolean;
    keterangan: string | null;
}

interface GuruMapelTabProps {
    guruMasterId: number;
    guruNama: string;
    items: GuruMapelRow[];
    kelasOptions: GuruMapelOptionKelas[];
    mataPelajaranOptions: GuruMapelOptionMapel[];
    guruMapelError: string | null;
    canUpdate: boolean;
}

export default function GuruMapelTab({
    guruMasterId,
    guruNama,
    items,
    kelasOptions,
    mataPelajaranOptions,
    guruMapelError,
    canUpdate,
}: GuruMapelTabProps) {
    const form = useForm({
        guru_id: String(guruMasterId),
        kelas_id: '',
        mata_pelajaran_id: '',
        keterangan: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/guru-mapel', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData({
                    guru_id: String(guruMasterId),
                    kelas_id: '',
                    mata_pelajaran_id: '',
                    keterangan: '',
                });
            },
        });
    };

    const handleDelete = (id: number) => {
        if (!window.confirm('Hapus plotting mata pelajaran ini dari Master Data?')) {
            return;
        }
        router.delete(`/guru-mapel/${id}`, { preserveScroll: true });
    };

    return (
        <div className="space-y-4">
            {guruMapelError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{guruMapelError}</AlertDescription>
                </Alert>
            )}

            {canUpdate && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Plus className="h-4 w-4" />
                            Plot Mata Pelajaran untuk {guruNama}
                        </CardTitle>
                        <CardDescription>
                            Plotting disimpan langsung ke layanan MDM (<code className="rounded bg-muted px-1">/v1/guru-mapel</code>). Satu guru dapat di-plot ke lebih dari satu mata pelajaran atau kelas.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-12">
                            <div className="space-y-1.5 md:col-span-4">
                                <Label htmlFor="gm_mapel">Mata Pelajaran *</Label>
                                <NativeSelect
                                    id="gm_mapel"
                                    value={form.data.mata_pelajaran_id}
                                    onChange={(e) => form.setData('mata_pelajaran_id', e.target.value)}
                                    required
                                >
                                    <option value="">-- Pilih Mata Pelajaran --</option>
                                    {mataPelajaranOptions.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.nama_mapel} ({m.kode_mapel} · {m.beban_jam} jp)
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>

                            <div className="space-y-1.5 md:col-span-4">
                                <Label htmlFor="gm_kelas">Kelas *</Label>
                                <NativeSelect
                                    id="gm_kelas"
                                    value={form.data.kelas_id}
                                    onChange={(e) => form.setData('kelas_id', e.target.value)}
                                    required
                                >
                                    <option value="">-- Pilih Kelas --</option>
                                    {kelasOptions.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            {k.nama_kelas}
                                            {k.tahun_ajaran_aktif ? ' ★ Aktif' : ''}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>

                            <div className="space-y-1.5 md:col-span-3">
                                <Label htmlFor="gm_ket">Keterangan</Label>
                                <Input
                                    id="gm_ket"
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                    placeholder="Opsional..."
                                />
                            </div>

                            <div className="flex items-end md:col-span-1">
                                <Button type="submit" className="w-full" disabled={form.processing}>
                                    {form.processing ? '...' : 'Plot'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-base">
                        <BookOpen className="h-4 w-4" />
                        Mata Pelajaran Diampu ({items.length})
                    </CardTitle>
                    <CardDescription>Daftar penugasan mengajar guru yang tercatat pada MDM.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Mata Pelajaran</TableHead>
                                    <TableHead>Kelas</TableHead>
                                    <TableHead>Tahun Ajaran</TableHead>
                                    <TableHead>Keterangan</TableHead>
                                    {canUpdate && <TableHead className="text-right">Aksi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={canUpdate ? 5 : 4}
                                            className="py-8 text-center text-muted-foreground"
                                        >
                                            Guru ini belum di-plot ke mata pelajaran mana pun di MDM.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    items.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {item.mata_pelajaran?.nama_mapel ??
                                                        `Mapel #${item.mata_pelajaran_id}`}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>{item.kelas?.nama_kelas ?? `Kelas #${item.kelas_id}`}</TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.tahun_ajaran_nama ?? '—'}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.keterangan ?? '—'}
                                            </TableCell>
                                            {canUpdate && (
                                                <TableCell className="text-right">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="ghost"
                                                        className="text-destructive hover:text-destructive"
                                                        onClick={() => handleDelete(item.id)}
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                        Hapus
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
        </div>
    );
}
