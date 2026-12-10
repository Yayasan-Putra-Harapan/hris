import { type FormEvent, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import { AlertTriangle, Archive, Eye, EyeOff, KeyRound, Plus, Save, Search } from 'lucide-react';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import PendidikanInput from '@/components/PendidikanInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface MasterOption {
    id: number;
    nip: string | null;
    nama: string;
    kategori?: 'guru' | 'karyawan' | 'guru_dan_karyawan';
    roles?: string[];
    jenjang: string | null;
    unit_nama: string | null;
    status_kepegawaian: string;
    pendidikan_terakhir: string | null;
    tanggal_masuk: string;
}

interface PegawaiRow {
    id: number;
    rujukan_master_id: number;
    status_kepegawaian: string;
    tanggal_mulai_kerja: string;
    pendidikan_terakhir: string | null;
    diarsipkan_pada: string | null;
    is_nonaktif: boolean;
    pengakhiran_jenis: string | null;
    kontrak_alert?: {
        state: 'kadaluarsa' | 'akan_berakhir';
        days_remaining: number;
        tanggal_berakhir: string | null;
    } | null;
    jabatan_aktif?: Array<{
        id: number;
        nama: string;
        tanggal_efektif: string | null;
    }>;
    jenjang: JenjangOption;
    master: {
        nama: string;
        nip: string | null;
        email: string;
        role: string;
        roles: string[];
        kategori: 'guru' | 'karyawan' | 'guru_dan_karyawan';
        unit_nama: string | null;
        is_aktif: boolean;
        mapel_diampu?: string[];
    } | null;
}

interface PegawaiIndexProps {
    pegawaiList: PegawaiRow[];
    jenjangList: JenjangOption[];
    mapelOptions: string[];
    jabatanOptions: Array<{ id: number; label: string }>;
    pendidikanOptions: string[];
    availableMasterEmployees: MasterOption[];
    filters: {
        q: string;
        jenjang_id: number | null;
        status: string;
        kategori: string;
        mapel: string;
        jabatan_id: string;
        keaktifan: string;
        arsip: boolean;
    };
    mdmError: string | null;
    abilities: {
        can_create: boolean;
        can_archive: boolean;
    };
}

const KARYAWAN_ROLES = [
    { value: 'staf', label: 'Staf' },
    { value: 'pustakawan', label: 'Pustakawan' },
    { value: 'musyrif', label: 'Musyrif' },
    { value: 'kepala_sekolah', label: 'Kepala Sekolah' },
    { value: 'ketua_yayasan', label: 'Ketua Yayasan' },
];

function generateTemporaryPassword(): string {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `PutraHarapan#${num}`;
}

