import { type FormEvent, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Download, FileCheck2, RotateCcw, ShieldAlert, UserX } from 'lucide-react';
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
    nomor_sk: string | null;
    keterangan: string | null;
    nama_berkas_asli: string | null;
    has_berkas: boolean;
    pencatat: string;
}

interface PengakhiranTabProps {
    pegawaiId: number;
    pengakhiranKerja: PengakhiranKerjaItem | null;
    canTerminate: boolean;
}

export default function PengakhiranTab({ pegawaiId, pengakhiranKerja, canTerminate }: PengakhiranTabProps) {
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);

    const form = useForm<{
        jenis: string;
        tanggal: string;
        nomor_sk: string;
        keterangan: string;
        berkas: File | null;
    }>({
        jenis: 'pensiun',
        tanggal: new Date().toISOString().slice(0, 10),
        nomor_sk: '',
        keterangan: '',
        berkas: null,
    });

    const cancelForm = useForm({
        alasan: '',
    });

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        setConfirmOpen(true);
    };

    const confirmSubmit = () => {
        form.post(`/pegawai/${pegawaiId}/pengakhiran`, {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                setConfirmOpen(false);
                form.reset('nomor_sk', 'keterangan', 'berkas');
            },
            onError: () => setConfirmOpen(false),
        });
    };

    const handleCancelSubmit = (e: FormEvent) => {
        e.preventDefault();
        cancelForm.delete(`/pegawai/${pegawaiId}/pengakhiran`, {
            preserveScroll: true,
            onSuccess: () => {
                setCancelOpen(false);
                cancelForm.reset();
            },
        });
    };

    return (
        <Card>
            <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="text-base">Pengakhiran Hubungan Kerja</CardTitle>
                        <CardDescription>
                            Pencatatan pensiun, meninggal, mengundurkan diri, atau pemberhentian (khusus SDM Yayasan
                            &amp; Admin). Status pegawai otomatis dinonaktifkan di HRIS dan Master Data (MDM).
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
                                Pegawai ini telah mengakhiri hubungan kerja, dikeluarkan dari kandidat promosi SAW,
                                kontrak/jabatan aktifnya ditutup, dan status di Master Data (MDM) disetel menjadi
                                Nonaktif (riwayat mengajar sebelumnya tetap tersimpan sebagai historis).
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
                                <dt className="text-muted-foreground">Nomor SK / Surat</dt>
                                <dd className="font-mono text-xs font-medium">{pengakhiranKerja.nomor_sk ?? '—'}</dd>
                            </div>
                            <div>
                                <dt className="text-muted-foreground">Dicatat Oleh</dt>
                                <dd className="font-medium">{pengakhiranKerja.pencatat}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground">Keterangan</dt>
                                <dd className="font-medium">{pengakhiranKerja.keterangan ?? '—'}</dd>
                            </div>
                            <div className="sm:col-span-2">
                                <dt className="text-muted-foreground">Berkas SK / Surat Pengakhiran</dt>
                                <dd className="mt-1">
                                    {pengakhiranKerja.has_berkas ? (
                                        <Button size="sm" variant="outline" asChild>
                                            <a href={`/pegawai/${pegawaiId}/pengakhiran/berkas`}>
                                                <Download className="h-3.5 w-3.5" />
                                                Unduh {pengakhiranKerja.nama_berkas_asli ?? 'Berkas Pengakhiran'}
                                            </a>
                                        </Button>
                                    ) : (
                                        <span className="text-muted-foreground">Tidak ada lampiran berkas.</span>
                                    )}
                                </dd>
                            </div>
                        </dl>

                        {canTerminate && (
                            <div className="flex items-center justify-between gap-3 rounded-md border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950">
                                <div>
                                    <p className="font-semibold">Salah input atau pegawai diaktifkan kembali?</p>
                                    <p className="text-amber-900/80">
                                        Pembatalan akan mengembalikan status aktif di HRIS dan menyinkronkan{' '}
                                        <code>is_aktif = true</code> ke MDM (tercatat di Audit Log).
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    className="shrink-0 border-amber-300 bg-white hover:bg-amber-100"
                                    onClick={() => setCancelOpen(true)}
                                >
                                    <RotateCcw className="h-3.5 w-3.5" />
                                    Aktifkan Kembali
                                </Button>
                            </div>
                        )}
                    </>
                ) : canTerminate ? (
                    <form onSubmit={handleSubmit} className="max-w-xl space-y-4">
                        <Alert>
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription>
                                Pencatatan pengakhiran kerja otomatis menutup Kontrak/SK &amp; Jabatan Struktural aktif
                                serta mengubah status di Master Data (MDM) menjadi <strong>Nonaktif</strong> tanpa
                                menghapus data maupun riwayat mengajar sebelumnya.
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
                                {form.errors.jenis && <p className="text-xs text-destructive">{form.errors.jenis}</p>}
                            </div>
                            <div className="space-y-1.5">
                                <Label>Tanggal Efektif *</Label>
                                <Input
                                    type="date"
                                    value={form.data.tanggal}
                                    onChange={(e) => form.setData('tanggal', e.target.value)}
                                    required
                                />
                                {form.errors.tanggal && (
                                    <p className="text-xs text-destructive">{form.errors.tanggal}</p>
                                )}
                            </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label>Nomor SK / Surat (Opsional)</Label>
                                <Input
                                    placeholder="Mis. 045/YPH/SK-PHK/XII/2026"
                                    value={form.data.nomor_sk}
                                    onChange={(e) => form.setData('nomor_sk', e.target.value)}
                                />
                                {form.errors.nomor_sk && (
                                    <p className="text-xs text-destructive">{form.errors.nomor_sk}</p>
                                )}
                            </div>
                            <div className="space-y-1.5">
                                <Label>Berkas SK / Surat (Opsional, maks. 2 MB)</Label>
                                <Input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => form.setData('berkas', e.target.files?.[0] ?? null)}
                                />
                                {form.data.berkas && (
                                    <p className="flex items-center gap-1 text-xs text-emerald-700">
                                        <FileCheck2 className="h-3.5 w-3.5" />
                                        {form.data.berkas.name}
                                    </p>
                                )}
                                {form.errors.berkas && <p className="text-xs text-destructive">{form.errors.berkas}</p>}
                            </div>
                        </div>

                        <div className="space-y-1.5">
                            <Label>Keterangan</Label>
                            <Textarea
                                placeholder="Catatan pengakhiran kerja atau keterangan serah terima..."
                                value={form.data.keterangan}
                                onChange={(e) => form.setData('keterangan', e.target.value)}
                            />
                            {form.errors.keterangan && (
                                <p className="text-xs text-destructive">{form.errors.keterangan}</p>
                            )}
                        </div>

                        <Button type="submit" variant="destructive" disabled={form.processing}>
                            <UserX className="h-4 w-4" />
                            Catat Pengakhiran Kerja
                        </Button>
                    </form>
                ) : (
                    <div className="flex items-start gap-2.5 rounded-md border bg-muted/30 p-3.5 text-sm text-muted-foreground">
                        <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                        <div>
                            <p className="font-medium text-foreground">Belum ada catatan pengakhiran hubungan kerja.</p>
                            <p className="text-xs">
                                Pencatatan dan pembatalan pengakhiran kerja hanya dapat dilakukan oleh{' '}
                                <strong>SDM Yayasan</strong> atau <strong>Admin</strong>.
                            </p>
                        </div>
                    </div>
                )}
            </CardContent>

            {/* Dialog Konfirmasi Pengakhiran */}
            <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Konfirmasi Pengakhiran Hubungan Kerja</DialogTitle>
                        <DialogDescription>
                            Tindakan berikut akan dijalankan otomatis mulai <strong>{form.data.tanggal}</strong> (
                            {form.data.jenis.replaceAll('_', ' ')}):
                        </DialogDescription>
                    </DialogHeader>
                    <ul className="list-disc space-y-1.5 pl-5 text-sm text-muted-foreground">
                        <li>Pegawai berstatus nonaktif di HRIS dan keluar dari kandidat promosi SAW.</li>
                        <li>Seluruh Kontrak/SK aktif dan Jabatan Struktural aktif pegawai otomatis ditutup.</li>
                        <li>
                            Status pegawai di Master Data (MDM) diubah menjadi <strong>Nonaktif</strong> (data identitas
                            &amp; riwayat plotting guru-mapel tetap terjaga sebagai histori).
                        </li>
                    </ul>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmOpen(false)}>
                            Batal
                        </Button>
                        <Button variant="destructive" onClick={confirmSubmit} disabled={form.processing}>
                            {form.processing ? 'Memproses...' : 'Ya, Catat Pengakhiran'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Dialog Pembatalan / Pengaktifan Kembali */}
            <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
                <DialogContent>
                    <form onSubmit={handleCancelSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Batalkan Pengakhiran &amp; Aktifkan Kembali</DialogTitle>
                            <DialogDescription>
                                Catatan pengakhiran kerja akan dihapus, pegawai kembali berstatus aktif di HRIS, dan{' '}
                                <code>is_aktif = true</code> akan disinkronkan ke Master Data (MDM). Seluruh tindakan
                                dicatat pada Audit Log.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-1.5">
                            <Label htmlFor="alasan_batal_tab">Alasan Pembatalan / Aktivasi Ulang *</Label>
                            <Textarea
                                id="alasan_batal_tab"
                                rows={3}
                                placeholder="Mis. Kesalahan pemilihan pegawai / SK pemberhentian dibatalkan oleh Yayasan..."
                                value={cancelForm.data.alasan}
                                onChange={(e) => cancelForm.setData('alasan', e.target.value)}
                                required
                            />
                            {cancelForm.errors.alasan && (
                                <p className="text-xs text-destructive">{cancelForm.errors.alasan}</p>
                            )}
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setCancelOpen(false)}>
                                Tutup
                            </Button>
                            <Button type="submit" disabled={cancelForm.processing}>
                                <RotateCcw className="h-4 w-4" />
                                {cancelForm.processing ? 'Mengaktifkan...' : 'Ya, Aktifkan Kembali'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </Card>
    );
}
