import { Head, Link, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowRight, Building2, Clock, Database, FileUser, UserCheck, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';
import type { SharedPageProps } from '@/types/hris';

interface ExpiringContractItem {
    id: number;
    pegawai_id: number;
    rujukan_master_id: number;
    nama_pegawai: string;
    jenjang_kode: string;
    status_kepegawaian: string;
    nomor_sk: string;
    jenis: string;
    tanggal_berakhir: string;
    days_remaining: number;
    expiry_state: 'kadaluarsa' | 'akan_berakhir';
}

interface DashboardProps {
    stats: {
        pegawai_aktif: number;
        pegawai_arsip: number;
        pelamar_aktif: number;
        pelamar_siap_konversi: number;
        total_jenjang: number;
        total_jabatan: number;
        kontrak_akan_berakhir: number;
        mdm_driver: string;
    };
    expiringContracts: ExpiringContractItem[];
}

export default function DashboardIndex({ stats, expiringContracts }: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user;

    return (
        <AppLayout
            title="Beranda HRIS"
            description={
                user?.has_all_jenjang_access
                    ? `Ringkasan data seluruh jenjang untuk peran ${user.peran_label}.`
                    : `Ringkasan data khusus jenjang ${user?.jenjang_nama ?? '-'} untuk peran ${user?.peran_label}.`
            }
        >
            <Head title="Beranda" />

            <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Pegawai Aktif</CardTitle>
                        <Users className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.pegawai_aktif}</div>
                        <p className="text-xs text-muted-foreground">
                            {user?.can_archive ? `${stats.pegawai_arsip} data diarsipkan` : 'Data aktif di jenjang Anda'}
                        </p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Pelamar Aktif</CardTitle>
                        <FileUser className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.pelamar_aktif}</div>
                        <p className="text-xs text-muted-foreground">Menunggu proses atau hasil seleksi</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Siap Jadi Pegawai</CardTitle>
                        <UserCheck className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">{stats.pelamar_siap_konversi}</div>
                        <p className="text-xs text-muted-foreground">Pelamar berstatus Diterima (FR-10)</p>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Jenjang &amp; Jabatan</CardTitle>
                        <Building2 className="h-4 w-4 text-muted-foreground" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-2xl font-bold">
                            {stats.total_jenjang} / {stats.total_jabatan}
                        </div>
                        <p className="text-xs text-muted-foreground">Jenjang / jabatan struktural dalam kewenangan</p>
                    </CardContent>
                </Card>
            </section>

            {expiringContracts.length > 0 && (
                <Card className="border-amber-300 bg-amber-50/40">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                        <div className="space-y-1">
                            <CardTitle className="flex items-center gap-2 text-base text-amber-950">
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                                Pengingat Kontrak / SK Akan Berakhir (H-30)
                            </CardTitle>
                            <CardDescription className="text-amber-900/80">
                                Daftar pegawai aktif yang masa berlaku kontrak atau SK-nya berakhir dalam 30 hari ke
                                depan atau sudah terlewat. Segera tindak lanjuti untuk perpanjangan atau pengangkatan
                                tetap.
                            </CardDescription>
                        </div>
                        <Badge variant="destructive" className="gap-1">
                            <Clock className="h-3 w-3" />
                            {expiringContracts.length} perlu tindak lanjut
                        </Badge>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border bg-white">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Pegawai</TableHead>
                                        <TableHead>Jenjang</TableHead>
                                        <TableHead>Kontrak / SK</TableHead>
                                        <TableHead>Berakhir</TableHead>
                                        <TableHead>Keterangan</TableHead>
                                        <TableHead className="text-right">Aksi</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {expiringContracts.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-medium">
                                                <div>{item.nama_pegawai}</div>
                                                <div className="text-xs capitalize text-muted-foreground">
                                                    Status: {item.status_kepegawaian}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{item.jenjang_kode}</Badge>
                                            </TableCell>
                                            <TableCell className="text-xs">
                                                <div className="font-medium">{item.jenis}</div>
                                                <div className="font-mono text-muted-foreground">{item.nomor_sk}</div>
                                            </TableCell>
                                            <TableCell className="text-xs">{item.tanggal_berakhir}</TableCell>
                                            <TableCell>
                                                {item.expiry_state === 'kadaluarsa' ? (
                                                    <Badge variant="destructive">
                                                        Lewat {Math.abs(item.days_remaining)} hari
                                                    </Badge>
                                                ) : item.days_remaining === 0 ? (
                                                    <Badge variant="destructive">Berakhir hari ini</Badge>
                                                ) : (
                                                    <Badge className="bg-amber-500 text-white hover:bg-amber-500/90">
                                                        H-{item.days_remaining} ({item.days_remaining} hari lagi)
                                                    </Badge>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link href={`/pegawai/${item.pegawai_id}`}>
                                                        Kelola SK
                                                        <ArrowRight className="h-3.5 w-3.5" />
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            )}

            <section className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Pelamar &amp; Penerimaan</CardTitle>
                        <CardDescription>
                            Kelola status seleksi pelamar, unduh berkas persyaratan, dan konversi pelamar diterima
                            menjadi pegawai (FR-08 s.d. FR-10).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild>
                            <Link href="/pelamar">
                                Buka Data Pelamar
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Data Pegawai Operasional</CardTitle>
                        <CardDescription>
                            Kelola status kepegawaian, tanggal mulai kerja, pendidikan terakhir, dan tautan rujukan
                            Master Data (FR-11, FR-19).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button asChild>
                            <Link href="/pegawai">
                                Buka Data Pegawai
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </Button>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between text-base">
                            <span>Referensi &amp; Master Data</span>
                            <Badge variant="outline" className="gap-1">
                                <Database className="h-3 w-3" />
                                {stats.mdm_driver.toUpperCase()}
                            </Badge>
                        </CardTitle>
                        <CardDescription>
                            Lihat daftar jenjang, jabatan struktural, dan referensi pegawai hanya-baca dari Master Data
                            (FR-06, FR-07).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Button variant="outline" asChild>
                            <Link href="/referensi">
                                Buka Referensi
                                <ArrowRight className="h-4 w-4" />
                            </Link>
                        </Button>
                    </CardContent>
                </Card>
            </section>
        </AppLayout>
    );
}
