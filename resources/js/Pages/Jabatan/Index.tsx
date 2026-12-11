import { type FormEvent, useMemo, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Briefcase, Pencil, Plus, Search, UserPlus } from 'lucide-react';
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
import { Textarea } from '@/components/ui/textarea';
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

interface PegawaiAssignOption {
    id: number;
    nama: string;
    jenjang_id: number;
    jenjang_kode: string;
    jabatan_aktif_id: number | null;
    jabatan_aktif_nama: string | null;
    sk_options: Array<{
        id: number;
        label: string;
    }>;
}

interface JabatanIndexProps {
    items: JabatanRow[];
    pegawaiOptions: PegawaiAssignOption[];
    jenjangList: JenjangOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
    };
    mdmError: string | null;
    abilities: {
        can_manage: boolean;
        can_assign: boolean;
    };
}

export default function JabatanIndex({
    items,
    pegawaiOptions,
    jenjangList,
    filters,
    mdmError,
    abilities,
}: JabatanIndexProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [openDialog, setOpenDialog] = useState(false);
    const [editing, setEditing] = useState<JabatanRow | null>(null);

    const [assignTarget, setAssignTarget] = useState<JabatanRow | null>(null);
    const [showOtherJenjang, setShowOtherJenjang] = useState(false);

    const form = useForm({
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        nama: '',
        is_kepala_sekolah: false,
        aktif: true,
    });

    const assignForm = useForm({
        pegawai_id: '',
        jabatan_lama_id: '',
        jabatan_baru_id: '',
        jenis_perubahan: 'pengangkatan',
        tanggal_efektif: new Date().toISOString().slice(0, 10),
        sk_id: '',
        akhiri_jabatan_lama: true,
        keterangan: '',
    });

    const filteredPegawaiForAssign = useMemo(() => {
        if (!assignTarget) return [];
        if (showOtherJenjang) return pegawaiOptions;
        const sameJenjang = pegawaiOptions.filter((p) => p.jenjang_id === assignTarget.jenjang_id);
        return sameJenjang.length > 0 ? sameJenjang : pegawaiOptions;
    }, [assignTarget, pegawaiOptions, showOtherJenjang]);

    const selectedPegawai = useMemo(
        () => pegawaiOptions.find((p) => String(p.id) === assignForm.data.pegawai_id) ?? null,
        [pegawaiOptions, assignForm.data.pegawai_id]
    );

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

    const openAssign = (item: JabatanRow) => {
        setAssignTarget(item);
        setShowOtherJenjang(false);
        assignForm.clearErrors();

        const sameJenjang = pegawaiOptions.filter((p) => p.jenjang_id === item.jenjang_id);
        const firstPegawai = sameJenjang[0] ?? pegawaiOptions[0] ?? null;

        assignForm.setData({
            pegawai_id: firstPegawai ? String(firstPegawai.id) : '',
            jabatan_lama_id: firstPegawai?.jabatan_aktif_id ? String(firstPegawai.jabatan_aktif_id) : '',
            jabatan_baru_id: String(item.id),
            jenis_perubahan: firstPegawai?.jabatan_aktif_id ? 'promosi' : 'pengangkatan',
            tanggal_efektif: new Date().toISOString().slice(0, 10),
            sk_id: '',
            akhiri_jabatan_lama: Boolean(firstPegawai?.jabatan_aktif_id),
            keterangan: '',
        });
    };

    const handleSelectAssignPegawai = (newPegawaiId: string) => {
        const picked = pegawaiOptions.find((p) => String(p.id) === newPegawaiId) ?? null;
        assignForm.setData({
            ...assignForm.data,
            pegawai_id: newPegawaiId,
            jabatan_lama_id: picked?.jabatan_aktif_id ? String(picked.jabatan_aktif_id) : '',
            jenis_perubahan: picked?.jabatan_aktif_id ? 'promosi' : 'pengangkatan',
            akhiri_jabatan_lama: Boolean(picked?.jabatan_aktif_id),
            sk_id: '',
        });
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

    const handleAssignSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (!assignTarget || !assignForm.data.pegawai_id) return;

        assignForm.post(`/pegawai/${assignForm.data.pegawai_id}/riwayat-jabatan`, {
            preserveScroll: true,
            onSuccess: () => {
                setAssignTarget(null);
                assignForm.reset();
            },
        });
    };

    const showActionsColumn = abilities.can_manage || abilities.can_assign;

    return (
        <AppLayout
            title="Jabatan Struktural Sekolah"
            description="Daftar jabatan struktural (Kepala Sekolah, Waka Kurikulum, Waka Kesiswaan, Koordinator, dll.) beserta penetapan pemegang aktifnya di HRIS."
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
                            Klik <strong>Tetapkan Pegawai</strong> pada jabatan yang diinginkan untuk menunjuk pemegang
                            jabatan aktif (otomatis tercatat di riwayat{' '}
                            <Link href="/mutasi-promosi" className="text-primary underline-offset-2 hover:underline">
                                Mutasi &amp; Promosi
                            </Link>
                            ).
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
                            <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-muted-foreground" />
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
                                    {showActionsColumn && <TableHead className="text-right">Aksi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {items.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={showActionsColumn ? 6 : 5}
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
                                            {showActionsColumn && (
                                                <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1.5">
                                                        {abilities.can_assign &&
                                                            item.aktif &&
                                                            pegawaiOptions.length > 0 && (
                                                                <Button
                                                                    size="sm"
                                                                    variant="secondary"
                                                                    onClick={() => openAssign(item)}
                                                                >
                                                                    <UserPlus className="h-3.5 w-3.5" />
                                                                    Tetapkan Pegawai
                                                                </Button>
                                                            )}
                                                        {abilities.can_manage && (
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                onClick={() => openEdit(item)}
                                                            >
                                                                <Pencil className="h-3.5 w-3.5" />
                                                                Ubah
                                                            </Button>
                                                        )}
                                                    </div>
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

            {/* Dialog Tambah / Ubah Master Jabatan */}
            <Dialog open={openDialog} onOpenChange={setOpenDialog}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>
                                {editing ? 'Ubah Jabatan Struktural' : 'Tambah Jabatan Struktural'}
                            </DialogTitle>
                            <DialogDescription>
                                Jabatan struktural dikelola di database HRIS dan dapat langsung digunakan pada penetapan
                                pemegang jabatan, Mutasi &amp; Promosi, maupun Skema SAW.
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

            {/* Dialog Tetapkan Pegawai ke Jabatan Struktural */}
            <Dialog open={assignTarget !== null} onOpenChange={(open) => !open && setAssignTarget(null)}>
                <DialogContent className="sm:max-w-lg">
                    <form onSubmit={handleAssignSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>Tetapkan Pemegang Jabatan</DialogTitle>
                            <DialogDescription>
                                Menunjuk pegawai aktif untuk menduduki jabatan{' '}
                                <strong>
                                    [{assignTarget?.jenjang_kode}] {assignTarget?.nama}
                                </strong>
                                . Pencatatan otomatis masuk ke Riwayat Mutasi &amp; Promosi, Biodata, dan perhitungan
                                pengalaman jabatan SAW.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="assign_pegawai">Pilih Pegawai Aktif *</Label>
                                    {jenjangList.length > 1 && (
                                        <label className="flex cursor-pointer items-center gap-1.5 text-xs text-muted-foreground">
                                            <input
                                                type="checkbox"
                                                className="h-3.5 w-3.5 rounded border-input"
                                                checked={showOtherJenjang}
                                                onChange={(e) => setShowOtherJenjang(e.target.checked)}
                                            />
                                            Tampilkan semua jenjang
                                        </label>
                                    )}
                                </div>
                                <NativeSelect
                                    id="assign_pegawai"
                                    value={assignForm.data.pegawai_id}
                                    onChange={(e) => handleSelectAssignPegawai(e.target.value)}
                                    required
                                >
                                    {filteredPegawaiForAssign.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            [{p.jenjang_kode}] {p.nama}
                                            {p.jabatan_aktif_nama ? ` — saat ini: ${p.jabatan_aktif_nama}` : ''}
                                        </option>
                                    ))}
                                </NativeSelect>
                                {selectedPegawai?.jabatan_aktif_nama && (
                                    <p className="text-xs text-amber-700">
                                        Pegawai ini sedang menjabat <strong>{selectedPegawai.jabatan_aktif_nama}</strong>
                                        .
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label htmlFor="assign_jenis">Jenis Penetapan *</Label>
                                    <NativeSelect
                                        id="assign_jenis"
                                        value={assignForm.data.jenis_perubahan}
                                        onChange={(e) => assignForm.setData('jenis_perubahan', e.target.value)}
                                    >
                                        <option value="pengangkatan">Pengangkatan</option>
                                        <option value="promosi">Promosi</option>
                                        <option value="mutasi">Mutasi</option>
                                        <option value="rotasi">Rotasi</option>
                                    </NativeSelect>
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="assign_tanggal">Tanggal Efektif *</Label>
                                    <Input
                                        id="assign_tanggal"
                                        type="date"
                                        value={assignForm.data.tanggal_efektif}
                                        onChange={(e) => assignForm.setData('tanggal_efektif', e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            {selectedPegawai && selectedPegawai.sk_options.length > 0 && (
                                <div className="space-y-1.5">
                                    <Label htmlFor="assign_sk">Tautkan SK Terkait (Opsional)</Label>
                                    <NativeSelect
                                        id="assign_sk"
                                        value={assignForm.data.sk_id}
                                        onChange={(e) => assignForm.setData('sk_id', e.target.value)}
                                    >
                                        <option value="">— Tanpa tautan SK —</option>
                                        {selectedPegawai.sk_options.map((sk) => (
                                            <option key={sk.id} value={sk.id}>
                                                {sk.label}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </div>
                            )}

                            {selectedPegawai?.jabatan_aktif_nama && (
                                <label className="flex cursor-pointer items-start gap-2 rounded-md border bg-muted/30 p-2.5 text-xs">
                                    <input
                                        type="checkbox"
                                        className="mt-0.5 h-4 w-4 rounded border-input"
                                        checked={assignForm.data.akhiri_jabatan_lama}
                                        onChange={(e) => assignForm.setData('akhiri_jabatan_lama', e.target.checked)}
                                    />
                                    <span>
                                        Tutup otomatis masa jabatan lama (
                                        <strong>{selectedPegawai.jabatan_aktif_nama}</strong>) pada H-1 sebelum tanggal
                                        efektif. Hapus centang jika merangkap jabatan.
                                    </span>
                                </label>
                            )}

                            <div className="space-y-1.5">
                                <Label htmlFor="assign_keterangan">Keterangan (Opsional)</Label>
                                <Textarea
                                    id="assign_keterangan"
                                    rows={2}
                                    placeholder="Mis. Penetapan struktur organisasi tahun ajaran 2026/2027..."
                                    value={assignForm.data.keterangan}
                                    onChange={(e) => assignForm.setData('keterangan', e.target.value)}
                                />
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setAssignTarget(null)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={assignForm.processing || !assignForm.data.pegawai_id}>
                                <UserPlus className="h-4 w-4" />
                                {assignForm.processing ? 'Menyimpan...' : 'Tetapkan Pemegang'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
