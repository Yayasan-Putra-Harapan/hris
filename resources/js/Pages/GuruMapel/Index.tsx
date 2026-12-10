import { type FormEvent, useMemo, useState } from 'react';
import { Head, router, useForm } from '@inertiajs/react';
import { AlertTriangle, BookOpen, CheckCircle2, Database, Layers, Plus, Trash2, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';

interface UnitRef {
    id: number;
    kode_unit: string;
    nama_unit: string;
    jenjang: string;
}

interface GuruOption {
    id: number;
    nip: string | null;
    nama: string;
    unit_id: number;
    unit: UnitRef | null;
    kategori: string;
}

interface MataPelajaranOption {
    id: number;
    kode_mapel: string;
    nama_mapel: string;
    unit_id: number;
    unit: UnitRef | null;
    kelompok: string;
    beban_jam: number;
}

interface KelasOption {
    id: number;
    kode_kelas: string;
    nama_kelas: string;
    tingkat: number;
    unit_id: number;
    unit: UnitRef | null;
    tahun_ajaran_id: number;
    tahun_ajaran_nama: string | null;
    tahun_ajaran_aktif: boolean;
}

interface GuruMapelItem {
    id: number;
    kelas_id: number;
    kelas: KelasOption | null;
    mata_pelajaran_id: number;
    mata_pelajaran: MataPelajaranOption | null;
    guru_id: number;
    guru: {
        id: number;
        nama: string;
        nip: string | null;
        unit: UnitRef | null;
    } | null;
    tahun_ajaran_id: number;
    tahun_ajaran_nama: string | null;
    is_aktif: boolean;
    keterangan: string | null;
}

interface GuruMapelPageProps {
    summary: {
        driver: string;
        total_guru: number;
        guru_terplot: number;
        total_plotting: number;
        total_mapel: number;
    };
    guruOptions: GuruOption[];
    guruMapelList: GuruMapelItem[];
    mataPelajaranOptions: MataPelajaranOption[];
    kelasOptions: KelasOption[];
    mapelFilterOptions: string[];
    mdmError: string | null;
    abilities: {
        can_manage: boolean;
    };
}

export default function GuruMapelIndex({
    summary,
    guruOptions,
    guruMapelList,
    mataPelajaranOptions,
    kelasOptions,
    mapelFilterOptions,
    mdmError,
    abilities,
}: GuruMapelPageProps) {
    const [search, setSearch] = useState('');
    const [mapelFilter, setMapelFilter] = useState('');
    const [jenjangFilter, setJenjangFilter] = useState('');

    const form = useForm({
        guru_id: guruOptions[0] ? String(guruOptions[0].id) : '',
        kelas_id: '',
        mata_pelajaran_id: '',
        keterangan: '',
    });

    const selectedGuru = useMemo(
        () => guruOptions.find((g) => String(g.id) === form.data.guru_id) ?? null,
        [guruOptions, form.data.guru_id]
    );

    const filteredKelasForGuru = useMemo(() => {
        if (!selectedGuru) return kelasOptions;
        return kelasOptions.filter((k) => k.unit_id === selectedGuru.unit_id);
    }, [kelasOptions, selectedGuru]);

    const filteredMapelForGuru = useMemo(() => {
        if (!selectedGuru) return mataPelajaranOptions;
        return mataPelajaranOptions.filter((m) => m.unit_id === selectedGuru.unit_id);
    }, [mataPelajaranOptions, selectedGuru]);

    const jenjangOptions = useMemo(() => {
        const set = new Set<string>();
        guruOptions.forEach((g) => {
            if (g.unit?.jenjang) set.add(g.unit.jenjang.toUpperCase());
        });
        return Array.from(set).sort();
    }, [guruOptions]);

    const filteredList = useMemo(() => {
        const keyword = search.trim().toLowerCase();

        return guruMapelList.filter((item) => {
            const mapelNama = item.mata_pelajaran?.nama_mapel ?? '';
            const jenjang = (
                item.kelas?.unit?.jenjang ??
                item.guru?.unit?.jenjang ??
                item.mata_pelajaran?.unit?.jenjang ??
                ''
            ).toUpperCase();

            if (mapelFilter !== '' && mapelNama.toLowerCase() !== mapelFilter.toLowerCase()) {
                return false;
            }

            if (jenjangFilter !== '' && jenjang !== jenjangFilter) {
                return false;
            }

            if (!keyword) {
                return true;
            }

            return (
                (item.guru?.nama ?? '').toLowerCase().includes(keyword) ||
                mapelNama.toLowerCase().includes(keyword) ||
                (item.kelas?.nama_kelas ?? '').toLowerCase().includes(keyword) ||
                jenjang.toLowerCase().includes(keyword)
            );
        });
    }, [guruMapelList, search, mapelFilter, jenjangFilter]);

    const handleChangeGuru = (newGuruId: string) => {
        form.setData({
            ...form.data,
            guru_id: newGuruId,
            kelas_id: '',
            mata_pelajaran_id: '',
        });
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.post('/guru-mapel', {
            preserveScroll: true,
            onSuccess: () => {
                form.setData({
                    ...form.data,
                    kelas_id: '',
                    mata_pelajaran_id: '',
                    keterangan: '',
                });
            },
        });
    };

    const handleDelete = (id: number) => {
        if (!window.confirm('Hapus plotting guru mata pelajaran ini dari Master Data?')) {
            return;
        }
        router.delete(`/guru-mapel/${id}`, { preserveScroll: true });
    };

    return (
        <AppLayout
            title="Plotting Guru Pengampu"
            description="Atur dan cari guru berdasarkan mata pelajaran yang diampu. Seluruh data plotting terhubung langsung ke layanan MDM (/v1/guru-mapel)."
        >
            <Head title="Plotting Guru Pengampu" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Gagal memuat data dari layanan Master Data (MDM)</AlertTitle>
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Guru MDM</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_guru}</div>
                        <p className="text-xs text-muted-foreground">Dalam cakupan jenjang Anda</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Guru Sudah Di-plot</CardTitle>
                        <CheckCircle2 className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.guru_terplot}</div>
                        <p className="text-xs text-muted-foreground">Dari {summary.total_guru} guru terdaftar</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Penugasan</CardTitle>
                        <BookOpen className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_plotting}</div>
                        <p className="text-xs text-muted-foreground">1 guru dapat mengampu lebih dari 1 mapel</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Mata Pelajaran MDM</CardTitle>
                        <Layers className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_mapel}</div>
                        <p className="text-xs text-muted-foreground">
                            Driver aktif: <span className="font-medium uppercase">{summary.driver}</span>
                        </p>
                    </CardContent>
                </Card>
            </section>

            {abilities.can_manage && (
                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <Plus className="h-4 w-4" />
                            Tambah Plotting Guru &amp; Mata Pelajaran
                        </CardTitle>
                        <CardDescription>
                            Pilihan mata pelajaran dan kelas otomatis menyesuaikan unit/jenjang guru yang dipilih.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-12">
                            <div className="space-y-1.5 md:col-span-3">
                                <Label htmlFor="plot_guru_id">Guru *</Label>
                                <NativeSelect
                                    id="plot_guru_id"
                                    value={form.data.guru_id}
                                    onChange={(e) => handleChangeGuru(e.target.value)}
                                    required
                                >
                                    <option value="">-- Pilih Guru --</option>
                                    {guruOptions.map((g) => (
                                        <option key={g.id} value={g.id}>
                                            [{g.unit?.jenjang ?? '-'}] {g.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                                {form.errors.guru_id && (
                                    <p className="text-xs text-destructive">{form.errors.guru_id}</p>
                                )}
                            </div>

                            <div className="space-y-1.5 md:col-span-3">
                                <Label htmlFor="plot_mapel_id">Mata Pelajaran *</Label>
                                <NativeSelect
                                    id="plot_mapel_id"
                                    value={form.data.mata_pelajaran_id}
                                    onChange={(e) => form.setData('mata_pelajaran_id', e.target.value)}
                                    required
                                >
                                    <option value="">-- Pilih Mata Pelajaran --</option>
                                    {filteredMapelForGuru.map((m) => (
                                        <option key={m.id} value={m.id}>
                                            {m.nama_mapel} ({m.kode_mapel})
                                        </option>
                                    ))}
                                </NativeSelect>
                                {form.errors.mata_pelajaran_id && (
                                    <p className="text-xs text-destructive">{form.errors.mata_pelajaran_id}</p>
                                )}
                            </div>

                            <div className="space-y-1.5 md:col-span-3">
                                <Label htmlFor="plot_kelas_id">Kelas *</Label>
                                <NativeSelect
                                    id="plot_kelas_id"
                                    value={form.data.kelas_id}
                                    onChange={(e) => form.setData('kelas_id', e.target.value)}
                                    required
                                >
                                    <option value="">-- Pilih Kelas --</option>
                                    {filteredKelasForGuru.map((k) => (
                                        <option key={k.id} value={k.id}>
                                            {k.nama_kelas}
                                            {k.tahun_ajaran_aktif ? ' ★ Aktif' : ''}
                                        </option>
                                    ))}
                                </NativeSelect>
                                {form.errors.kelas_id && (
                                    <p className="text-xs text-destructive">{form.errors.kelas_id}</p>
                                )}
                            </div>

                            <div className="space-y-1.5 md:col-span-2">
                                <Label htmlFor="plot_keterangan">Keterangan</Label>
                                <Input
                                    id="plot_keterangan"
                                    value={form.data.keterangan}
                                    onChange={(e) => form.setData('keterangan', e.target.value)}
                                    placeholder="Opsional..."
                                />
                            </div>

                            <div className="flex items-end md:col-span-1">
                                <Button type="submit" className="w-full" disabled={form.processing || mdmError !== null}>
                                    {form.processing ? '...' : 'Simpan'}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle>Daftar Plotting Guru Pengampu ({filteredList.length})</CardTitle>
                        <CardDescription>
                            Pilih mata pelajaran atau ketik kata kunci untuk mencari guru pengampu dengan cepat.
                        </CardDescription>
                    </div>
                    <Badge variant="outline" className="gap-1.5">
                        <Database className="h-3.5 w-3.5" />
                        MDM: {summary.driver.toUpperCase()}
                    </Badge>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex flex-wrap items-center gap-3">
                        <Input
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            placeholder="Cari nama guru, mata pelajaran, atau kelas..."
                            className="max-w-sm"
                        />

                        <NativeSelect
                            value={mapelFilter}
                            onChange={(e) => setMapelFilter(e.target.value)}
                            className="w-60"
                        >
                            <option value="">Semua Mata Pelajaran</option>
                            {mapelFilterOptions.map((namaMapel) => (
                                <option key={namaMapel} value={namaMapel}>
                                    {namaMapel}
                                </option>
                            ))}
                        </NativeSelect>

                        {jenjangOptions.length > 1 && (
                            <NativeSelect
                                value={jenjangFilter}
                                onChange={(e) => setJenjangFilter(e.target.value)}
                                className="w-44"
                            >
                                <option value="">Semua Jenjang</option>
                                {jenjangOptions.map((kode) => (
                                    <option key={kode} value={kode}>
                                        {kode}
                                    </option>
                                ))}
                            </NativeSelect>
                        )}
                    </div>

                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>ID</TableHead>
                                    <TableHead>Guru Pengampu</TableHead>
                                    <TableHead>Mata Pelajaran</TableHead>
                                    <TableHead>Kelas &amp; Jenjang</TableHead>
                                    <TableHead>Tahun Ajaran</TableHead>
                                    <TableHead>Keterangan</TableHead>
                                    {abilities.can_manage && <TableHead className="text-right">Aksi</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {filteredList.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={abilities.can_manage ? 7 : 6}
                                            className="py-8 text-center text-muted-foreground"
                                        >
                                            Belum ada data plotting guru pengampu yang cocok.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredList.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-mono text-xs">#{item.id}</TableCell>
                                            <TableCell>
                                                <div className="font-medium">
                                                    {item.guru?.nama ?? `Guru #${item.guru_id}`}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    MDM #{item.guru_id}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary">
                                                    {item.mata_pelajaran?.nama_mapel ??
                                                        `Mapel #${item.mata_pelajaran_id}`}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant="outline">
                                                        {item.kelas?.unit?.jenjang ?? '—'}
                                                    </Badge>
                                                    <span className="text-sm">
                                                        {item.kelas?.nama_kelas ?? `Kelas #${item.kelas_id}`}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.tahun_ajaran_nama ?? `TA #${item.tahun_ajaran_id}`}
                                            </TableCell>
                                            <TableCell className="text-xs text-muted-foreground">
                                                {item.keterangan ?? '—'}
                                            </TableCell>
                                            {abilities.can_manage && (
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
        </AppLayout>
    );
}
