import { useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, BookOpen, Building2, Database, Layers, RefreshCw, ShieldCheck, Users } from 'lucide-react';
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
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/AppLayout';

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

type KategoriMdm = 'guru' | 'karyawan' | 'guru_dan_karyawan';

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
    roles: string[];
    kategori: KategoriMdm;
    status_kepegawaian: string;
    telepon: string;
    email: string;
    pendidikan_terakhir: string | null;
    tanggal_masuk: string;
    is_aktif: boolean;
    mapel_diampu?: string[];
}

interface ReferensiProps {
    summary: {
        driver: string;
        mdm_base_url: string;
        total_jenjang: number;
        total_jabatan: number;
        total_referensi_pegawai: number;
        total_guru: number;
        total_karyawan: number;
        total_peran_ganda: number;
        total_pegawai_operasional: number;
        belum_tertaut: number;
    };
    jenjangList: JenjangItem[];
    employees: EmployeeReference[];
    linkedMasterIds: number[];
    mapelFilterOptions: string[];
    mdmError: string | null;
    abilities: {
        can_sync_mdm: boolean;
    };
}

function kategoriLabel(kategori: KategoriMdm): string {
    if (kategori === 'guru') return 'Guru';
    if (kategori === 'guru_dan_karyawan') return 'Guru & Karyawan';
    return 'Karyawan';
}

function kategoriVariant(kategori: KategoriMdm): 'default' | 'secondary' | 'outline' {
    if (kategori === 'guru') return 'default';
    if (kategori === 'guru_dan_karyawan') return 'outline';
    return 'secondary';
}

