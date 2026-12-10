import { type FormEvent, useState } from 'react';
import { router, useForm } from '@inertiajs/react';
import { AlertTriangle, Archive, Clock, Download, Pencil, Plus } from 'lucide-react';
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export interface KontrakSkItem {
    id: number;
    nomor_sk: string;
    jenis: string;
    tanggal_mulai: string;
    tanggal_berakhir: string | null;
    status: string;
    expiry_state?: 'kadaluarsa' | 'akan_berakhir' | null;
    days_remaining?: number | null;
    nama_berkas_asli: string | null;
    has_berkas: boolean;
}

interface KontrakSkTabProps {
    pegawaiId: number;
    currentStatus: string;
    items: KontrakSkItem[];
    canUpdate: boolean;
    canArchive: boolean;
}

interface SkPreset {
    value: string;
    label: string;
    suggestedStatus: '' | 'tetap' | 'kontrak' | 'honorer';
    closePreviousByDefault: boolean;
    clearEndDate: boolean;
}

const SK_PRESETS: SkPreset[] = [
    {
        value: 'Kontrak Kerja (PKWT)',
        label: 'Kontrak Kerja (PKWT)',
        suggestedStatus: 'kontrak',
        closePreviousByDefault: true,
        clearEndDate: false,
    },
    {
        value: 'Perpanjangan Kontrak Kerja',
        label: 'Perpanjangan Kontrak Kerja',
        suggestedStatus: 'kontrak',
        closePreviousByDefault: true,
        clearEndDate: false,
    },
    {
        value: 'SK Honorer / Tidak Tetap',
        label: 'SK Honorer / Tidak Tetap (GTT/PTT)',
        suggestedStatus: 'honorer',
        closePreviousByDefault: true,
        clearEndDate: false,
    },
    {
        value: 'SK Pengangkatan Pegawai Tetap',
        label: 'SK Pengangkatan Pegawai Tetap (GTY/PTY)',
        suggestedStatus: 'tetap',
        closePreviousByDefault: true,
        clearEndDate: true,
    },
    {
        value: 'SK Jabatan Struktural',
        label: 'SK Jabatan Struktural',
        suggestedStatus: '',
        closePreviousByDefault: false,
        clearEndDate: false,
    },
];

const PRESET_VALUES = SK_PRESETS.map((p) => p.value);

