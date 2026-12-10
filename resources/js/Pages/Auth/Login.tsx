import { type FormEvent, useState } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowLeft,
    ArrowRight,
    CheckCircle2,
    Eye,
    EyeOff,
    FileUser,
    KeyRound,
    LockKeyhole,
    Mail,
    ShieldCheck,
    Users,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SharedPageProps } from '@/types/hris';

interface LoginProps {
    ssoEnabled?: boolean;
    ssoBaseUrl?: string;
}

const ACCESS_HIGHLIGHTS = [
    {
        icon: KeyRound,
        title: 'Autentikasi Terpusat (SSO OIDC)',
        description: 'Masuk aman menggunakan akun Portal Yayasan tanpa kata sandi terpisah.',
    },
    {
        icon: ShieldCheck,
        title: 'Hak Akses Terisolasi per Jenjang',
        description: 'Setiap peran hanya mengakses kewenangan dan unit jenjangnya.',
    },
    {
        icon: Users,
        title: 'Khusus Pengelola Internal',
        description: 'Guru & pegawai aktif tercatat di sistem tanpa perlu akun login sendiri.',
    },
] as const;

const ROLE_BADGES = ['Admin', 'Pimpinan Yayasan', 'SDM Yayasan', 'SDM / Kepsek per Jenjang'] as const;