export default function ReferensiIndex({
    summary,
    jenjangList,
    employees,
    linkedMasterIds,
    mapelFilterOptions,
    mdmError,
    abilities,
}: ReferensiProps) {
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedJenjang, setSelectedJenjang] = useState<string>('SEMUA');
    const [selectedKategori, setSelectedKategori] = useState<string>('SEMUA');
    const [selectedMapel, setSelectedMapel] = useState<string>('');
    const [openSyncDialog, setOpenSyncDialog] = useState(false);
    const [syncing, setSyncing] = useState(false);

    const linkedSet = useMemo(() => new Set(linkedMasterIds), [linkedMasterIds]);

    const filteredEmployees = useMemo(() => {
        const keyword = searchQuery.trim().toLowerCase();

        return employees.filter((employee) => {
            const jenjangKode = (employee.unit?.jenjang ?? '').toUpperCase();
            if (selectedJenjang !== 'SEMUA' && jenjangKode !== selectedJenjang) {
                return false;
            }

            if (selectedKategori === 'guru' && employee.kategori !== 'guru' && employee.kategori !== 'guru_dan_karyawan') {
                return false;
            }
            if (
                selectedKategori === 'karyawan' &&
                employee.kategori !== 'karyawan' &&
                employee.kategori !== 'guru_dan_karyawan'
            ) {
                return false;
            }
            if (selectedKategori === 'guru_dan_karyawan' && employee.kategori !== 'guru_dan_karyawan') {
                return false;
            }

            const mapelList = employee.mapel_diampu ?? [];
            if (selectedMapel !== '') {
                const matchedMapel = mapelList.some((m) => m.toLowerCase() === selectedMapel.toLowerCase());
                if (!matchedMapel) {
                    return false;
                }
            }

            if (!keyword) {
                return true;
            }

            const rolesJoined = (employee.roles ?? [employee.role]).join(' ').toLowerCase();
            const mapelJoined = mapelList.join(' ').toLowerCase();

            return (
                employee.nama.toLowerCase().includes(keyword) ||
                (employee.nip ?? '').toLowerCase().includes(keyword) ||
                (employee.unit?.nama_unit ?? '').toLowerCase().includes(keyword) ||
                employee.role.toLowerCase().includes(keyword) ||
                rolesJoined.includes(keyword) ||
                mapelJoined.includes(keyword)
            );
        });
    }, [employees, searchQuery, selectedJenjang, selectedKategori, selectedMapel]);

    const handleSyncMdm = () => {
        setSyncing(true);
        router.post(
            '/referensi/tautkan',
            { arsipkan_mock: true },
            {
                preserveScroll: true,
                onFinish: () => {
                    setSyncing(false);
                    setOpenSyncDialog(false);
                },
            }
        );
    };

    return (
        <AppLayout
            title="Sinkronisasi MDM & Referensi"
            description="Referensi jenjang & jabatan struktural (FR-06) serta pemantauan dan penautan data Guru & Karyawan dari Master Data (FR-07)."
        >
            <Head title="Sinkronisasi MDM & Referensi" />

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Gagal membaca layanan Master Data (MDM API)</AlertTitle>
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Jenjang / Unit</CardTitle>
                        <Layers className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_jenjang}</div>
                        <p className="text-xs text-muted-foreground">Dalam cakupan kewenangan</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Jabatan Struktural</CardTitle>
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_jabatan}</div>
                        <p className="text-xs text-muted-foreground">Referensi jabatan per jenjang</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">
                            Referensi Guru &amp; Karyawan
                        </CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_referensi_pegawai}</div>
                        <p className="text-xs text-muted-foreground">
                            {summary.total_guru} Guru · {summary.total_karyawan} Karyawan
                            {summary.total_peran_ganda > 0 ? ` (${summary.total_peran_ganda} peran ganda)` : ''}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Tertaut di HRIS</CardTitle>
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{summary.total_pegawai_operasional}</div>
                        <p className="text-xs text-muted-foreground">
                            {summary.belum_tertaut > 0
                                ? `${summary.belum_tertaut} referensi belum tertaut`
                                : 'Seluruh referensi aktif telah tertaut'}
                        </p>
                    </CardContent>
                </Card>
            </section>

            <Tabs defaultValue="referensi-pegawai" className="w-full">
                <TabsList className="flex h-auto flex-wrap justify-start gap-1">
                    <TabsTrigger value="referensi-pegawai">Referensi Guru &amp; Karyawan MDM</TabsTrigger>
                    <TabsTrigger value="jenjang-jabatan">Jenjang &amp; Jabatan Struktural</TabsTrigger>
                </TabsList>

                <TabsContent value="referensi-pegawai">
                    <Card>
                        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
                            <div>
                                <CardTitle>Daftar Referensi Guru &amp; Karyawan</CardTitle>
                                <CardDescription>
                                    Dibaca dari <code className="rounded bg-muted px-1">/v1/guru</code> dan{' '}
                                    <code className="rounded bg-muted px-1">/v1/karyawan</code>. Identitas dasar
                                    dikelola Master Data (hanya baca di HRIS).
                                </CardDescription>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <Badge variant="outline" className="gap-1.5">
                                    <Database className="h-3.5 w-3.5" />
                                    Sumber: {summary.driver.toUpperCase()}
                                </Badge>

                                <Button size="sm" variant="outline" asChild>
                                    <Link href="/plotting-guru">
                                        <BookOpen className="h-3.5 w-3.5" />
                                        Buka Plotting Guru
                                    </Link>
                                </Button>

                                {abilities.can_sync_mdm && (
                                    <Dialog open={openSyncDialog} onOpenChange={setOpenSyncDialog}>
                                        <DialogTrigger asChild>
                                            <Button size="sm" variant="default" disabled={mdmError !== null}>
                                                <RefreshCw className="h-3.5 w-3.5" />
                                                Tautkan dari Master Data
                                            </Button>
                                        </DialogTrigger>
                                        <DialogContent>
                                            <DialogHeader>
                                                <DialogTitle>Tautkan Referensi Master Data ke HRIS?</DialogTitle>
                                                <DialogDescription>
                                                    HRIS akan membaca unit, guru, dan karyawan dari Master Data secara
                                                    baca-saja (GET), lalu membuat tautan operasional baru pada tabel{' '}
                                                    <code className="rounded bg-muted px-1">pegawai</code> melalui{' '}
                                                    <code className="rounded bg-muted px-1">rujukan_master_id</code>{' '}
                                                    tanpa menyalin data identitas dan tanpa mengubah data di Master
                                                    Data. Data dummy mock lama yang tidak ada di MDM API akan
                                                    diarsipkan.
                                                </DialogDescription>
                                            </DialogHeader>
                                            <DialogFooter>
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={() => setOpenSyncDialog(false)}
                                                    disabled={syncing}
                                                >
                                                    Batal
                                                </Button>
                                                <Button type="button" onClick={handleSyncMdm} disabled={syncing}>
                                                    {syncing ? 'Menautkan...' : 'Ya, Tautkan Sekarang'}
                                                </Button>
                                            </DialogFooter>
                                        </DialogContent>
                                    </Dialog>
                                )}
                            </div>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-wrap items-center gap-3">
                                <Input
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    placeholder="Cari nama, NIP, unit, peran, atau mata pelajaran..."
                                    className="max-w-sm"
                                />

                                <NativeSelect
                                    value={selectedMapel}
                                    onChange={(e) => setSelectedMapel(e.target.value)}
                                    className="w-56"
                                >
                                    <option value="">Semua Mata Pelajaran</option>
                                    {mapelFilterOptions.map((namaMapel) => (
                                        <option key={namaMapel} value={namaMapel}>
                                            Mapel: {namaMapel}
                                        </option>
                                    ))}
                                </NativeSelect>

                                <div className="flex flex-wrap items-center gap-1.5">
                                    {[
                                        { value: 'SEMUA', label: `Semua (${employees.length})` },
                                        { value: 'guru', label: `Guru (${summary.total_guru})` },
                                        { value: 'karyawan', label: `Karyawan (${summary.total_karyawan})` },
                                        ...(summary.total_peran_ganda > 0
                                            ? [
                                                  {
                                                      value: 'guru_dan_karyawan',
                                                      label: `Peran Ganda (${summary.total_peran_ganda})`,
                                                  },
                                              ]
                                            : []),
                                    ].map((tab) => (
                                        <Button
                                            key={tab.value}
                                            type="button"
                                            size="sm"
                                            variant={selectedKategori === tab.value ? 'default' : 'outline'}
                                            onClick={() => setSelectedKategori(tab.value)}
                                        >
                                            {tab.label}
                                        </Button>
                                    ))}
                                </div>
                            </div>

                            {jenjangList.length > 1 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="mr-1 text-xs text-muted-foreground">Jenjang:</span>
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant={selectedJenjang === 'SEMUA' ? 'secondary' : 'ghost'}
                                        onClick={() => setSelectedJenjang('SEMUA')}
                                    >
                                        Semua
                                    </Button>
                                    {jenjangList.map((jenjang) => (
                                        <Button
                                            key={jenjang.id}
                                            type="button"
                                            size="sm"
                                            variant={selectedJenjang === jenjang.kode ? 'secondary' : 'ghost'}
                                            onClick={() => setSelectedJenjang(jenjang.kode)}
                                        >
                                            {jenjang.kode}
                                        </Button>
                                    ))}
                                </div>
                            )}

                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>ID Master</TableHead>
                                            <TableHead>NIP</TableHead>
                                            <TableHead>Nama Pegawai</TableHead>
                                            <TableHead>Kategori MDM</TableHead>
                                            <TableHead>Jenjang / Unit</TableHead>
                                            <TableHead>Mapel Diampu</TableHead>
                                            <TableHead>Peran MDM</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Status HRIS</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredEmployees.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                                                    Tidak ada data referensi pegawai yang cocok dengan filter ini.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            filteredEmployees.map((employee) => (
                                                <TableRow key={employee.id}>
                                                    <TableCell className="font-mono text-xs">#{employee.id}</TableCell>
                                                    <TableCell className="font-mono text-xs">{employee.nip ?? '—'}</TableCell>
                                                    <TableCell>
                                                        <div className="font-medium">{employee.nama}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {employee.email}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant={kategoriVariant(employee.kategori)}>
                                                            {kategoriLabel(employee.kategori)}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1.5">
                                                            <Badge variant="outline">
                                                                {employee.unit?.jenjang ?? '—'}
                                                            </Badge>
                                                            <span className="text-xs text-muted-foreground">
                                                                {employee.unit?.nama_unit ?? '-'}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        {employee.mapel_diampu && employee.mapel_diampu.length > 0 ? (
                                                            <div className="flex flex-wrap gap-1">
                                                                {employee.mapel_diampu.map((mapel) => (
                                                                    <Badge
                                                                        key={mapel}
                                                                        variant="secondary"
                                                                        className="text-[11px]"
                                                                    >
                                                                        {mapel}
                                                                    </Badge>
                                                                ))}
                                                            </div>
                                                        ) : (
                                                            <span className="text-xs text-muted-foreground">—</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex flex-wrap gap-1">
                                                            {(employee.roles?.length ? employee.roles : [employee.role]).map(
                                                                (roleItem) => (
                                                                    <Badge
                                                                        key={roleItem}
                                                                        variant="outline"
                                                                        className="text-[11px] capitalize"
                                                                    >
                                                                        {roleItem.replaceAll('_', ' ')}
                                                                    </Badge>
                                                                )
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="capitalize">
                                                        {employee.status_kepegawaian}
                                                    </TableCell>
                                                    <TableCell>
                                                        {linkedSet.has(employee.id) ? (
                                                            <Badge variant="default">Tertaut</Badge>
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
                                    <CardDescription>{jenjang.jabatan.length} jabatan struktural</CardDescription>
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
        </AppLayout>
    );
}
