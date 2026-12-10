import { useState } from 'react';
import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Award,
    Briefcase,
    Building2,
    Calculator,
    CheckCircle2,
    ChevronDown,
    ClipboardList,
    FileCheck2,
    FileUser,
    HelpCircle,
    KeyRound,
    LayoutDashboard,
    LogIn,
    Network,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { JenjangOption, SharedPageProps } from '@/types/hris';

interface LandingProps {
    ssoEnabled?: boolean;
    ssoBaseUrl?: string;
    jenjangList: JenjangOption[];
}

const FEATURES = [
    {
        icon: FileUser,
        accent: 'bg-sky-50 text-sky-700 ring-sky-200/70',
        title: 'Rekrutmen & Seleksi Pelamar',
        description:
            'Pendaftaran calon guru dan karyawan langsung tanpa akun, dilengkapi tahapan seleksi administrasi, wawancara, hingga pengangkatan pegawai.',
    },
    {
        icon: Network,
        accent: 'bg-indigo-50 text-indigo-700 ring-indigo-200/70',
        title: 'Integrasi MDM & Portal SSO',
        description:
            'Data rujukan guru, karyawan, dan plotting pengampu terhubung ke Master Data Yayasan dengan autentikasi terpusat melalui SSO.',
    },
    {
        icon: Briefcase,
        accent: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
        title: 'Operasional & Histori SDM',
        description:
            'Pengelolaan kontrak & SK dengan pengingat masa berakhir H-30, jabatan struktural, mutasi, pelatihan, sertifikasi, dan kedisiplinan.',
    },
    {
        icon: Calculator,
        accent: 'bg-amber-50 text-amber-700 ring-amber-200/70',
        title: 'Rekomendasi Promosi SAW',
        description:
            'Pemeringkatan kandidat jabatan secara objektif dengan metode Simple Additive Weighting, arsip snapshot permanen, dan persetujuan Pimpinan.',
    },
] as const;

const RECRUITMENT_STEPS = [
    {
        step: '01',
        title: 'Isi Formulir Online',
        description: 'Pelamar mengisi biodata, pendidikan terakhir, posisi yang dituju, dan jenjang pilihan tanpa perlu membuat akun.',
    },
    {
        step: '02',
        title: 'Seleksi Administrasi',
        description: 'Tim SDM Yayasan dan Kepala Sekolah jenjang terkait meninjau kelengkapan berkas serta kesesuaian kualifikasi.',
    },
    {
        step: '03',
        title: 'Tahap Wawancara',
        description: 'Kandidat terpilih dihubungi melalui surel atau telepon untuk mengikuti wawancara dan penilaian kompetensi.',
    },
    {
        step: '04',
        title: 'Pengangkatan Pegawai',
        description: 'Pelamar yang diterima resmi ditetapkan status kepegawaiannya dan tercatat terintegrasi ke sistem HRIS & Master Data.',
    },
] as const;

const INTERNAL_ROLES = [
    { name: 'Admin', scope: 'Pengelolaan penuh, manajemen pengguna & audit log' },
    { name: 'Pimpinan Yayasan', scope: 'Pemantauan seluruh jenjang & persetujuan hasil SAW' },
    { name: 'SDM Yayasan', scope: 'Operasional SDM lintas jenjang & perhitungan SAW' },
    { name: 'SDM / Kepsek per Jenjang', scope: 'Pengelolaan kepegawaian & seleksi khusus jenjangnya' },
] as const;

