import { useMemo, useState } from 'react';
import { Head } from '@inertiajs/react';
import { AlertTriangle, Building2, Database, Layers, ShieldCheck, Users } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

interface JabatanItem {
    id: number;
    nama: string;
    is_kepala_sekolah: boolean;
    aktif: boolean;
}

interface JenjangItem {
    id: number;
    kode: string;
    nama: string;
    mdm_unit_id: number | null;
    aktif: boolean;
    jabatan: JabatanItem[];
}

interface UnitReference {
    id: number;
    kode_unit: string;
    nama_unit: string;
    jenjang: string;
}

interface EmployeeReference {
    id: number;
    nip: string | null;
    nuptk: string | null;
    nik: string;
    nama: string;
    jenis_kelamin: string;
    unit_id: number;
    unit: UnitReference | null;
    role: string;
    status_kepegawaian: string;
    telepon: string;
    email: string;
    pendidikan_terakhir: string | null;
    tanggal_masuk: string;
    is_aktif: boolean;
}

interface CycleZeroProps {
    summary: {
        driver: string;
        mdm_base_url: string;
        total_jenjang: number;
        total_jabatan: number;
        total_referensi_pegawai: number;
        total_pegawai_operasional: number;
    };
    jenjangList: JenjangItem[];
    employees: EmployeeReference[];
    linkedMasterIds: number[];
    mdmError: string | null;
}