export default function KontrakSkTab({ pegawaiId, currentStatus, items, canUpdate, canArchive }: KontrakSkTabProps) {
    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<KontrakSkItem | null>(null);
    const [archiving, setArchiving] = useState<KontrakSkItem | null>(null);
    const [jenisPreset, setJenisPreset] = useState<string>('Kontrak Kerja (PKWT)');

    const form = useForm<{
        nomor_sk: string;
        jenis: string;
        tanggal_mulai: string;
        tanggal_berakhir: string;
        status: string;
        ubah_status_kepegawaian: string;
        akhiri_kontrak_lama: boolean;
        berkas: File | null;
        _method?: string;
    }>({
        nomor_sk: '',
        jenis: 'Kontrak Kerja (PKWT)',
        tanggal_mulai: new Date().toISOString().slice(0, 10),
        tanggal_berakhir: '',
        status: 'aktif',
        ubah_status_kepegawaian: 'kontrak',
        akhiri_kontrak_lama: true,
        berkas: null,
    });

    const expiringAlerts = items.filter(
        (item) => item.expiry_state === 'kadaluarsa' || item.expiry_state === 'akan_berakhir'
    );

    const openCreate = () => {
        setEditing(null);
        setJenisPreset('Kontrak Kerja (PKWT)');
        form.reset();
        form.clearErrors();
        form.setData({
            nomor_sk: '',
            jenis: 'Kontrak Kerja (PKWT)',
            tanggal_mulai: new Date().toISOString().slice(0, 10),
            tanggal_berakhir: '',
            status: 'aktif',
            ubah_status_kepegawaian: 'kontrak',
            akhiri_kontrak_lama: true,
            berkas: null,
        });
        setOpenForm(true);
    };

    const openEdit = (item: KontrakSkItem) => {
        setEditing(item);
        const isKnownPreset = PRESET_VALUES.includes(item.jenis);
        setJenisPreset(isKnownPreset ? item.jenis : '__custom__');
        form.clearErrors();
        form.setData({
            nomor_sk: item.nomor_sk,
            jenis: item.jenis,
            tanggal_mulai: item.tanggal_mulai,
            tanggal_berakhir: item.tanggal_berakhir ?? '',
            status: item.status,
            ubah_status_kepegawaian: '',
            akhiri_kontrak_lama: false,
            berkas: null,
            _method: 'put',
        });
        setOpenForm(true);
    };

    const handleChangePreset = (selected: string) => {
        setJenisPreset(selected);
        if (selected === '__custom__') {
            form.setData({
                ...form.data,
                jenis: PRESET_VALUES.includes(form.data.jenis) ? '' : form.data.jenis,
                ubah_status_kepegawaian: '',
                akhiri_kontrak_lama: false,
            });
            return;
        }

        const preset = SK_PRESETS.find((p) => p.value === selected);
        form.setData({
            ...form.data,
            jenis: selected,
            tanggal_berakhir: preset?.clearEndDate ? '' : form.data.tanggal_berakhir,
            ubah_status_kepegawaian: form.data.status === 'aktif' ? (preset?.suggestedStatus ?? '') : '',
            akhiri_kontrak_lama: preset?.closePreviousByDefault ?? false,
        });
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.post(`/pegawai/${pegawaiId}/kontrak-sk/${editing.id}`, {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post(`/pegawai/${pegawaiId}/kontrak-sk`, {
                forceFormData: true,
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleArchive = () => {
        if (!archiving) return;
        router.post(`/pegawai/${pegawaiId}/kontrak-sk/${archiving.id}/arsip`, {}, {
            preserveScroll: true,
            onFinish: () => setArchiving(null),
        });
    };

    return (
        <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                <div>
                    <CardTitle className="text-base">Kontrak &amp; Surat Keputusan (FR-12)</CardTitle>
                    <CardDescription>
                        Status kepegawaian saat ini:{' '}
                        <strong className="capitalize text-foreground">{currentStatus}</strong>. Perubahan status
                        (Honorer / Kontrak / Tetap) dicatat melalui penerbitan SK di bawah ini.
                    </CardDescription>
                </div>
                {canUpdate && (
                    <Button size="sm" onClick={openCreate}>
                        <Plus className="h-4 w-4" />
                        Tambah Kontrak / SK
                    </Button>
                )}
            </CardHeader>
            <CardContent className="space-y-4">
                {expiringAlerts.length > 0 && (
                    <Alert className="border-amber-300 bg-amber-50/70 text-amber-950">
                        <AlertTriangle className="h-4 w-4 text-amber-600" />
                        <AlertTitle>Pengingat Masa Berlaku Kontrak / SK</AlertTitle>
                        <AlertDescription className="text-xs">
                            {expiringAlerts.map((item) => (
                                <div key={item.id}>
                                    <strong>{item.jenis}</strong> ({item.nomor_sk}) berakhir pada{' '}
                                    <strong>{item.tanggal_berakhir}</strong>{' '}
                                    {item.expiry_state === 'kadaluarsa'
                                        ? `(sudah terlewat ${Math.abs(item.days_remaining ?? 0)} hari)`
                                        : item.days_remaining === 0
                                          ? '(berakhir hari ini)'
                                          : `(tersisa ${item.days_remaining} hari)`}
                                    . Tambahkan SK perpanjangan kontrak atau SK Pengangkatan Tetap bila dilanjutkan.
                                </div>
                            ))}
                        </AlertDescription>
                    </Alert>
                )}

                <div className="rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>Nomor SK</TableHead>
                                <TableHead>Jenis</TableHead>
                                <TableHead>Periode</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Berkas</TableHead>
                                <TableHead className="text-right">Aksi</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {items.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={6} className="py-8 text-center text-muted-foreground">
                                        Belum ada riwayat kontrak atau SK.
                                    </TableCell>
                                </TableRow>
                            ) : (
                                items.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell className="font-mono text-xs font-medium">{item.nomor_sk}</TableCell>
                                        <TableCell>{item.jenis}</TableCell>
                                        <TableCell className="text-xs">
                                            <div>
                                                {item.tanggal_mulai} s.d. {item.tanggal_berakhir ?? 'Tidak terbatas'}
                                            </div>
                                            {item.expiry_state === 'kadaluarsa' && (
                                                <Badge variant="destructive" className="mt-1 gap-1 text-[10px]">
                                                    <Clock className="h-3 w-3" />
                                                    Lewat {Math.abs(item.days_remaining ?? 0)} hari
                                                </Badge>
                                            )}
                                            {item.expiry_state === 'akan_berakhir' && (
                                                <Badge
                                                    variant="outline"
                                                    className="mt-1 gap-1 border-amber-400 bg-amber-50 text-[10px] text-amber-800"
                                                >
                                                    <Clock className="h-3 w-3" />
                                                    {item.days_remaining === 0
                                                        ? 'Berakhir hari ini'
                                                        : `Berakhir ${item.days_remaining} hari lagi`}
                                                </Badge>
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <Badge
                                                variant={
                                                    item.status === 'aktif'
                                                        ? 'default'
                                                        : item.status === 'dibatalkan'
                                                          ? 'destructive'
                                                          : 'secondary'
                                                }
                                                className="capitalize"
                                            >
                                                {item.status}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            {item.has_berkas ? (
                                                <Button size="sm" variant="outline" asChild>
                                                    <a href={`/pegawai/${pegawaiId}/kontrak-sk/${item.id}/berkas`}>
                                                        <Download className="h-3.5 w-3.5" />
                                                        Unduh
                                                    </a>
                                                </Button>
                                            ) : (
                                                <span className="text-xs text-muted-foreground">—</span>
                                            )}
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
                <DialogContent className="max-h-[90vh] overflow-y-auto">
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Ubah Kontrak / SK' : 'Tambah Kontrak / SK'}</DialogTitle>
                            <DialogDescription>
                                Status pegawai saat ini: <strong className="capitalize">{currentStatus}</strong>. Berkas
                                unggahan disimpan privat dan terproteksi.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Nomor SK / Kontrak *</Label>
                                <Input
                                    placeholder="Mis. SK-YPH/2026/015"
                                    value={form.data.nomor_sk}
                                    onChange={(e) => form.setData('nomor_sk', e.target.value)}
                                    required
                                />
                                {form.errors.nomor_sk && (
                                    <p className="text-xs text-destructive">{form.errors.nomor_sk}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Jenis SK / Kontrak *</Label>
                                <NativeSelect
                                    value={jenisPreset}
                                    onChange={(e) => handleChangePreset(e.target.value)}
                                >
                                    {SK_PRESETS.map((p) => (
                                        <option key={p.value} value={p.value}>
                                            {p.label}
                                        </option>
                                    ))}
                                    <option value="__custom__">Lainnya (Tulis Manual)</option>
                                </NativeSelect>
                                {jenisPreset === '__custom__' && (
                                    <Input
                                        className="mt-2"
                                        placeholder="Tulis jenis SK (mis. SK Tugas Tambahan, SK Mutasi Unit)"
                                        value={form.data.jenis}
                                        onChange={(e) => form.setData('jenis', e.target.value)}
                                        required
                                    />
                                )}
                                {form.errors.jenis && (
                                    <p className="text-xs text-destructive">{form.errors.jenis}</p>
                                )}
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
                                    {form.errors.tanggal_mulai && (
                                        <p className="text-xs text-destructive">{form.errors.tanggal_mulai}</p>
                                    )}
                                </div>
                                <div className="space-y-1.5">
                                    <Label>Tanggal Berakhir</Label>
                                    <Input
                                        type="date"
                                        value={form.data.tanggal_berakhir}
                                        onChange={(e) => form.setData('tanggal_berakhir', e.target.value)}
                                    />
                                    <p className="text-[11px] text-muted-foreground">
                                        Kosongkan untuk SK Pengangkatan Tetap. Isi tanggal berakhir untuk kontrak/honorer
                                        agar pengingat H-30 aktif.
                                    </p>
                                    {form.errors.tanggal_berakhir && (
                                        <p className="text-xs text-destructive">{form.errors.tanggal_berakhir}</p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1.5">
                                <Label>Status Dokumen SK *</Label>
                                <NativeSelect
                                    value={form.data.status}
                                    onChange={(e) => {
                                        const nextStatus = e.target.value;
                                        form.setData({
                                            ...form.data,
                                            status: nextStatus,
                                            ubah_status_kepegawaian:
                                                nextStatus === 'aktif' ? form.data.ubah_status_kepegawaian : '',
                                        });
                                    }}
                                >
                                    <option value="aktif">Aktif</option>
                                    <option value="berakhir">Berakhir</option>
                                    <option value="dibatalkan">Dibatalkan</option>
                                </NativeSelect>
                            </div>

                            {form.data.status === 'aktif' && (
                                <div className="space-y-2.5 rounded-md border bg-muted/40 p-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="ubah_status_kepegawaian">
                                            Perbarui Status Kepegawaian Pegawai?
                                        </Label>
                                        <NativeSelect
                                            id="ubah_status_kepegawaian"
                                            value={form.data.ubah_status_kepegawaian}
                                            onChange={(e) => form.setData('ubah_status_kepegawaian', e.target.value)}
                                        >
                                            <option value="">
                                                Tidak mengubah (tetap {currentStatus})
                                            </option>
                                            <option value="honorer">Ubah menjadi Honorer (GTT/PTT)</option>
                                            <option value="kontrak">Ubah menjadi Kontrak (PKWT)</option>
                                            <option value="tetap">Ubah menjadi Pegawai Tetap (GTY/PTY)</option>
                                        </NativeSelect>
                                        <p className="text-[11px] text-muted-foreground">
                                            Bila dipilih, status kepegawaian di HRIS &amp; Master Data (MDM) otomatis
                                            diselaraskan mengikuti SK ini.
                                        </p>
                                    </div>

                                    {form.data.ubah_status_kepegawaian !== '' && (
                                        <label className="flex cursor-pointer items-start gap-2 text-xs">
                                            <input
                                                type="checkbox"
                                                className="mt-0.5 h-4 w-4 rounded border-input"
                                                checked={form.data.akhiri_kontrak_lama}
                                                onChange={(e) => form.setData('akhiri_kontrak_lama', e.target.checked)}
                                            />
                                            <span>
                                                Tandai kontrak / SK status aktif sebelumnya sebagai{' '}
                                                <strong>Berakhir</strong> (SK jabatan struktural tetap aktif).
                                            </span>
                                        </label>
                                    )}
                                </div>
                            )}

                            <div className="space-y-1.5">
                                <Label>Unggah Berkas SK (PDF/JPG/PNG, maks. 2 MB)</Label>
                                <Input
                                    type="file"
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => form.setData('berkas', e.target.files?.[0] ?? null)}
                                />
                                {form.errors.berkas && <p className="text-xs text-destructive">{form.errors.berkas}</p>}
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenForm(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                {form.processing ? 'Menyimpan...' : 'Simpan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={archiving !== null} onOpenChange={(o) => !o && setArchiving(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Arsipkan Kontrak / SK?</DialogTitle>
                        <DialogDescription>
                            SK <strong>{archiving?.nomor_sk}</strong> akan diarsipkan tanpa dihapus permanen (FR-19).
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