const FAQ_ITEMS = [
    {
        category: 'Pelamar',
        question: 'Apakah calon guru atau karyawan perlu membuat akun untuk melamar?',
        answer: 'Tidak perlu. Pelamar dapat langsung mengisi formulir pendaftaran daring melalui tombol Daftar Pelamar tanpa harus membuat akun atau login terlebih dahulu.',
    },
    {
        category: 'Pelamar',
        question: 'Bagaimana saya mengetahui jika lolos seleksi administrasi dan dipanggil wawancara?',
        answer: 'Tim SDM Yayasan atau Kepala Sekolah jenjang terkait akan menghubungi kandidat terpilih secara langsung melalui nomor WhatsApp/telepon atau alamat surel (email) yang Anda daftarkan pada formulir.',
    },
    {
        category: 'Kepegawaian',
        question: 'Apakah guru dan pegawai aktif perlu memiliki akun login HRIS?',
        answer: 'Tidak. Guru dan pegawai aktif dikelola sebagai data kepegawaian dan kandidat promosi di dalam sistem. Akses login HRIS hanya diperuntukkan bagi pengelola internal (Admin, Pimpinan Yayasan, SDM Yayasan, dan SDM / Kepsek per Jenjang).',
    },
    {
        category: 'Akses & SSO',
        question: 'Bagaimana cara pengelola internal masuk ke sistem HRIS?',
        answer: 'Pengelola internal dapat masuk melalui tombol Masuk dengan SSO Putra Harapan menggunakan akun Portal SSO Yayasan, atau menggunakan akun lokal yang dibuat dan dikelola oleh Admin Yayasan.',
    },
    {
        category: 'Hak Akses',
        question: 'Mengapa SDM / Kepala Sekolah hanya melihat data dari jenjangnya sendiri?',
        answer: 'Sistem menerapkan isolasi data berbasis peran dan jenjang demi keamanan serta kerapian administrasi. Cakupan lintas seluruh jenjang hanya tersedia bagi SDM Yayasan, Pimpinan Yayasan, dan Admin.',
    },
    {
        category: 'Promosi SAW',
        question: 'Apakah hasil perhitungan SAW otomatis mengangkat pegawai ke jabatan baru?',
        answer: 'Tidak. Hasil perhitungan metode SAW bersifat sebagai rekomendasi pemeringkatan yang tersimpan sebagai arsip tetap (snapshot) dan tetap memerlukan peninjauan serta persetujuan resmi dari Pimpinan Yayasan.',
    },
] as const;

