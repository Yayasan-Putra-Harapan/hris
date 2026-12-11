import { Head, Link, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowRight,
    Award,
    BookOpen,
    Briefcase,
    Building2,
    Calculator,
    CheckCircle2,
    Clock,
    Database,
    FileText,
    FileUser,
    GraduationCap,
    History,
    ShieldCheck,
    Trophy,
    UserCheck,
    Users,
} from 'lucide-react';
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

interface JenjangDistributionItem {
    id: number;
    kode: string;
    nama: string;
    total: number;
    tetap: number;
    kontrak: number;
    honorer: number;
}

interface RecentApplicantItem {
    id: number;
    nama_pelamar: string;
    jenjang_kode: string;
    posisi: string;
    status: string;
    status_label: string;
    tanggal_daftar: string;
    sudah_jadi_pegawai: boolean;
}

interface RecentSawItem {
    id: number;
    nama_jabatan: string;
    nama_jenjang: string;
    kandidat_count: number;
    top_kandidat: string | null;
    top_vi: string | null;
    status_persetujuan: string;
    waktu: string;
}

interface DashboardProps {
    stats: {
        pegawai_aktif: number;
        pegawai_bekerja_aktif: number;
        pegawai_pengakhiran: number;
        pegawai_arsip: number;
        pelamar_aktif: number;
        pelamar_siap_konversi: number;
        total_jenjang: number;
        total_jabatan: number;
        jabatan_terisi: number;
        kontrak_akan_berakhir: number;
        pelatihan_tahun_ini: number;
        sertifikasi_berlaku: number;
        saw_total: number;
        saw_menunggu_persetujuan: number;
        mdm_driver: string;
        status_kepegawaian: {
            tetap: number;
            kontrak: number;
            honorer: number;
        };
        pelamar_pipeline: {
            terdaftar: number;
            seleksi_administrasi: number;
            wawancara: number;
            diterima: number;
            ditolak: number;
        };
    };
    jenjangDistribution: JenjangDistributionItem[];
    expiringContracts: ExpiringContractItem[];
    recentApplicants: RecentApplicantItem[];
    recentSaw: RecentSawItem[];
}

function getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat pagi';
    if (hour < 15) return 'Selamat siang';
    if (hour < 18) return 'Selamat sore';
    return 'Selamat malam';
}

function formatTodayIndonesian(): string {
    return new Intl.DateTimeFormat('id-ID', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date());
}

function applicantStatusBadge(status: string): 'default' | 'secondary' | 'outline' | 'destructive' {
    switch (status) {
        case 'diterima':
            return 'default';
        case 'ditolak':
            return 'destructive';
        case 'wawancara':
            return 'secondary';
        default:
            return 'outline';
    }
}

function sawApprovalBadge(status: string): { label: string; className: string } {
    switch (status) {
        case 'disetujui':
            return { label: 'Disetujui', className: 'border-emerald-200 bg-emerald-50 text-emerald-700' };
        case 'perlu_tinjau':
            return { label: 'Perlu Tinjau', className: 'border-rose-200 bg-rose-50 text-rose-700' };
        default:
            return { label: 'Menunggu Persetujuan', className: 'border-amber-200 bg-amber-50 text-amber-800' };
    }
}

