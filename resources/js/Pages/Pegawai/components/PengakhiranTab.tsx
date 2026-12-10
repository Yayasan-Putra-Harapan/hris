import { type FormEvent, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, UserX } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
import { Textarea } from '@/components/ui/textarea';

export interface PengakhiranKerjaItem {
    id: number;
    jenis: string;
    tanggal: string;
    keterangan: string | null;
    pencatat: string;
}

interface PengakhiranTabProps {
    pegawaiId: number;
    pengakhiranKerja: PengakhiranKerjaItem | null;
    canUpdate: boolean;
}

export default function PengakhiranTab({ pegawaiId, pengakhiranKerja, canUpdate }: PengakhiranTabProps) {
    const [confirmOpen, setConfirmOpen] = useState(false);

    const form = useForm({
        jenis: 'pensiun',
        tanggal: new Date().toISOString().slice(0, 10),
        keterangan: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setConfirmOpen(true);
    };

    const confirmSubmit = () => {
        form.post(`/pegawai/${pegawaiId}/pengakhiran`, {
            preserveScroll: true,
            onFinish: () => setConfirmOpen(false),
        });
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="text-base">Pengakhiran Hubungan Kerja (FR-17)</CardTitle>
                        <CardDescription>
                            Pencatatan pensiun, meninggal, mengundurkan diri, atau lainnya. Pegawai otomatis menjadi
                            nonaktif dan tidak muncul sebagai kandidat promosi SAW.
                        </CardDescription>
                    </div>
                    <Badge variant={pengakhiranKerja ? 'destructive' : 'default'}>
                        {pengakhiranKerja ? 'Nonaktif' : 'Aktif'}
                    </Badge>
                </div>
            </CardHeader>
            <CardContent className="space-y-4">
                {pengakhiranKerja ? (
                    <>
                        <Alert variant="destructive">
                            <UserX className="h-4 w-4" />
                            <AlertTitle>Pegawai Berstatus Nonaktif</AlertTitle>
                            <AlertDescription>
                                Pegawai ini telah tercatat mengakhiri hubungan kerja dan otomatis dikeluarkan dari
                                daftar kandidat rekomendasi promosi jabatan.
                            </AlertDescription>
                        </Alert>

                        <dl className="grid gap-3 rounded-md border p-4 text-sm sm:grid-cols-2">
                            <div>
                                <dt className="text-muted-foreground">Jenis Pengakhiran</dt>
                                <dd className="font-medium capitalize">
                                    {pengakhiranKerja.jenis.replaceAll('_', ' ')}
                                </dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Tanggal Efektif</dt>
                                <dd className="font-medium">{pengakhiranKerja.tanggal}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Dicatat Oleh</dt>
                                <dd className="font-medium">{pengakhiranKerja.pencatat}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Keterangan</dt>
                                <dd className="font-medium">{pengakhiranKerja.keterangan ?? '—'}</dd>
                            </div>
                        </dl>
                    </>
                ) : canUpdate ? (
                    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
                        <Alert>
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription>
                                Satu pegawai paling banyak memiliki satu catatan pengakhiran hubungan kerja (PRD 8.3).
                            </AlertDescription>
                        </Alert>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Jenis Pengakhiran *</Label>
                                <NativeSelect
                                    value={form.data.jenis}
                                    onChange={(e) => form.setData('jenis', e.target.value)}
                                >
                                    <option value="pensiun">Pensiun</option>
                                    <option value="meninggal">Meninggal Dunia</option>
                                    <option value="mengundurkan_diri">Mengundurkan Diri</option>
                                    <option value="diberhentikan">Diberhentikan</option>
                                    <option value="lainnya">Lainnya</option>
                                </NativeSelect>
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Pengakhiran *</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal}
                                    onChange={(e) => form.setData('tanggal', e.target.value)}
                                    required
                                />
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Keterangan</Label>
                            <Textarea
                                placeholder="Catatan nomor SK pengakhiran atau keterangan lainnya..."
                                value={form.data.keterangan}
                                onChange={(e) => form.setData('keterangan', e.target.value)}
                            />
                        </div>

                        <Button type="submit" variant="destructive" disabled={form.processing}>
                            <UserX className="h-4 w-4" />
                            Catat Pengakhiran Kerja
                        </Button>
                    </form>
                ) : (
                    <p className="text-sm text-muted-foreground">Belum ada catatan pengakhiran hubungan kerja.</p>
                )}
            </CardContent>

            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Pengakhiran Hubungan Kerja</DialogTitle>
                        <DialogDescription>
                            Pegawai akan berstatus <strong>nonaktif</strong> mulai{' '}
                            <strong>{form.data.tanggal}</strong> ({form.data.jenis.replaceAll('_', ' ')}) dan tidak akan
                            muncul lagi sebagai kandidat promosi SAW. Lanjutkan?
                        </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmOpen(false)}>
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={confirmSubmit} disabled={form.processing}>
                            Ya, Catat Pengakhiran
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