export default function PegawaiIndex({
    pegawaiList,
    jenjangList,
    mapelOptions,
    jabatanOptions,
    pendidikanOptions,
    availableMasterEmployees,
    filters,
    mdmError,
    abilities,
}: PegawaiIndexProps) {
    const [search, setSearch] = useState(filters.q);
    const [jenjangId, setJenjangId] = useState(filters.jenjang_id ? String(filters.jenjang_id) : '');
    const [status, setStatus] = useState(filters.status);
    const [kategori, setKategori] = useState(filters.kategori);
    const [mapel, setMapel] = useState(filters.mapel);
    const [jabatanId, setJabatanId] = useState(filters.jabatan_id || '');
    const [openCreateDialog, setOpenCreateDialog] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    // Tab 1: Buat Guru/Karyawan baru → kirim 1x POST ke /v1/guru atau /v1/karyawan di MDM + tautkan HRIS
    const createMdmForm = useForm({
        kategori: 'guru' as 'guru' | 'karyawan',
        role: 'guru',
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        nik: '',
        nama: '',
        jenis_kelamin: 'L' as 'L' | 'P',
        tempat_lahir: '',
        tanggal_lahir: '',
        status_kepegawaian: 'tetap',
        telepon: '',
        email: '',
        alamat: '',
        pendidikan_terakhir: 'S1',
        tanggal_mulai_kerja: new Date().toISOString().slice(0, 10),
        nip: '',
        nuptk: '',
        password: '',
    });

    // Tab 2: Tautkan data yang sudah ada di MDM
    const linkForm = useForm({
        rujukan_master_id: '',
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        status_kepegawaian: 'tetap',
        tanggal_mulai_kerja: new Date().toISOString().slice(0, 10),
        pendidikan_terakhir: 'S1',
        stay_on_index: true,
    });

    const applyFilter = (
        overrides: Partial<{
            q: string;
            jenjang_id: string;
            status: string;
            kategori: string;
            mapel: string;
            jabatan_id: string;
            arsip: boolean;
        }> = {}
    ) => {
        router.get(
            '/pegawai',
            {
                q: overrides.q ?? search,
                jenjang_id: overrides.jenjang_id ?? jenjangId,
                status: overrides.status ?? status,
                kategori: overrides.kategori ?? kategori,
                mapel: overrides.mapel ?? mapel,
                jabatan_id: overrides.jabatan_id ?? jabatanId,
                arsip: (overrides.arsip ?? filters.arsip) ? 1 : 0,
            },
            { preserveState: true, replace: true }
        );
    };

    const handleSearch = (e: FormEvent) => {
        e.preventDefault();
        applyFilter();
    };

    const handleChangeKategoriMdm = (nextKategori: 'guru' | 'karyawan') => {
        createMdmForm.setData({
            ...createMdmForm.data,
            kategori: nextKategori,
            role: nextKategori === 'guru' ? 'guru' : 'staf',
        });
    };

    const handleFillTempPassword = () => {
        createMdmForm.setData('password', generateTemporaryPassword());
        setShowPassword(true);
    };

    const handleCreateMdmSubmit = (e: FormEvent) => {
        e.preventDefault();
        createMdmForm.post('/pegawai/buat-mdm', {
            preserveScroll: true,
            onSuccess: () => {
                createMdmForm.reset(
                    'nik',
                    'nama',
                    'tempat_lahir',
                    'tanggal_lahir',
                    'telepon',
                    'email',
                    'alamat',
                    'nip',
                    'nuptk',
                    'password'
                );
                createMdmForm.clearErrors();
                setShowPassword(false);
                setOpenCreateDialog(false);
            },
        });
    };

    const handlePickMaster = (selectedId: string) => {
        const found = availableMasterEmployees.find((emp) => String(emp.id) === selectedId);
        if (!found) {
            linkForm.setData('rujukan_master_id', selectedId);
            return;
        }

        const matchedJenjang = found.jenjang
            ? jenjangList.find((j) => j.kode.toUpperCase() === found.jenjang?.toUpperCase())
            : null;

        linkForm.setData({
            ...linkForm.data,
            rujukan_master_id: selectedId,
            status_kepegawaian: found.status_kepegawaian || linkForm.data.status_kepegawaian,
            tanggal_mulai_kerja: found.tanggal_masuk ? found.tanggal_masuk.slice(0, 10) : linkForm.data.tanggal_mulai_kerja,
            pendidikan_terakhir: found.pendidikan_terakhir || linkForm.data.pendidikan_terakhir,
            jenjang_id: matchedJenjang ? String(matchedJenjang.id) : linkForm.data.jenjang_id,
        });
    };

    const handleLinkSubmit = (e: FormEvent) => {
        e.preventDefault();
        linkForm.post('/pegawai', {
            preserveScroll: true,
            onSuccess: () => {
                linkForm.reset('rujukan_master_id');
                linkForm.clearErrors();
                setOpenCreateDialog(false);
            },
        });
    };

    const mdmFormError = (createMdmForm.errors as Record<string, string | undefined>).mdm;

    return (
        <AppLayout
            title="Data Pegawai Operasional"
            description="Data operasional kepegawaian HRIS yang terhubung ke identitas Master Data lewat rujukan_master_id (FR-11, FR-19)."
        >
            <Head title="Pegawai Operasional" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                        Sebagian identitas dasar dari Master Data belum dapat dimuat: {mdmError}
                    </AlertDescription>
                </Alert>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                    <div>
                        <CardTitle>{filters.arsip ? 'Arsip Pegawai' : 'Daftar Pegawai Aktif'}</CardTitle>
                        <CardDescription>
                            Menampilkan {pegawaiList.length} pegawai dalam kewenangan jenjang Anda.
                        </CardDescription>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {abilities.can_archive && (
                            <Button
                                type="button"
                                variant={filters.arsip ? 'default' : 'outline'}
                                size="sm"
                                onClick={() => applyFilter({ arsip: !filters.arsip })}
                            >
                                <Archive className="h-4 w-4" />
                                {filters.arsip ? 'Lihat Pegawai Aktif' : 'Lihat Arsip'}
                            </Button>
                        )}

                        {abilities.can_create && (
                            <Dialog
                                open={openCreateDialog}
                                onOpenChange={(open) => {
                                    setOpenCreateDialog(open);
                                    if (!open) {
                                        createMdmForm.clearErrors();
                                        linkForm.clearErrors();
                                    }
                                }}
                            >
                                <DialogTrigger asChild>
                                    <Button size="sm">
                                        <Plus className="h-4 w-4" />
                                        Tambah Guru / Pegawai
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                                    <DialogHeader>
                                        <DialogTitle>Tambah Guru / Pegawai</DialogTitle>
                                        <DialogDescription>
                                            Buat data baru (otomatis dikirim ke MDM sesuai kategori lalu ditautkan ke
                                            HRIS) atau tautkan data yang sudah ada di MDM.
                                        </DialogDescription>
                                    </DialogHeader>

                                    <Tabs defaultValue="buat-baru" className="w-full">
                                        <TabsList className="grid w-full grid-cols-2">
                                            <TabsTrigger value="buat-baru">Buat Baru (Kirim ke MDM)</TabsTrigger>
                                            <TabsTrigger value="tautkan">
                                                Tautkan yang Ada ({availableMasterEmployees.length})
                                            </TabsTrigger>
                                        </TabsList>

                                        <TabsContent value="buat-baru" className="pt-2">
                                            <form onSubmit={handleCreateMdmSubmit} className="space-y-4">
                                                {mdmFormError && (
                                                    <Alert variant="destructive">
                                                        <AlertTriangle className="h-4 w-4" />
                                                        <AlertDescription>{mdmFormError}</AlertDescription>
                                                    </Alert>
                                                )}

                                                <div className="rounded-md border bg-muted/30 p-3">
                                                    <div className="grid gap-3 sm:grid-cols-2">
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="mdm_kategori">Kategori Tujuan MDM *</Label>
                                                            <NativeSelect
                                                                id="mdm_kategori"
                                                                value={createMdmForm.data.kategori}
                                                                onChange={(e) =>
                                                                    handleChangeKategoriMdm(
                                                                        e.target.value as 'guru' | 'karyawan'
                                                                    )
                                                                }
                                                                required
                                                            >
                                                                <option value="guru">Guru (masuk ke /v1/guru)</option>
                                                                <option value="karyawan">
                                                                    Karyawan (masuk ke /v1/karyawan)
                                                                </option>
                                                            </NativeSelect>
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="mdm_role">Peran di MDM *</Label>
                                                            {createMdmForm.data.kategori === 'guru' ? (
                                                                <Input
                                                                    id="mdm_role"
                                                                    value="Guru"
                                                                    disabled
                                                                    readOnly
                                                                />
                                                            ) : (
                                                                <NativeSelect
                                                                    id="mdm_role"
                                                                    value={createMdmForm.data.role}
                                                                    onChange={(e) =>
                                                                        createMdmForm.setData('role', e.target.value)
                                                                    }
                                                                    required
                                                                >
                                                                    {KARYAWAN_ROLES.map((r) => (
                                                                        <option key={r.value} value={r.value}>
                                                                            {r.label}
                                                                        </option>
                                                                    ))}
                                                                </NativeSelect>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className="mt-2 text-[11px] text-muted-foreground">
                                                        Data hanya dikirim <strong>1 kali</strong> ke endpoint{' '}
                                                        <code className="rounded bg-muted px-1">
                                                            {createMdmForm.data.kategori === 'guru'
                                                                ? 'POST /v1/guru'
                                                                : 'POST /v1/karyawan'}
                                                        </code>{' '}
                                                        (tidak ganda), lalu ID MDM otomatis ditautkan ke HRIS.
                                                    </p>
                                                </div>

                                                <div className="grid gap-3 sm:grid-cols-2">
                                                    <div className="space-y-1.5 sm:col-span-2">
                                                        <Label htmlFor="mdm_nama">Nama Lengkap *</Label>
                                                        <Input
                                                            id="mdm_nama"
                                                            placeholder="Contoh: Ahmad Fauzi, S.Pd."
                                                            value={createMdmForm.data.nama}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('nama', e.target.value)
                                                            }
                                                            required
                                                        />
                                                        {createMdmForm.errors.nama && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.nama}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_nik">NIK *</Label>
                                                        <Input
                                                            id="mdm_nik"
                                                            placeholder="16 digit NIK"
                                                            value={createMdmForm.data.nik}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('nik', e.target.value)
                                                            }
                                                            required
                                                        />
                                                        {createMdmForm.errors.nik && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.nik}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_jk">Jenis Kelamin *</Label>
                                                        <NativeSelect
                                                            id="mdm_jk"
                                                            value={createMdmForm.data.jenis_kelamin}
                                                            onChange={(e) =>
                                                                createMdmForm.setData(
                                                                    'jenis_kelamin',
                                                                    e.target.value as 'L' | 'P'
                                                                )
                                                            }
                                                            required
                                                        >
                                                            <option value="L">Laki-laki (L)</option>
                                                            <option value="P">Perempuan (P)</option>
                                                        </NativeSelect>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_tempat_lahir">Tempat Lahir</Label>
                                                        <Input
                                                            id="mdm_tempat_lahir"
                                                            placeholder="Purwokerto"
                                                            value={createMdmForm.data.tempat_lahir}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('tempat_lahir', e.target.value)
                                                            }
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_tgl_lahir">Tanggal Lahir *</Label>
                                                        <Input
                                                            id="mdm_tgl_lahir"
                                                            type="date"
                                                            value={createMdmForm.data.tanggal_lahir}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('tanggal_lahir', e.target.value)
                                                            }
                                                            required
                                                        />
                                                        {createMdmForm.errors.tanggal_lahir && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.tanggal_lahir}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_email">Surel (Email) *</Label>
                                                        <Input
                                                            id="mdm_email"
                                                            type="email"
                                                            placeholder="nama@putraharapan.my.id"
                                                            value={createMdmForm.data.email}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('email', e.target.value)
                                                            }
                                                            required
                                                        />
                                                        {createMdmForm.errors.email && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.email}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_telepon">Telepon *</Label>
                                                        <Input
                                                            id="mdm_telepon"
                                                            placeholder="081234567890"
                                                            value={createMdmForm.data.telepon}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('telepon', e.target.value)
                                                            }
                                                            required
                                                        />
                                                        {createMdmForm.errors.telepon && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.telepon}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_jenjang_id">Jenjang / Unit *</Label>
                                                        <NativeSelect
                                                            id="mdm_jenjang_id"
                                                            value={createMdmForm.data.jenjang_id}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('jenjang_id', e.target.value)
                                                            }
                                                            required
                                                        >
                                                            {jenjangList.map((j) => (
                                                                <option key={j.id} value={j.id}>
                                                                    {j.kode} — {j.nama}
                                                                </option>
                                                            ))}
                                                        </NativeSelect>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_status">Status Kepegawaian *</Label>
                                                        <NativeSelect
                                                            id="mdm_status"
                                                            value={createMdmForm.data.status_kepegawaian}
                                                            onChange={(e) =>
                                                                createMdmForm.setData(
                                                                    'status_kepegawaian',
                                                                    e.target.value
                                                                )
                                                            }
                                                            required
                                                        >
                                                            <option value="tetap">Tetap</option>
                                                            <option value="kontrak">Kontrak</option>
                                                            <option value="honorer">Honorer</option>
                                                        </NativeSelect>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_tgl_mulai">Tanggal Mulai Kerja *</Label>
                                                        <Input
                                                            id="mdm_tgl_mulai"
                                                            type="date"
                                                            value={createMdmForm.data.tanggal_mulai_kerja}
                                                            onChange={(e) =>
                                                                createMdmForm.setData(
                                                                    'tanggal_mulai_kerja',
                                                                    e.target.value
                                                                )
                                                            }
                                                            required
                                                        />
                                                    </div>

                                                    <div className="sm:col-span-2">
                                                        <PendidikanInput
                                                            idPrefix="mdm_pendidikan"
                                                            label="Pendidikan Terakhir & Jurusan"
                                                            value={createMdmForm.data.pendidikan_terakhir}
                                                            options={pendidikanOptions}
                                                            onChange={(val) =>
                                                                createMdmForm.setData('pendidikan_terakhir', val)
                                                            }
                                                            allowEmpty
                                                            error={createMdmForm.errors.pendidikan_terakhir}
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_nip">NIP (Opsional)</Label>
                                                        <Input
                                                            id="mdm_nip"
                                                            value={createMdmForm.data.nip}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('nip', e.target.value)
                                                            }
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="mdm_nuptk">NUPTK (Opsional)</Label>
                                                        <Input
                                                            id="mdm_nuptk"
                                                            value={createMdmForm.data.nuptk}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('nuptk', e.target.value)
                                                            }
                                                        />
                                                    </div>

                                                    <div className="space-y-1.5 sm:col-span-2">
                                                        <div className="flex items-center justify-between gap-2">
                                                            <Label htmlFor="mdm_password">
                                                                Kata Sandi Awal Akun MDM * (min. 6 karakter)
                                                            </Label>
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="sm"
                                                                className="h-7 text-xs"
                                                                onClick={handleFillTempPassword}
                                                            >
                                                                <KeyRound className="h-3.5 w-3.5" />
                                                                Isi Sandi Sementara
                                                            </Button>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <Input
                                                                id="mdm_password"
                                                                type={showPassword ? 'text' : 'password'}
                                                                placeholder="Masukkan sandi awal atau klik Isi Sandi Sementara"
                                                                value={createMdmForm.data.password}
                                                                onChange={(e) =>
                                                                    createMdmForm.setData('password', e.target.value)
                                                                }
                                                                minLength={6}
                                                                required
                                                            />
                                                            <Button
                                                                type="button"
                                                                variant="outline"
                                                                size="icon"
                                                                onClick={() => setShowPassword((prev) => !prev)}
                                                                title={
                                                                    showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'
                                                                }
                                                            >
                                                                {showPassword ? (
                                                                    <EyeOff className="h-4 w-4" />
                                                                ) : (
                                                                    <Eye className="h-4 w-4" />
                                                                )}
                                                            </Button>
                                                        </div>
                                                        {createMdmForm.errors.password && (
                                                            <p className="text-xs text-destructive">
                                                                {createMdmForm.errors.password}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="space-y-1.5 sm:col-span-2">
                                                        <Label htmlFor="mdm_alamat">Alamat (Opsional)</Label>
                                                        <Textarea
                                                            id="mdm_alamat"
                                                            rows={2}
                                                            value={createMdmForm.data.alamat}
                                                            onChange={(e) =>
                                                                createMdmForm.setData('alamat', e.target.value)
                                                            }
                                                        />
                                                    </div>
                                                </div>

                                                <DialogFooter>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => setOpenCreateDialog(false)}
                                                        disabled={createMdmForm.processing}
                                                    >
                                                        Batal
                                                    </Button>
                                                    <Button type="submit" disabled={createMdmForm.processing}>
                                                        <Save className="h-4 w-4" />
                                                        {createMdmForm.processing
                                                            ? 'Mengirim ke MDM...'
                                                            : 'Simpan ke MDM & HRIS'}
                                                    </Button>
                                                </DialogFooter>
                                            </form>
                                        </TabsContent>

                                        <TabsContent value="tautkan" className="pt-2">
                                            <form onSubmit={handleLinkSubmit} className="space-y-4">
                                                {availableMasterEmployees.length > 0 ? (
                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="modal_master_select">
                                                            Pilih Guru / Karyawan Master Data (Belum Tertaut)
                                                        </Label>
                                                        <NativeSelect
                                                            id="modal_master_select"
                                                            value={linkForm.data.rujukan_master_id}
                                                            onChange={(e) => handlePickMaster(e.target.value)}
                                                        >
                                                            <option value="">-- Pilih dari Master Data --</option>
                                                            {availableMasterEmployees.map((emp) => (
                                                                <option key={emp.id} value={emp.id}>
                                                                    #{emp.id} — {emp.nama} [
                                                                    {emp.kategori === 'guru'
                                                                        ? 'Guru'
                                                                        : emp.kategori === 'guru_dan_karyawan'
                                                                          ? 'Guru & Karyawan'
                                                                          : 'Karyawan'}
                                                                    ] ({emp.jenjang ?? '-'} · {emp.status_kepegawaian})
                                                                </option>
                                                            ))}
                                                        </NativeSelect>
                                                    </div>
                                                ) : (
                                                    <p className="rounded-md border bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                                                        Seluruh guru dan karyawan dari Master Data pada cakupan Anda
                                                        sudah tertaut ke HRIS. Gunakan tab{' '}
                                                        <strong>Buat Baru (Kirim ke MDM)</strong> untuk mendaftarkan
                                                        pegawai baru.
                                                    </p>
                                                )}

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="modal_rujukan_master_id">
                                                        ID Rujukan Master Data *
                                                    </Label>
                                                    <Input
                                                        id="modal_rujukan_master_id"
                                                        type="number"
                                                        min={1}
                                                        value={linkForm.data.rujukan_master_id}
                                                        onChange={(e) =>
                                                            linkForm.setData('rujukan_master_id', e.target.value)
                                                        }
                                                        required
                                                    />
                                                    {linkForm.errors.rujukan_master_id && (
                                                        <p className="text-xs text-destructive">
                                                            {linkForm.errors.rujukan_master_id}
                                                        </p>
                                                    )}
                                                </div>

                                                <div className="grid gap-4 sm:grid-cols-2">
                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="modal_jenjang_id">Jenjang *</Label>
                                                        <NativeSelect
                                                            id="modal_jenjang_id"
                                                            value={linkForm.data.jenjang_id}
                                                            onChange={(e) =>
                                                                linkForm.setData('jenjang_id', e.target.value)
                                                            }
                                                            required
                                                        >
                                                            {jenjangList.map((j) => (
                                                                <option key={j.id} value={j.id}>
                                                                    {j.kode} — {j.nama}
                                                                </option>
                                                            ))}
                                                        </NativeSelect>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="modal_status_kepegawaian">
                                                            Status Kepegawaian *
                                                        </Label>
                                                        <NativeSelect
                                                            id="modal_status_kepegawaian"
                                                            value={linkForm.data.status_kepegawaian}
                                                            onChange={(e) =>
                                                                linkForm.setData('status_kepegawaian', e.target.value)
                                                            }
                                                            required
                                                        >
                                                            <option value="tetap">Tetap</option>
                                                            <option value="kontrak">Kontrak</option>
                                                            <option value="honorer">Honorer</option>
                                                        </NativeSelect>
                                                    </div>

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="modal_tanggal_mulai_kerja">
                                                            Tanggal Mulai Kerja *
                                                        </Label>
                                                        <Input
                                                            id="modal_tanggal_mulai_kerja"
                                                            type="date"
                                                            value={linkForm.data.tanggal_mulai_kerja}
                                                            onChange={(e) =>
                                                                linkForm.setData('tanggal_mulai_kerja', e.target.value)
                                                            }
                                                            required
                                                        />
                                                    </div>

                                                    <div className="sm:col-span-2">
                                                        <PendidikanInput
                                                            idPrefix="modal_link_pendidikan"
                                                            label="Pendidikan Terakhir & Jurusan"
                                                            value={linkForm.data.pendidikan_terakhir}
                                                            options={pendidikanOptions}
                                                            onChange={(val) =>
                                                                linkForm.setData('pendidikan_terakhir', val)
                                                            }
                                                            allowEmpty
                                                            error={linkForm.errors.pendidikan_terakhir}
                                                        />
                                                    </div>
                                                </div>

                                                <DialogFooter>
                                                    <Button
                                                        type="button"
                                                        variant="outline"
                                                        onClick={() => setOpenCreateDialog(false)}
                                                        disabled={linkForm.processing}
                                                    >
                                                        Batal
                                                    </Button>
                                                    <Button type="submit" disabled={linkForm.processing}>
                                                        <Save className="h-4 w-4" />
                                                        {linkForm.processing ? 'Menyimpan...' : 'Tautkan Data'}
                                                    </Button>
                                                </DialogFooter>
                                            </form>
                                        </TabsContent>
                                    </Tabs>
                                </DialogContent>
                            </Dialog>
                        )}
                    </div>
                </CardHeader>

                <CardContent className="space-y-4">
                    <form onSubmit={handleSearch} className="grid gap-3 md:grid-cols-12">
                        <div className="md:col-span-3">
                            <Input
                                placeholder="Cari nama, NIP, jabatan, mapel..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                            />
                        </div>
                        <div className="md:col-span-2">
                            <NativeSelect
                                value={kategori}
                                onChange={(e) => {
                                    setKategori(e.target.value);
                                    applyFilter({ kategori: e.target.value });
                                }}
                            >
                                <option value="">Semua Kategori</option>
                                <option value="guru">Guru</option>
                                <option value="karyawan">Karyawan</option>
                                <option value="guru_dan_karyawan">Guru &amp; Karyawan</option>
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-2">
                            <NativeSelect
                                value={jabatanId}
                                onChange={(e) => {
                                    setJabatanId(e.target.value);
                                    applyFilter({ jabatan_id: e.target.value });
                                }}
                            >
                                <option value="">Semua Jabatan</option>
                                <option value="ada">Menjabat Struktural</option>
                                <option value="tanpa">Tanpa Jabatan Struktural</option>
                                {jabatanOptions.map((j) => (
                                    <option key={j.id} value={j.id}>
                                        {j.label}
                                    </option>
                                ))}
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-2">
                            <NativeSelect
                                value={mapel}
                                onChange={(e) => {
                                    setMapel(e.target.value);
                                    applyFilter({ mapel: e.target.value });
                                }}
                            >
                                <option value="">Semua Mapel</option>
                                {mapelOptions.map((namaMapel) => (
                                    <option key={namaMapel} value={namaMapel}>
                                        {namaMapel}
                                    </option>
                                ))}
                            </NativeSelect>
                        </div>
                        <div className="md:col-span-1">
                            <NativeSelect
                                value={status}
                                onChange={(e) => {
                                    setStatus(e.target.value);
                                    applyFilter({ status: e.target.value });
                                }}
                            >
                                <option value="">Status</option>
                                <option value="tetap">Tetap</option>
                                <option value="kontrak">Kontrak</option>
                                <option value="honorer">Honorer</option>
                            </NativeSelect>
                        </div>
                        {jenjangList.length > 1 && (
                            <div className="md:col-span-1">
                                <NativeSelect
                                    value={jenjangId}
                                    onChange={(e) => {
                                        setJenjangId(e.target.value);
                                        applyFilter({ jenjang_id: e.target.value });
                                    }}
                                >
                                    <option value="">Jenjang</option>
                                    {jenjangList.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.kode}
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                        )}
                        <div className="md:col-span-1">
                            <Button type="submit" variant="secondary" className="w-full">
                                <Search className="h-4 w-4" />
                            </Button>
                        </div>
                    </form>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Rujukan MDM</TableHead>
                                    <TableHead>Identitas (Master Data)</TableHead>
                                    <TableHead>Jenjang HRIS</TableHead>
                                    <TableHead>Status Kepegawaian</TableHead>
                                    <TableHead>Mulai Kerja</TableHead>
                                    <TableHead>Pendidikan</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pegawaiList.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7} className="py-8 text-center text-muted-foreground">
                                            Belum ada data pegawai operasional pada tampilan ini.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    pegawaiList.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-mono text-xs">
                                                #{item.rujukan_master_id}
                                            </TableCell>
                                            <TableCell>
                                                {item.master ? (
                                                    <div className="space-y-1">
                                                        <div className="flex flex-wrap items-center gap-1.5">
                                                            <span className="font-medium">{item.master.nama}</span>
                                                            <Badge
                                                                variant={
                                                                    item.master.kategori === 'guru'
                                                                        ? 'default'
                                                                        : item.master.kategori === 'guru_dan_karyawan'
                                                                          ? 'outline'
                                                                          : 'secondary'
                                                                }
                                                                className="text-[10px]"
                                                            >
                                                                {item.master.kategori === 'guru'
                                                                    ? 'Guru'
                                                                    : item.master.kategori === 'guru_dan_karyawan'
                                                                      ? 'Guru & Karyawan'
                                                                      : 'Karyawan'}
                                                            </Badge>
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {item.master.nip ?? 'Tanpa NIP'} ·{' '}
                                                            {(item.master.roles?.length
                                                                ? item.master.roles
                                                                : [item.master.role]
                                                            )
                                                                .map((r) => r.replaceAll('_', ' '))
                                                                .join(', ')}
                                                        </div>
                                                        {item.jabatan_aktif && item.jabatan_aktif.length > 0 && (
                                                            <div className="flex flex-wrap gap-1 pt-0.5">
                                                                {item.jabatan_aktif.map((jab) => (
                                                                    <Badge
                                                                        key={jab.id}
                                                                        variant="outline"
                                                                        className="border-sky-300 bg-sky-50 text-[10px] text-sky-900"
                                                                    >
                                                                        {jab.nama}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        )}
                                                        {item.master.mapel_diampu &&
                                                            item.master.mapel_diampu.length > 0 && (
                                                                <div className="flex flex-wrap gap-1 pt-0.5">
                                                                    {item.master.mapel_diampu.map((m) => (
                                                                        <Badge
                                                                            key={m}
                                                                            variant="secondary"
                                                                            className="text-[10px]"
                                                                        >
                                                                            {m}
                                                                        </Badge>
                                                                    ))}
                                                                </div>
                                                            )}
                                                    </div>
                                                ) : (
                                                    <div>
                                                        <div className="font-medium text-muted-foreground">
                                                            Pegawai Rujukan #{item.rujukan_master_id}
                                                        </div>
                                                        <div className="text-xs text-muted-foreground">
                                                            Belum ditemukan pada sumber MDM aktif
                                                        </div>
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang.kode}</Badge>
                                            </TableCell>
                                            <TableCell className="capitalize">
                                                <div className="flex flex-wrap items-center gap-1.5">
                                                    <span>{item.status_kepegawaian}</span>
                                                    {item.is_nonaktif && (
                                                        <Badge variant="destructive" className="text-[11px]">
                                                            Nonaktif ({item.pengakhiran_jenis?.replaceAll('_', ' ')})
                                                        </Badge>
                                                    )}
                                                    {!item.is_nonaktif && item.kontrak_alert && (
                                                        <Badge
                                                            variant={
                                                                item.kontrak_alert.state === 'kadaluarsa'
                                                                    ? 'destructive'
                                                                    : 'outline'
                                                            }
                                                            className={
                                                                item.kontrak_alert.state === 'akan_berakhir'
                                                                    ? 'border-amber-400 bg-amber-50 text-[11px] text-amber-800'
                                                                    : 'text-[11px]'
                                                            }
                                                        >
                                                            {item.kontrak_alert.state === 'kadaluarsa'
                                                                ? `Kontrak lewat ${Math.abs(item.kontrak_alert.days_remaining)} hr`
                                                                : item.kontrak_alert.days_remaining === 0
                                                                  ? 'Kontrak habis hari ini'
                                                                  : `Kontrak H-${item.kontrak_alert.days_remaining}`}
                                                        </Badge>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-xs">{item.tanggal_mulai_kerja}</TableCell>
                                            <TableCell>{item.pendidikan_terakhir ?? '—'}</TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link href={`/pegawai/${item.id}`}>
                                                        <Eye className="h-3.5 w-3.5" />
                                                        Detail
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