export default function DashboardIndex({
    stats,
    jenjangDistribution,
    expiringContracts,
    recentApplicants,
    recentSaw,
}: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const user = auth.user;

    const totalWorking = Math.max(stats.pegawai_bekerja_aktif, 1);
    const maxJenjangCount = Math.max(...jenjangDistribution.map((j) => j.total), 1);
    const totalPipeline = Math.max(stats.pelamar_aktif, 1);

    const statusBreakdown = [
        {
            label: 'Pegawai Tetap',
            count: stats.status_kepegawaian.tetap,
            color: 'bg-sky-600',
            dot: 'bg-sky-600',
        },
        {
            label: 'Pegawai Kontrak',
            count: stats.status_kepegawaian.kontrak,
            color: 'bg-amber-500',
            dot: 'bg-amber-500',
        },
        {
            label: 'Pegawai Honorer',
            count: stats.status_kepegawaian.honorer,
            color: 'bg-slate-400',
            dot: 'bg-slate-400',
        },
    ];

    const pipelineStages = [
        { label: 'Terdaftar', count: stats.pelamar_pipeline.terdaftar, color: 'bg-slate-400' },
        { label: 'Seleksi Administrasi', count: stats.pelamar_pipeline.seleksi_administrasi, color: 'bg-sky-500' },
        { label: 'Wawancara', count: stats.pelamar_pipeline.wawancara, color: 'bg-indigo-500' },
        { label: 'Diterima', count: stats.pelamar_pipeline.diterima, color: 'bg-emerald-600' },
        { label: 'Ditolak', count: stats.pelamar_pipeline.ditolak, color: 'bg-rose-400' },
    ];

    const quickModules = [
        {
            href: '/kontrak-sk',
            title: 'Kontrak & SK',
            subtitle: 'Masa berlaku & arsip SK',
            icon: FileText,
            tone: 'bg-sky-50 text-sky-700',
        },
        {
            href: '/jabatan',
            title: 'Jabatan Struktural',
            subtitle: `${stats.jabatan_terisi}/${stats.total_jabatan} terisi`,
            icon: Briefcase,
            tone: 'bg-indigo-50 text-indigo-700',
        },
        {
            href: '/plotting-guru',
            title: 'Plotting Guru',
            subtitle: 'Pengampu mata pelajaran',
            icon: BookOpen,
            tone: 'bg-emerald-50 text-emerald-700',
        },
        {
            href: '/pelatihan',
            title: 'Pelatihan & Target',
            subtitle: `${stats.pelatihan_tahun_ini} selesai tahun ini`,
            icon: GraduationCap,
            tone: 'bg-violet-50 text-violet-700',
        },
        {
            href: '/sertifikasi',
            title: 'Sertifikasi',
            subtitle: `${stats.sertifikasi_berlaku} sertifikat berlaku`,
            icon: Award,
            tone: 'bg-amber-50 text-amber-700',
        },
        {
            href: '/referensi',
            title: 'Sinkronisasi MDM',
            subtitle: `Mode ${stats.mdm_driver.toUpperCase()}`,
            icon: Database,
            tone: 'bg-slate-100 text-slate-700',
        },
    ];

    return (
        <AppLayout>
            <Head title="Beranda — HRIS Putra Harapan" />

            {/* Executive Welcome Banner */}
            <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 p-6 text-white shadow-sm">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-20 right-0 h-56 w-56 rounded-full bg-sky-500/20 blur-3xl"
                />
                <div className="relative flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
                    <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-sky-200/90">
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-sky-400/30 bg-sky-500/15 px-2.5 py-0.5 font-medium text-sky-200">
                                <ShieldCheck className="h-3.5 w-3.5" />
                                {user?.peran_label ?? 'Pengguna Internal'}
                            </span>
                            <span>·</span>
                            <span>
                                {user?.has_all_jenjang_access
                                    ? `Cakupan Seluruh Jenjang (${stats.total_jenjang} unit)`
                                    : `Unit ${user?.jenjang_nama ?? '-'}`}
                            </span>
                            <span className="hidden sm:inline">·</span>
                            <span className="hidden text-slate-300 sm:inline">{formatTodayIndonesian()}</span>
                        </div>

                        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                            {getGreeting()}, {user?.name ?? 'Pengelola SDM'}
                        </h1>
                        <p className="max-w-2xl text-sm text-slate-300">
                            Pantau kondisi kepegawaian, rekrutmen pelamar, masa berlaku kontrak, dan rekomendasi
                            promosi jabatan dalam satu tampilan ringkas.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                        <Button className="bg-white font-medium text-slate-900 hover:bg-sky-50" size="sm" asChild>
                            <Link href="/pegawai">
                                <Users className="h-4 w-4 text-sky-700" />
                                Kelola Pegawai
                            </Link>
                        </Button>
                        <Button
                            variant="outline"
                            size="sm"
                            className="border-white/20 bg-white/10 text-white hover:bg-white/20 hover:text-white"
                            asChild
                        >
                            <Link href="/pelamar">
                                <FileUser className="h-4 w-4" />
                                Seleksi Pelamar
                            </Link>
                        </Button>
                        {user?.can_run_saw && (
                            <Button
                                variant="outline"
                                size="sm"
                                className="border-sky-400/30 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30 hover:text-white"
                                asChild
                            >
                                <Link href="/rekomendasi">
                                    <Calculator className="h-4 w-4" />
                                    Hitung SAW
                                </Link>
                            </Button>
                        )}
                        {user?.can_approve_saw && stats.saw_menunggu_persetujuan > 0 && (
                            <Button
                                size="sm"
                                className="bg-amber-500 font-medium text-slate-950 hover:bg-amber-400"
                                asChild
                            >
                                <Link href="/riwayat-saw">
                                    <Trophy className="h-4 w-4" />
                                    {stats.saw_menunggu_persetujuan} SAW Menunggu Persetujuan
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>
            </section>

            {/* Primary KPI Cards */}
            <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <Card className="border-slate-200/90 shadow-2xs">
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">Pegawai Aktif Bekerja</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl font-bold tracking-tight text-slate-900">
                                        {stats.pegawai_bekerja_aktif}
                                    </span>
                                    <span className="text-xs text-muted-foreground">orang</span>
                                </div>
                            </div>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-700 ring-1 ring-sky-200/60">
                                <Users className="h-5 w-5" />
                            </div>
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t pt-2.5 text-xs text-muted-foreground">
                            <span>{stats.pegawai_pengakhiran} nonaktif/berhenti</span>
                            {user?.can_archive && (
                                <>
                                    <span>·</span>
                                    <span>{stats.pegawai_arsip} arsip</span>
                                </>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/90 shadow-2xs">
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">Pelamar &amp; Rekrutmen</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl font-bold tracking-tight text-slate-900">
                                        {stats.pelamar_aktif}
                                    </span>
                                    <span className="text-xs text-muted-foreground">berkas aktif</span>
                                </div>
                            </div>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/60">
                                <FileUser className="h-5 w-5" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
                            <span className="text-muted-foreground">Siap diangkat jadi pegawai:</span>
                            <Badge variant={stats.pelamar_siap_konversi > 0 ? 'default' : 'secondary'} className="h-5">
                                {stats.pelamar_siap_konversi}
                            </Badge>
                        </div>
                    </CardContent>
                </Card>

                <Card
                    className={
                        stats.kontrak_akan_berakhir > 0
                            ? 'border-amber-300 bg-amber-50/30 shadow-2xs'
                            : 'border-slate-200/90 shadow-2xs'
                    }
                >
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">Pengingat Kontrak (H-30)</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl font-bold tracking-tight text-slate-900">
                                        {stats.kontrak_akan_berakhir}
                                    </span>
                                    <span className="text-xs text-muted-foreground">kontrak</span>
                                </div>
                            </div>
                            <div
                                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${
                                    stats.kontrak_akan_berakhir > 0
                                        ? 'bg-amber-100 text-amber-700 ring-amber-300/70'
                                        : 'bg-emerald-50 text-emerald-700 ring-emerald-200/70'
                                }`}
                            >
                                {stats.kontrak_akan_berakhir > 0 ? (
                                    <AlertTriangle className="h-5 w-5" />
                                ) : (
                                    <CheckCircle2 className="h-5 w-5" />
                                )}
                            </div>
                        </div>
                        <div className="mt-3 border-t pt-2.5 text-xs">
                            {stats.kontrak_akan_berakhir > 0 ? (
                                <span className="font-medium text-amber-800">
                                    Perlu tindak lanjut perpanjangan / pengangkatan
                                </span>
                            ) : (
                                <span className="text-emerald-700">Seluruh masa kontrak dalam kondisi aman</span>
                            )}
                        </div>
                    </CardContent>
                </Card>

                <Card className="border-slate-200/90 shadow-2xs">
                    <CardContent className="p-5">
                        <div className="flex items-start justify-between gap-3">
                            <div className="space-y-1">
                                <p className="text-xs font-medium text-muted-foreground">Jabatan &amp; Promosi SAW</p>
                                <div className="flex items-baseline gap-2">
                                    <span className="text-3xl font-bold tracking-tight text-slate-900">
                                        {stats.jabatan_terisi}
                                        <span className="text-lg font-medium text-muted-foreground">
                                            /{stats.total_jabatan}
                                        </span>
                                    </span>
                                    <span className="text-xs text-muted-foreground">terisi</span>
                                </div>
                            </div>
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/60">
                                <Building2 className="h-5 w-5" />
                            </div>
                        </div>
                        <div className="mt-3 flex items-center justify-between border-t pt-2.5 text-xs">
                            <span className="text-muted-foreground">Riwayat SAW: {stats.saw_total}</span>
                            {stats.saw_menunggu_persetujuan > 0 ? (
                                <Badge variant="outline" className="h-5 border-amber-300 bg-amber-50 text-amber-800">
                                    {stats.saw_menunggu_persetujuan} menunggu
                                </Badge>
                            ) : (
                                <span className="text-muted-foreground">{stats.total_jenjang} unit aktif</span>
                            )}
                        </div>
                    </CardContent>
                </Card>
            </section>

            {/* H-30 Contract Expiry Alert Table (shown prominently when needed) */}
            {expiringContracts.length > 0 && (
                <Card className="border-amber-300 bg-amber-50/40 shadow-2xs">
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                        <div className="space-y-1">
                            <CardTitle className="flex items-center gap-2 text-base text-amber-950">
                                <AlertTriangle className="h-4 w-4 text-amber-600" />
                                Pengingat Kontrak / SK Akan Berakhir (H-30)
                            </CardTitle>
                            <CardDescription className="text-amber-900/80">
                                Pegawai aktif yang masa kontraknya berakhir dalam 30 hari ke depan atau telah lewat.
                                Segera tindak lanjuti untuk perpanjangan atau pengangkatan tetap.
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
                                        <TableHead>Status Waktu</TableHead>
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

            {/* Analytics Row: Sebaran Pegawai & Komposisi vs Pipeline Pelamar */}
            <section className="grid gap-5 lg:grid-cols-12">
                {/* Left: Distribusi Unit & Komposisi Status */}
                <div className="space-y-5 lg:col-span-7">
                    <Card className="border-slate-200/90 shadow-2xs">
                        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                            <div>
                                <CardTitle className="text-base">Sebaran Pegawai per Unit Pendidikan</CardTitle>
                                <CardDescription>
                                    Distribusi pegawai aktif berdasarkan status Tetap, Kontrak, dan Honorer.
                                </CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" className="text-xs" asChild>
                                <Link href="/pegawai">
                                    Lihat Semua
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground">
                                {statusBreakdown.map((item) => (
                                    <div key={item.label} className="flex items-center gap-1.5">
                                        <span className={`h-2.5 w-2.5 rounded-full ${item.dot}`} />
                                        <span>{item.label}</span>
                                        <span className="font-semibold text-foreground">({item.count})</span>
                                    </div>
                                ))}
                            </div>

                            <div className="space-y-3">
                                {jenjangDistribution.map((unit) => {
                                    const widthPct = Math.round((unit.total / maxJenjangCount) * 100);
                                    const tetapPct = unit.total > 0 ? (unit.tetap / unit.total) * 100 : 0;
                                    const kontrakPct = unit.total > 0 ? (unit.kontrak / unit.total) * 100 : 0;
                                    const honorerPct = unit.total > 0 ? (unit.honorer / unit.total) * 100 : 0;

                                    return (
                                        <div key={unit.id} className="space-y-1">
                                            <div className="flex items-center justify-between text-xs">
                                                <div className="flex items-center gap-2">
                                                    <Badge variant="outline" className="h-5 px-1.5 font-semibold">
                                                        {unit.kode}
                                                    </Badge>
                                                    <span className="text-slate-700">{unit.nama}</span>
                                                </div>
                                                <span className="font-semibold text-slate-900">
                                                    {unit.total} pegawai
                                                </span>
                                            </div>
                                            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                                                {unit.total > 0 && (
                                                    <div
                                                        className="flex h-full overflow-hidden rounded-full transition-all"
                                                        style={{ width: `${Math.max(widthPct, 6)}%` }}
                                                    >
                                                        {tetapPct > 0 && (
                                                            <div
                                                                className="bg-sky-600"
                                                                style={{ width: `${tetapPct}%` }}
                                                                title={`Tetap: ${unit.tetap}`}
                                                            />
                                                        )}
                                                        {kontrakPct > 0 && (
                                                            <div
                                                                className="bg-amber-500"
                                                                style={{ width: `${kontrakPct}%` }}
                                                                title={`Kontrak: ${unit.kontrak}`}
                                                            />
                                                        )}
                                                        {honorerPct > 0 && (
                                                            <div
                                                                className="bg-slate-400"
                                                                style={{ width: `${honorerPct}%` }}
                                                                title={`Honorer: ${unit.honorer}`}
                                                            />
                                                        )}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </CardContent>
                    </Card>

                    {/* Komposisi Status & Pengembangan Kompetensi */}
                    <div className="grid gap-4 sm:grid-cols-3">
                        {statusBreakdown.map((item) => {
                            const pct =
                                stats.pegawai_bekerja_aktif > 0
                                    ? Math.round((item.count / totalWorking) * 100)
                                    : 0;
                            return (
                                <Card key={item.label} className="border-slate-200/90 shadow-2xs">
                                    <CardContent className="space-y-2 p-4">
                                        <div className="flex items-center justify-between text-xs text-muted-foreground">
                                            <span>{item.label}</span>
                                            <span className="font-semibold text-slate-900">{pct}%</span>
                                        </div>
                                        <div className="text-2xl font-bold text-slate-900">{item.count}</div>
                                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className={`h-full rounded-full ${item.color}`}
                                                style={{ width: `${pct}%` }}
                                            />
                                        </div>
                                    </CardContent>
                                </Card>
                            );
                        })}
                    </div>
                </div>

                {/* Right: Pipeline Rekrutmen & Pelamar Terbaru */}
                <div className="space-y-5 lg:col-span-5">
                    <Card className="border-slate-200/90 shadow-2xs">
                        <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                            <div>
                                <CardTitle className="text-base">Alur Seleksi Pelamar</CardTitle>
                                <CardDescription>Status pelamar aktif per tahapan seleksi.</CardDescription>
                            </div>
                            <Button variant="ghost" size="sm" className="text-xs" asChild>
                                <Link href="/pelamar">
                                    Kelola
                                    <ArrowRight className="h-3.5 w-3.5" />
                                </Link>
                            </Button>
                        </CardHeader>
                        <CardContent className="space-y-2.5">
                            {pipelineStages.map((stage) => {
                                const pct = stats.pelamar_aktif > 0 ? Math.round((stage.count / totalPipeline) * 100) : 0;
                                return (
                                    <div key={stage.label} className="space-y-1">
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-slate-600">{stage.label}</span>
                                            <span className="font-semibold text-slate-900">
                                                {stage.count} <span className="font-normal text-slate-400">({pct}%)</span>
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                                            <div
                                                className={`h-full rounded-full ${stage.color}`}
                                                style={{ width: `${stage.count > 0 ? Math.max(pct, 4) : 0}%` }}
                                            />
                                        </div>
                                    </div>
                                );
                            })}
                        </CardContent>
                    </Card>

                    <Card className="border-slate-200/90 shadow-2xs">
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">Pelamar Terbaru</CardTitle>
                            <CardDescription>5 pendaftaran terbaru dalam cakupan kewenangan Anda.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            {recentApplicants.length === 0 ? (
                                <p className="py-4 text-center text-xs text-muted-foreground">
                                    Belum ada pendaftaran pelamar aktif saat ini.
                                </p>
                            ) : (
                                <ul className="divide-y">
                                    {recentApplicants.map((applicant) => (
                                        <li
                                            key={applicant.id}
                                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                        >
                                            <div className="min-w-0">
                                                <Link
                                                    href={`/pelamar/${applicant.id}`}
                                                    className="block truncate text-sm font-medium text-slate-900 hover:text-sky-700 hover:underline"
                                                >
                                                    {applicant.nama_pelamar}
                                                </Link>
                                                <p className="truncate text-xs text-muted-foreground">
                                                    {applicant.jenjang_kode} · {applicant.posisi} ·{' '}
                                                    {applicant.tanggal_daftar}
                                                </p>
                                            </div>
                                            <div className="flex shrink-0 items-center gap-1.5">
                                                {applicant.sudah_jadi_pegawai ? (
                                                    <Badge className="gap-1 bg-emerald-600 text-[11px] hover:bg-emerald-600">
                                                        <UserCheck className="h-3 w-3" />
                                                        Pegawai
                                                    </Badge>
                                                ) : (
                                                    <Badge
                                                        variant={applicantStatusBadge(applicant.status)}
                                                        className="text-[11px]"
                                                    >
                                                        {applicant.status_label}
                                                    </Badge>
                                                )}
                                            </div>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </section>

            {/* Bottom Row: Riwayat SAW Terbaru & Pintasan Modul Operasional */}
            <section className="grid gap-5 lg:grid-cols-12">
                <Card className="border-slate-200/90 shadow-2xs lg:col-span-7">
                    <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
                        <div>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <History className="h-4 w-4 text-sky-700" />
                                Rekomendasi Promosi SAW Terbaru
                            </CardTitle>
                            <CardDescription>
                                Salinan tetap hasil pemeringkatan terakhir beserta status persetujuan Pimpinan.
                            </CardDescription>
                        </div>
                        <Button variant="ghost" size="sm" className="text-xs" asChild>
                            <Link href="/riwayat-saw">
                                Semua Riwayat
                                <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        {recentSaw.length === 0 ? (
                            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed py-8 text-center">
                                <Calculator className="h-7 w-7 text-slate-300" />
                                <p className="mt-2 text-sm font-medium text-slate-700">
                                    Belum ada riwayat perhitungan SAW
                                </p>
                                <p className="mt-0.5 text-xs text-muted-foreground">
                                    Hasil perhitungan rekomendasi promosi yang dijalankan akan tampil di sini.
                                </p>
                                {user?.can_run_saw && (
                                    <Button size="sm" variant="outline" className="mt-3" asChild>
                                        <Link href="/rekomendasi">Mulai Perhitungan SAW</Link>
                                    </Button>
                                )}
                            </div>
                        ) : (
                            <div className="space-y-2.5">
                                {recentSaw.map((item) => {
                                    const approval = sawApprovalBadge(item.status_persetujuan);
                                    return (
                                        <Link
                                            key={item.id}
                                            href={`/riwayat-saw/${item.id}`}
                                            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 p-3.5 transition-colors hover:border-sky-300 hover:bg-sky-50/30"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <Badge variant="outline" className="text-[11px]">
                                                        {item.nama_jenjang}
                                                    </Badge>
                                                    <span className="text-sm font-semibold text-slate-900">
                                                        {item.nama_jabatan}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-muted-foreground">
                                                    {item.top_kandidat ? (
                                                        <>
                                                            Peringkat 1:{' '}
                                                            <span className="font-medium text-slate-700">
                                                                {item.top_kandidat}
                                                            </span>{' '}
                                                            (Vi {item.top_vi}) · {item.kandidat_count} kandidat
                                                        </>
                                                    ) : (
                                                        `${item.kandidat_count} kandidat`
                                                    )}{' '}
                                                    · {item.waktu}
                                                </p>
                                            </div>
                                            <span
                                                className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${approval.className}`}
                                            >
                                                {approval.label}
                                            </span>
                                        </Link>
                                    );
                                })}
                            </div>
                        )}
                    </CardContent>
                </Card>

                <Card className="border-slate-200/90 shadow-2xs lg:col-span-5">
                    <CardHeader className="pb-3">
                        <CardTitle className="text-base">Pintasan Modul Operasional</CardTitle>
                        <CardDescription>Akses cepat fitur harian SDM dan integrasi Master Data.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-2 gap-2.5">
                            {quickModules.map((mod) => {
                                const Icon = mod.icon;
                                return (
                                    <Link
                                        key={mod.href}
                                        href={mod.href}
                                        className="group flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-3.5 transition-all hover:border-sky-300 hover:shadow-xs"
                                    >
                                        <div
                                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg ${mod.tone}`}
                                        >
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="mt-3">
                                            <p className="text-sm font-semibold text-slate-900 group-hover:text-sky-700">
                                                {mod.title}
                                            </p>
                                            <p className="text-[11px] text-muted-foreground">{mod.subtitle}</p>
                                        </div>
                                    </Link>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            </section>
        </AppLayout>
    );
}