export default function CycleZeroIndex({
    summary,
    jenjangList,
    employees,
    linkedMasterIds,
    mdmError,
}: CycleZeroProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedJenjang, setSelectedJenjang] = useState<string>('SEMUA');

    const linkedSet = useMemo(() => new Set(linkedMasterIds), [linkedMasterIds]);

    const filteredEmployees = useMemo(() => {
        const keyword = searchQuery.trim().toLowerCase();

        return employees.filter((employee) => {
            const jenjangKode = (employee.unit?.jenjang ?? '').toUpperCase();
            if (selectedJenjang !== 'SEMUA' && jenjangKode !== selectedJenjang) {
                return false;
            }

            if (!keyword) {
                return true;
            }

            return (
                employee.nama.toLowerCase().includes(keyword) ||
                (employee.nip ?? '').toLowerCase().includes(keyword) ||
                (employee.unit?.nama_unit ?? '').toLowerCase().includes(keyword) ||
                employee.role.toLowerCase().includes(keyword)
            );
        });
    }, [employees, searchQuery, selectedJenjang]);

    return (
        <>
            <Head title="Siklus 0 — Persiapan & Referensi Awal" />

            <div className="min-h-screen bg-background">
                <header className="border-b bg-card">
                    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-4">
                        <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="text-xl font-semibold tracking-tight text-foreground">
                                    HRIS Yayasan Pendidikan Putra Harapan
                                </h1>
                                <Badge variant="secondary">Siklus 0: Persiapan</Badge>
                            </div>
                            <p className="text-sm text-muted-foreground">
                                Kerangka proyek, referensi jenjang &amp; jabatan (FR-06), serta lapisan penghubung Master Data hanya-baca (FR-07).
                            </p>
                        </div>

                        <div className="flex items-center gap-2">
                            <Badge variant={summary.driver === 'api' ? 'default' : 'outline'} className="gap-1.5 px-3 py-1">
                                <Database className="h-3.5 w-3.5" />
                                Driver Master Data: {summary.driver.toUpperCase()}
                            </Badge>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-7xl space-y-6 px-6 py-6">
                    {mdmError && (
                        <Alert variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertTitle>Gagal membaca layanan Master Data (MDM API)</AlertTitle>
                            <AlertDescription>
                                {mdmError}. Untuk pengembangan lokal tanpa koneksi atau token MDM, atur{' '}
                                <code className="rounded bg-muted px-1 py-0.5 text-xs">MDM_DRIVER=mock</code> pada berkas{' '}
                                <code className="rounded bg-muted px-1 py-0.5 text-xs">.env</code>.
                            </AlertDescription>
                        </Alert>
                    )}

                    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Referensi Jenjang
                                </CardTitle>
                                <Layers className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{summary.total_jenjang}</div>
                                <p className="text-xs text-muted-foreground">Selaras enum unit MDM (FR-06)</p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Jabatan Struktural
                                </CardTitle>
                                <Building2 className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{summary.total_jabatan}</div>
                                <p className="text-xs text-muted-foreground">Jabatan contoh per jenjang</p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Referensi Pegawai (MDM)
                                </CardTitle>
                                <Users className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{summary.total_referensi_pegawai}</div>
                                <p className="text-xs text-muted-foreground">
                                    Dibaca hanya-baca via adapter ({summary.driver})
                                </p>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                                <CardTitle className="text-sm font-medium text-muted-foreground">
                                    Pegawai Operasional HRIS
                                </CardTitle>
                                <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                            </CardHeader>
                            <CardContent>
                                <div className="text-2xl font-bold">{summary.total_pegawai_operasional}</div>
                                <p className="text-xs text-muted-foreground">
                                    Tertaut lewat kolom tunggal rujukan_master_id
                                </p>
                            </CardContent>
                        </Card>
                    </section>

                    <Tabs defaultValue="referensi-pegawai" className="w-full">
                        <TabsList>
                            <TabsTrigger value="referensi-pegawai">
                                Referensi Pegawai (FR-07)
                            </TabsTrigger>
                            <TabsTrigger value="jenjang-jabatan">
                                Jenjang &amp; Jabatan Struktural (FR-06)
                            </TabsTrigger>
                        </TabsList>

                        <TabsContent value="referensi-pegawai">
                            <Card>
                                <CardHeader>
                                    <CardTitle>Daftar Referensi Pegawai (Hanya Baca)</CardTitle>
                                    <CardDescription>
                                        Data identitas dasar, unit, dan peran dibaca melalui antarmuka{' '}
                                        <code className="rounded bg-muted px-1 py-0.5 text-xs">
                                            EmployeeReferenceReader
                                        </code>{' '}
                                        tanpa menyalin identitas dasar ke basis data HRIS dan tanpa operasi ubah ke Master Data.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    <div className="flex flex-wrap items-center gap-3">
                                        <Input
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                            placeholder="Cari nama, NIP, unit, atau peran..."
                                            className="max-w-sm"
                                        />
                                        <div className="flex flex-wrap items-center gap-1.5">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant={selectedJenjang === 'SEMUA' ? 'default' : 'outline'}
                                                onClick={() => setSelectedJenjang('SEMUA')}
                                            >
                                                Semua Jenjang
                                            </Button>
                                            {jenjangList.map((jenjang) => (
                                                <Button
                                                    key={jenjang.id}
                                                    type="button"
                                                    size="sm"
                                                    variant={selectedJenjang === jenjang.kode ? 'default' : 'outline'}
                                                    onClick={() => setSelectedJenjang(jenjang.kode)}
                                                >
                                                    {jenjang.kode}
                                                </Button>
                                            ))}
                                        </div>
                                    </div>

                                    <div className="rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>ID Master</TableHead>
                                                    <TableHead>NIP</TableHead>
                                                    <TableHead>Nama Pegawai</TableHead>
                                                    <TableHead>Jenjang / Unit</TableHead>
                                                    <TableHead>Peran MDM</TableHead>
                                                    <TableHead>Status</TableHead>
                                                    <TableHead>Pendidikan</TableHead>
                                                    <TableHead>Rujukan HRIS</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredEmployees.length === 0 ? (
                                                    <TableRow>
                                                        <TableCell
                                                            colSpan={8}
                                                            className="py-8 text-center text-muted-foreground"
                                                        >
                                                            Tidak ada data referensi pegawai yang sesuai penyaringan.
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    filteredEmployees.map((employee) => (
                                                        <TableRow key={employee.id}>
                                                            <TableCell className="font-mono text-xs">
                                                                #{employee.id}
                                                            </TableCell>
                                                            <TableCell className="font-mono text-xs">
                                                                {employee.nip ?? '—'}
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="font-medium">{employee.nama}</div>
                                                                <div className="text-xs text-muted-foreground">
                                                                    {employee.email}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell>
                                                                <div className="flex items-center gap-1.5">
                                                                    <Badge variant="outline">
                                                                        {employee.unit?.jenjang ?? '—'}
                                                                    </Badge>
                                                                    <span className="text-xs text-muted-foreground">
                                                                        {employee.unit?.nama_unit ?? 'Unit tidak tersedia'}
                                                                    </span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className="capitalize">
                                                                {employee.role.replaceAll('_', ' ')}
                                                            </TableCell>
                                                            <TableCell className="capitalize">
                                                                {employee.status_kepegawaian}
                                                            </TableCell>
                                                            <TableCell>{employee.pendidikan_terakhir ?? '—'}</TableCell>
                                                            <TableCell>
                                                                {linkedSet.has(employee.id) ? (
                                                                    <Badge variant="default">Terhubung</Badge>
                                                                ) : (
                                                                    <Badge variant="secondary">Belum tertaut</Badge>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))
                                                )}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        <TabsContent value="jenjang-jabatan">
                            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                                {jenjangList.map((jenjang) => (
                                    <Card key={jenjang.id}>
                                        <CardHeader className="pb-3">
                                            <div className="flex items-center justify-between gap-2">
                                                <CardTitle className="text-base">{jenjang.nama}</CardTitle>
                                                <Badge variant="outline">{jenjang.kode}</Badge>
                                            </div>
                                            <CardDescription>
                                                {jenjang.jabatan.length} jabatan struktural terdaftar
                                            </CardDescription>
                                        </CardHeader>
                                        <CardContent>
                                            <ul className="space-y-2 text-sm">
                                                {jenjang.jabatan.map((jabatan) => (
                                                    <li
                                                        key={jabatan.id}
                                                        className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2"
                                                    >
                                                        <span>{jabatan.nama}</span>
                                                        <Badge
                                                            variant={jabatan.is_kepala_sekolah ? 'default' : 'secondary'}
                                                            className="shrink-0 text-[11px]"
                                                        >
                                                            {jabatan.is_kepala_sekolah
                                                                ? 'Promosi Kepsek'
                                                                : 'Struktural Jenjang'}
                                                        </Badge>
                                                    </li>
                                                ))}
                                            </ul>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>
                        </TabsContent>
                    </Tabs>

                    <footer className="rounded-lg border bg-card px-4 py-3 text-xs text-muted-foreground">
                        <strong>Status Pengembangan:</strong> Siklus 0 (Persiapan) sesuai PRD v1.0. Modul autentikasi,
                        hak akses per jenjang, pendaftaran pelamar, riwayat kepegawaian, dan rekomendasi SAW akan
                        dibangun bertahap pada Siklus 1 sampai Siklus 3 setelah umpan balik tiap siklus.
                    </footer>
                </main>
            </div>
        </>
    );
}