export default function Landing({ ssoEnabled = false, ssoBaseUrl = '', jenjangList = [] }: LandingProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const isAuthenticated = Boolean(auth.user);
    const currentYear = new Date().getFullYear();
    const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

    return (
        <>
            <Head title="HRIS — Yayasan Pendidikan Putra Harapan" />

            <div className="min-h-screen bg-slate-50/70 text-slate-900">
                {/* Sticky Navbar */}
                <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
                        <Link href="/" className="flex items-center gap-3">
                            <img
                                src="/images/logo-putra-harapan.jpg"
                                alt="Logo Yayasan Pendidikan Putra Harapan"
                                className="h-10 w-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shadow-2xs"
                            />
                            <div className="leading-tight">
                                <p className="text-sm font-semibold tracking-tight text-slate-900 sm:text-base">
                                    HRIS Putra Harapan
                                </p>
                                <p className="hidden text-[11px] text-slate-500 sm:block">
                                    Yayasan Pendidikan Putra Harapan
                                </p>
                            </div>
                        </Link>

                        <nav className="hidden items-center gap-6 text-sm font-medium text-slate-600 md:flex">
                            <a href="#jenjang" className="transition-colors hover:text-sky-700">
                                Unit Pendidikan
                            </a>
                            <a href="#fitur" className="transition-colors hover:text-sky-700">
                                Fitur Utama
                            </a>
                            <a href="#rekrutmen" className="transition-colors hover:text-sky-700">
                                Alur Rekrutmen
                            </a>
                            <a href="#faq" className="transition-colors hover:text-sky-700">
                                Bantuan &amp; FAQ
                            </a>
                        </nav>

                        <div className="flex items-center gap-2">
                            <Button variant="outline" size="sm" className="hidden sm:inline-flex" asChild>
                                <Link href="/pendaftaran">
                                    <FileUser className="h-4 w-4" />
                                    Daftar Pelamar
                                </Link>
                            </Button>

                            {isAuthenticated ? (
                                <Button size="sm" className="bg-sky-700 hover:bg-sky-800" asChild>
                                    <Link href="/dashboard">
                                        <LayoutDashboard className="h-4 w-4" />
                                        Buka Dashboard
                                    </Link>
                                </Button>
                            ) : (
                                <Button size="sm" className="bg-sky-700 hover:bg-sky-800" asChild>
                                    <Link href="/login">
                                        <LogIn className="h-4 w-4" />
                                        Masuk Sistem
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>
                </header>

                <main>
                    {/* Hero Section */}
                    <section className="relative overflow-hidden border-b border-slate-200/80 bg-white">
                        <div
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 top-0 h-full bg-[radial-gradient(ellipse_at_top_right,rgba(14,165,233,0.12),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(15,23,42,0.04),transparent_55%)]"
                        />

                        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:py-20">
                            <div className="space-y-6 lg:col-span-7">
                                <Badge
                                    variant="secondary"
                                    className="inline-flex items-center gap-1.5 border border-sky-200/80 bg-sky-50 px-3 py-1 text-xs font-medium text-sky-800"
                                >
                                    <ShieldCheck className="h-3.5 w-3.5 text-sky-600" />
                                    Sistem Informasi Sumber Daya Manusia Terintegrasi
                                </Badge>

                                <div className="space-y-3">
                                    <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl lg:text-[2.75rem] lg:leading-[1.15]">
                                        Pengelolaan SDM, Rekrutmen, dan{' '}
                                        <span className="text-sky-700">Administrasi Kepegawaian</span> Yayasan
                                    </h1>
                                    <p className="max-w-xl text-base leading-relaxed text-slate-600">
                                        Platform terpusat Yayasan Pendidikan Putra Harapan untuk mengelola pendaftaran
                                        calon guru &amp; karyawan, integrasi Master Data, serta pencatatan operasional
                                        dan histori kepegawaian lintas jenjang secara tertib.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3 pt-1">
                                    {isAuthenticated ? (
                                        <Button size="lg" className="bg-sky-700 shadow-sm hover:bg-sky-800" asChild>
                                            <Link href="/dashboard">
                                                <LayoutDashboard className="h-4 w-4" />
                                                Buka Dashboard
                                                <ArrowRight className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    ) : (
                                        <Button size="lg" className="bg-sky-700 shadow-sm hover:bg-sky-800" asChild>
                                            <Link href="/login">
                                                <LogIn className="h-4 w-4" />
                                                Masuk ke Sistem Internal
                                                <ArrowRight className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    )}

                                    <Button size="lg" variant="outline" className="bg-white" asChild>
                                        <Link href="/pendaftaran">
                                            <FileUser className="h-4 w-4 text-sky-700" />
                                            Lamar Guru &amp; Karyawan
                                        </Link>
                                    </Button>
                                </div>

                                {!isAuthenticated && ssoEnabled && (
                                    <div className="flex items-center gap-2 text-xs text-slate-500">
                                        <KeyRound className="h-3.5 w-3.5 text-sky-600" />
                                        <span>Sudah punya akun Portal Yayasan?</span>
                                        <a
                                            href="/auth/redirect"
                                            className="font-semibold text-sky-700 underline-offset-4 hover:underline"
                                        >
                                            Masuk langsung via SSO Putra Harapan
                                        </a>
                                    </div>
                                )}

                                <div className="grid grid-cols-3 gap-4 border-t border-slate-200/80 pt-6">
                                    <div>
                                        <p className="text-xl font-bold text-slate-900 sm:text-2xl">
                                            {jenjangList.length || 6}+
                                        </p>
                                        <p className="text-xs text-slate-500">Unit &amp; Jenjang Aktif</p>
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold text-slate-900 sm:text-2xl">MDM &amp; SSO</p>
                                        <p className="text-xs text-slate-500">Terhubung API Yayasan</p>
                                    </div>
                                    <div>
                                        <p className="text-xl font-bold text-slate-900 sm:text-2xl">Berkelanjutan</p>
                                        <p className="text-xs text-slate-500">Operasional &amp; Histori</p>
                                    </div>
                                </div>
                            </div>

                            {/* Right-hand Executive Summary Card */}
                            <div className="lg:col-span-5">
                                <div className="rounded-2xl border border-slate-200/90 bg-slate-900 p-6 text-white shadow-xl shadow-slate-900/10">
                                    <div className="flex items-center justify-between border-b border-white/10 pb-4">
                                        <div className="flex items-center gap-3">
                                            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white p-1">
                                                <img
                                                    src="/images/logo-putra-harapan.jpg"
                                                    alt="Putra Harapan"
                                                    className="h-full w-full object-contain"
                                                />
                                            </div>
                                            <div>
                                                <p className="text-sm font-semibold text-white">Tata Kelola Akses</p>
                                                <p className="text-xs text-slate-400">Berbasis Peran &amp; Jenjang</p>
                                            </div>
                                        </div>
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300 ring-1 ring-emerald-400/30">
                                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                                            Sistem Aktif
                                        </span>
                                    </div>

                                    <div className="mt-5 space-y-3">
                                        {INTERNAL_ROLES.map((role) => (
                                            <div
                                                key={role.name}
                                                className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-3.5 py-3"
                                            >
                                                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
                                                <div className="min-w-0">
                                                    <p className="text-sm font-medium text-white">{role.name}</p>
                                                    <p className="text-xs leading-relaxed text-slate-300">
                                                        {role.scope}
                                                    </p>
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="mt-5 flex items-center gap-2 rounded-xl bg-sky-500/15 px-3.5 py-2.5 text-xs text-sky-200 ring-1 ring-sky-400/25">
                                        <Users className="h-4 w-4 shrink-0 text-sky-300" />
                                        <span>
                                            Guru &amp; pegawai aktif dikelola sebagai data kepegawaian tanpa perlu akun
                                            login terpisah.
                                        </span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Unit & Jenjang Pendidikan */}
                    {jenjangList.length > 0 && (
                        <section id="jenjang" className="border-b border-slate-200/80 bg-slate-50/80 py-10">
                            <div className="mx-auto max-w-6xl px-4 sm:px-6">
                                <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                                    <div>
                                        <p className="text-xs font-semibold tracking-wider text-sky-700 uppercase">
                                            Cakupan Yayasan
                                        </p>
                                        <h2 className="text-xl font-bold tracking-tight text-slate-900">
                                            Unit &amp; Jenjang Pendidikan Terkelola
                                        </h2>
                                    </div>
                                    <p className="text-sm text-slate-500">
                                        Isolasi data operasional tiap jenjang dengan kendali terpusat di tingkat yayasan.
                                    </p>
                                </div>

                                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7">
                                    {jenjangList.map((jenjang) => (
                                        <div
                                            key={jenjang.id}
                                            className="flex flex-col items-start justify-between rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-2xs transition-colors hover:border-sky-300"
                                        >
                                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
                                                <Building2 className="h-4 w-4" />
                                            </div>
                                            <div className="mt-3">
                                                <p className="text-sm font-bold text-slate-900">{jenjang.kode}</p>
                                                <p className="line-clamp-1 text-xs text-slate-500">{jenjang.nama}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </section>
                    )}

                    {/* Fitur Utama */}
                    <section id="fitur" className="py-14 sm:py-18">
                        <div className="mx-auto max-w-6xl px-4 sm:px-6">
                            <div className="mx-auto max-w-2xl text-center">
                                <p className="text-xs font-semibold tracking-wider text-sky-700 uppercase">
                                    Kapabilitas Sistem
                                </p>
                                <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                    Dirancang untuk Kebutuhan SDM Pendidikan
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
                                    Menyatukan pencatatan administrasi kepegawaian sehari-hari dengan dukungan keputusan
                                    promosi jabatan yang transparan dan terdokumentasi.
                                </p>
                            </div>

                            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                                {FEATURES.map((item) => {
                                    const Icon = item.icon;
                                    return (
                                        <Card
                                            key={item.title}
                                            className="border-slate-200/90 bg-white shadow-2xs transition-all hover:-translate-y-0.5 hover:border-sky-200 hover:shadow-md"
                                        >
                                            <CardHeader className="space-y-3">
                                                <div
                                                    className={`inline-flex h-11 w-11 items-center justify-center rounded-xl ring-1 ${item.accent}`}
                                                >
                                                    <Icon className="h-5 w-5" />
                                                </div>
                                                <CardTitle className="text-base leading-snug text-slate-900">
                                                    {item.title}
                                                </CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <CardDescription className="text-sm leading-relaxed text-slate-600">
                                                    {item.description}
                                                </CardDescription>
                                            </CardContent>
                                        </Card>
                                    );
                                })}
                            </div>
                        </div>
                    </section>

                    {/* Alur Rekrutmen & CTA Pelamar */}
                    <section id="rekrutmen" className="border-t border-slate-200/80 bg-white py-14 sm:py-18">
                        <div className="mx-auto max-w-6xl px-4 sm:px-6">
                            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                                <div className="max-w-xl">
                                    <p className="text-xs font-semibold tracking-wider text-sky-700 uppercase">
                                        Karir &amp; Rekrutmen
                                    </p>
                                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                        Alur Pendaftaran Calon Guru &amp; Karyawan
                                    </h2>
                                    <p className="mt-2 text-sm text-slate-600">
                                        Bergabung bersama Yayasan Pendidikan Putra Harapan melalui proses seleksi yang
                                        jelas dan terstruktur.
                                    </p>
                                </div>
                                <Button variant="outline" asChild>
                                    <Link href="/pendaftaran">
                                        <ClipboardList className="h-4 w-4 text-sky-700" />
                                        Buka Formulir Pendaftaran
                                    </Link>
                                </Button>
                            </div>

                            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                {RECRUITMENT_STEPS.map((item) => (
                                    <div
                                        key={item.step}
                                        className="relative rounded-2xl border border-slate-200/90 bg-slate-50/70 p-5"
                                    >
                                        <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-sky-700 text-xs font-bold text-white">
                                            {item.step}
                                        </span>
                                        <h3 className="mt-4 text-base font-semibold text-slate-900">{item.title}</h3>
                                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                                            {item.description}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {/* CTA Banner */}
                            <div className="mt-10 overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 p-6 text-white shadow-lg sm:p-8">
                                <div className="flex flex-col items-start justify-between gap-6 md:flex-row md:items-center">
                                    <div className="max-w-2xl space-y-2">
                                        <div className="inline-flex items-center gap-2 text-xs font-medium text-sky-300">
                                            <Award className="h-4 w-4" />
                                            Pendaftaran Terbuka — Tanpa Perlu Registrasi Akun
                                        </div>
                                        <h3 className="text-xl font-bold tracking-tight sm:text-2xl">
                                            Ingin Melamar Menjadi Guru atau Karyawan?
                                        </h3>
                                        <p className="text-sm leading-relaxed text-slate-300">
                                            Kirimkan lamaran Anda secara daring sekarang. Tim SDM Yayasan akan meninjau
                                            berkas dan menghubungi kandidat yang memenuhi kualifikasi.
                                        </p>
                                    </div>

                                    <div className="flex shrink-0 flex-wrap gap-3">
                                        <Button
                                            size="lg"
                                            className="bg-white font-semibold text-slate-900 hover:bg-sky-50"
                                            asChild
                                        >
                                            <Link href="/pendaftaran">
                                                <FileCheck2 className="h-4 w-4 text-sky-700" />
                                                Isi Formulir Pelamar
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </section>
                    {/* FAQ / Bantuan */}
                    <section id="faq" className="border-t border-slate-200/80 bg-slate-50/80 py-14 sm:py-18">
                        <div className="mx-auto max-w-4xl px-4 sm:px-6">
                            <div className="mx-auto max-w-2xl text-center">
                                <div className="inline-flex items-center gap-1.5 rounded-full border border-sky-200/80 bg-sky-50 px-3 py-1 text-xs font-semibold text-sky-800">
                                    <HelpCircle className="h-3.5 w-3.5 text-sky-600" />
                                    Pusat Bantuan &amp; FAQ
                                </div>
                                <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                                    Pertanyaan yang Sering Diajukan
                                </h2>
                                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                                    Panduan singkat mengenai pendaftaran pelamar, akses akun internal, integrasi SSO,
                                    serta mekanisme rekomendasi promosi jabatan.
                                </p>
                            </div>

                            <div className="mt-8 space-y-3">
                                {FAQ_ITEMS.map((item, index) => {
                                    const isOpen = openFaqIndex === index;
                                    return (
                                        <div
                                            key={item.question}
                                            className={`overflow-hidden rounded-xl border bg-white transition-colors ${
                                                isOpen
                                                    ? 'border-sky-200 shadow-xs'
                                                    : 'border-slate-200/90 hover:border-slate-300'
                                            }`}
                                        >
                                            <button
                                                type="button"
                                                onClick={() => setOpenFaqIndex(isOpen ? null : index)}
                                                aria-expanded={isOpen}
                                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
                                            >
                                                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                                                    <Badge
                                                        variant="secondary"
                                                        className="w-fit shrink-0 bg-slate-100 text-[11px] font-medium text-slate-700"
                                                    >
                                                        {item.category}
                                                    </Badge>
                                                    <span className="text-sm font-semibold text-slate-900 sm:text-[15px]">
                                                        {item.question}
                                                    </span>
                                                </div>
                                                <ChevronDown
                                                    className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                                                        isOpen ? 'rotate-180 text-sky-700' : ''
                                                    }`}
                                                />
                                            </button>

                                            {isOpen && (
                                                <div className="border-t border-slate-100 px-5 pt-3 pb-4 text-sm leading-relaxed text-slate-600">
                                                    {item.answer}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="mt-8 flex flex-col items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-4 text-center sm:flex-row sm:text-left">
                                <div>
                                    <p className="text-sm font-semibold text-slate-900">
                                        Masih butuh bantuan terkait akses atau pendaftaran?
                                    </p>
                                    <p className="text-xs text-slate-500">
                                        Hubungi tim SDM atau Admin Yayasan Pendidikan Putra Harapan untuk bantuan akun
                                        internal maupun kendala pendaftaran.
                                    </p>
                                </div>
                                <div className="flex shrink-0 items-center gap-2">
                                    <Button variant="outline" size="sm" asChild>
                                        <Link href="/pendaftaran">Formulir Pelamar</Link>
                                    </Button>
                                    <Button size="sm" className="bg-sky-700 hover:bg-sky-800" asChild>
                                        <Link href={isAuthenticated ? '/dashboard' : '/login'}>
                                            {isAuthenticated ? 'Dashboard' : 'Masuk Sistem'}
                                        </Link>
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </section>
                </main>

                {/* Footer */}
                <footer className="border-t border-slate-200 bg-slate-50">
                    <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:px-6">
                        <div className="flex items-center gap-3">
                            <img
                                src="/images/logo-putra-harapan.jpg"
                                alt="Logo Yayasan Pendidikan Putra Harapan"
                                className="h-8 w-8 rounded-md border border-slate-200 bg-white object-contain p-0.5"
                            />
                            <div>
                                <p className="font-medium text-slate-800">HRIS Yayasan Pendidikan Putra Harapan</p>
                                <p className="text-xs text-slate-500">
                                    &copy; {currentYear} Yayasan Pendidikan Putra Harapan. Seluruh hak dilindungi.
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600">
                            <a href="#faq" className="transition-colors hover:text-sky-700">
                                Bantuan &amp; FAQ
                            </a>
                            <Link href="/pendaftaran" className="transition-colors hover:text-sky-700">
                                Pendaftaran Pelamar
                            </Link>
                            <Link
                                href={isAuthenticated ? '/dashboard' : '/login'}
                                className="transition-colors hover:text-sky-700"
                            >
                                {isAuthenticated ? 'Dashboard' : 'Masuk Sistem'}
                            </Link>
                            {ssoBaseUrl && (
                                <a
                                    href={ssoBaseUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="transition-colors hover:text-sky-700"
                                >
                                    Portal SSO Yayasan
                                </a>
                            )}
                        </div>
                    </div>
                </footer>
            </div>
        </>
    );
}