export default function Login({ ssoEnabled = false }: LoginProps) {
    const page = usePage<SharedPageProps & { errors?: Record<string, string> }>();
    const { flash } = page.props;
    const ssoError = page.props.errors?.sso;
    const [showPassword, setShowPassword] = useState(false);

    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        post('/login');
    };

    return (
        <>
            <Head title="Masuk — HRIS Yayasan Putra Harapan" />

            <div className="grid min-h-dvh bg-slate-50 lg:h-dvh lg:grid-cols-12 lg:overflow-hidden">
                {/* Left Brand & Institutional Info Panel (Desktop, 100vh fit) */}
                <aside className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-slate-900 via-sky-950 to-slate-900 p-7 text-white lg:col-span-5 lg:flex xl:col-span-6 xl:p-10">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-sky-500/20 blur-3xl"
                    />
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-sky-400/15 blur-3xl"
                    />

                    {/* Top Brand & Back Link */}
                    <div className="relative flex items-center justify-between gap-3">
                        <Link href="/" className="flex items-center gap-2.5">
                            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white p-0.5 shadow-sm">
                                <img
                                    src="/images/logo-putra-harapan.jpg"
                                    alt="Logo Yayasan Pendidikan Putra Harapan"
                                    className="h-full w-full object-contain"
                                />
                            </div>
                            <div className="leading-tight">
                                <p className="text-sm font-semibold tracking-tight text-white">HRIS Putra Harapan</p>
                                <p className="text-[11px] text-sky-200/80">Yayasan Pendidikan Putra Harapan</p>
                            </div>
                        </Link>

                        <Link
                            href="/"
                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                        >
                            <ArrowLeft className="h-3.5 w-3.5" />
                            Beranda
                        </Link>
                    </div>

                    {/* Main Institutional Pitch */}
                    <div className="relative my-auto max-w-lg space-y-5 py-4">
                        <div className="space-y-2">
                            <Badge className="border border-sky-400/30 bg-sky-500/15 text-[11px] text-sky-200 hover:bg-sky-500/20">
                                Portal Manajemen SDM Internal
                            </Badge>
                            <h1 className="text-2xl font-bold leading-snug tracking-tight text-white xl:text-3xl">
                                Akses Terpadu Pengelolaan Kepegawaian &amp; Promosi Yayasan
                            </h1>
                            <p className="text-xs leading-relaxed text-slate-300 xl:text-sm">
                                Kelola seleksi pelamar, kontrak kerja, histori kepegawaian, plotting guru pengampu, dan
                                rekomendasi promosi jabatan berbasis metode SAW.
                            </p>
                        </div>

                        <div className="space-y-2.5">
                            {ACCESS_HIGHLIGHTS.map((item) => {
                                const Icon = item.icon;
                                return (
                                    <div
                                        key={item.title}
                                        className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 backdrop-blur-xs"
                                    >
                                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-500/20 text-sky-300">
                                            <Icon className="h-4 w-4" />
                                        </div>
                                        <div className="min-w-0">
                                            <p className="text-xs font-semibold text-white xl:text-sm">{item.title}</p>
                                            <p className="mt-0.5 text-[11px] leading-relaxed text-slate-300 xl:text-xs">
                                                {item.description}
                                            </p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Footer Role Chips */}
                    <div className="relative space-y-2 border-t border-white/10 pt-4">
                        <p className="text-[10px] font-medium tracking-wider text-slate-400 uppercase">
                            Peran Pengelola yang Didukung
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                            {ROLE_BADGES.map((role) => (
                                <span
                                    key={role}
                                    className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-medium text-slate-200"
                                >
                                    {role}
                                </span>
                            ))}
                        </div>
                    </div>
                </aside>

                {/* Right Authentication Form Panel (100vh fit) */}
                <main className="flex flex-col justify-center px-4 py-5 sm:px-8 lg:col-span-7 lg:overflow-y-auto lg:py-4 xl:col-span-6">
                    <div className="mx-auto w-full max-w-[420px] space-y-3.5">
                        {/* Mobile Top Navigation & Brand */}
                        <div className="flex items-center justify-between lg:hidden">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-sky-700"
                            >
                                <ArrowLeft className="h-3.5 w-3.5" />
                                Beranda
                            </Link>
                            <Badge variant="secondary" className="text-[11px]">
                                HRIS Putra Harapan
                            </Badge>
                        </div>

                        <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
                            <img
                                src="/images/logo-putra-harapan.jpg"
                                alt="Logo Yayasan Pendidikan Putra Harapan"
                                className="mb-2 h-12 w-12 rounded-xl border border-slate-200 bg-white object-contain p-1 shadow-xs lg:hidden"
                            />
                            <h2 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
                                Masuk ke Sistem Internal
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                                Autentikasi melalui Portal SSO Yayasan atau akun lokal yang terdaftar.
                            </p>
                        </div>

                        {flash.success && (
                            <Alert className="border-emerald-200 bg-emerald-50 py-2.5 text-emerald-900">
                                <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                                <AlertDescription className="text-xs">{flash.success}</AlertDescription>
                            </Alert>
                        )}

                        {ssoError && (
                            <Alert variant="destructive" className="py-2.5">
                                <AlertTriangle className="h-4 w-4" />
                                <AlertDescription className="text-xs">{ssoError}</AlertDescription>
                            </Alert>
                        )}

                        <Card className="border-slate-200/90 bg-white shadow-sm">
                            <form onSubmit={handleSubmit}>
                                <CardHeader className="px-5 pt-4 pb-3">
                                    <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                        <LockKeyhole className="h-4 w-4 text-sky-700" />
                                        Autentikasi Pengguna
                                    </CardTitle>
                                    <CardDescription className="text-xs">
                                        Pilih metode masuk yang sesuai dengan akun pengelola Anda.
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="space-y-3 px-5 pb-3">
                                    <div className="space-y-1.5">
                                        <Button
                                            type="button"
                                            className="h-10 w-full bg-sky-700 font-medium shadow-xs hover:bg-sky-800"
                                            asChild
                                        >
                                            <a href="/auth/redirect">
                                                <KeyRound className="h-4 w-4" />
                                                Masuk dengan SSO Putra Harapan
                                            </a>
                                        </Button>
                                        {!ssoEnabled && (
                                            <p className="text-center text-[11px] text-muted-foreground">
                                                Lengkapi <code>SSO_CLIENT_ID</code> &amp; <code>SSO_CLIENT_SECRET</code>{' '}
                                                di <code>.env</code> untuk mengaktifkan SSO.
                                            </p>
                                        )}
                                    </div>

                                    <div className="relative py-0.5">
                                        <div className="absolute inset-0 flex items-center">
                                            <span className="w-full border-t border-slate-200" />
                                        </div>
                                        <div className="relative flex justify-center text-[10px] font-medium uppercase">
                                            <span className="bg-white px-2.5 text-slate-400">
                                                Atau masuk dengan akun lokal
                                            </span>
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <Label htmlFor="email" className="text-xs">
                                            Alamat Surel
                                        </Label>
                                        <div className="relative">
                                            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="email"
                                                type="email"
                                                autoComplete="username"
                                                placeholder="nama@putraharapan.id"
                                                className="h-9 pl-9 text-sm"
                                                value={data.email}
                                                onChange={(e) => setData('email', e.target.value)}
                                                required
                                            />
                                        </div>
                                        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                                    </div>

                                    <div className="space-y-1">
                                        <Label htmlFor="password" className="text-xs">
                                            Kata Sandi
                                        </Label>
                                        <div className="relative">
                                            <LockKeyhole className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                            <Input
                                                id="password"
                                                type={showPassword ? 'text' : 'password'}
                                                autoComplete="current-password"
                                                placeholder="Masukkan kata sandi"
                                                className="h-9 pr-9 pl-9 text-sm"
                                                value={data.password}
                                                onChange={(e) => setData('password', e.target.value)}
                                                required
                                            />
                                            <button
                                                type="button"
                                                onClick={() => setShowPassword((prev) => !prev)}
                                                className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 transition-colors hover:text-slate-700"
                                                aria-label={
                                                    showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'
                                                }
                                            >
                                                {showPassword ? (
                                                    <EyeOff className="h-4 w-4" />
                                                ) : (
                                                    <Eye className="h-4 w-4" />
                                                )}
                                            </button>
                                        </div>
                                        {errors.password && (
                                            <p className="text-xs text-destructive">{errors.password}</p>
                                        )}
                                    </div>

                                    <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-xs text-slate-600 select-none">
                                        <input
                                            type="checkbox"
                                            className="h-3.5 w-3.5 rounded border-slate-300 text-sky-700 focus:ring-sky-600"
                                            checked={data.remember}
                                            onChange={(e) => setData('remember', e.target.checked)}
                                        />
                                        Ingat sesi masuk saya
                                    </label>
                                </CardContent>

                                <CardFooter className="flex flex-col gap-3 px-5 pt-1 pb-4">
                                    <Button
                                        type="submit"
                                        variant="secondary"
                                        className="h-9 w-full font-medium"
                                        disabled={processing}
                                    >
                                        {processing ? 'Memproses...' : 'Masuk dengan Akun Lokal'}
                                    </Button>

                                    <div className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200/80 bg-slate-50 px-3 py-2 text-xs">
                                        <span className="flex items-center gap-1.5 text-slate-600">
                                            <FileUser className="h-3.5 w-3.5 shrink-0 text-sky-700" />
                                            Ingin melamar guru / karyawan?
                                        </span>
                                        <Link
                                            href="/pendaftaran"
                                            className="inline-flex shrink-0 items-center gap-1 font-semibold text-sky-700 transition-colors hover:text-sky-800 hover:underline"
                                        >
                                            Daftar
                                            <ArrowRight className="h-3 w-3" />
                                        </Link>
                                    </div>
                                </CardFooter>
                            </form>
                        </Card>

                        <p className="text-center text-[11px] text-slate-500">
                            Pengelolaan akun dilakukan oleh Admin &amp; Portal SSO Yayasan Pendidikan Putra Harapan.
                        </p>
                    </div>
                </main>
            </div>
        </>
    );
}
