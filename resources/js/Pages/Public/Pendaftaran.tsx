import { type FormEvent } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Briefcase,
    CheckCircle2,
    FileCheck2,
    FilePlus2,
    FileText,
    GraduationCap,
    Info,
    LogIn,
    Mail,
    Phone,
    Send,
    ShieldCheck,
    Trash2,
    UploadCloud,
    User,
} from 'lucide-react';
import PendidikanInput from '@/components/PendidikanInput';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import type { JenjangOption, SharedPageProps } from '@/types/hris';

interface BerkasRow {
    jenis: string;
    file: File | null;
}

interface PublicPendaftaranProps {
    jenjangList: JenjangOption[];
    pendidikanOptions: string[];
}

const SELECTION_STAGES = [
    { step: '1', label: 'Pendaftaran Terkirim', desc: 'Data lamaran Anda otomatis masuk ke sistem SDM.' },
    { step: '2', label: 'Seleksi Administrasi', desc: 'Tim SDM & Kepala Sekolah meninjau kualifikasi berkas.' },
    { step: '3', label: 'Undangan Wawancara', desc: 'Kandidat terpilih dihubungi via WhatsApp atau surel.' },
    { step: '4', label: 'Keputusan & Pengangkatan', desc: 'Pelamar diterima ditetapkan status kepegawaiannya.' },
] as const;

const DOCUMENT_TIPS = [
    'CV / Daftar Riwayat Hidup terbaru (PDF)',
    'Scan Ijazah & transkrip nilai terakhir',
    'Sertifikat pendidik / pelatihan relevan (jika ada)',
    'Pastikan nomor WhatsApp & surel aktif untuk info wawancara',
] as const;

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function PublicPendaftaran({ jenjangList, pendidikanOptions }: PublicPendaftaranProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const { data, setData, post, processing, errors, reset } = useForm<{
        nama_pelamar: string;
        telepon: string;
        email: string;
        pendidikan_terakhir: string;
        jenjang_id: string;
        posisi: string;
        berkas: BerkasRow[];
    }>({
        nama_pelamar: '',
        telepon: '',
        email: '',
        pendidikan_terakhir: pendidikanOptions[2] ?? 'S1',
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        posisi: '',
        berkas: [{ jenis: 'CV / Daftar Riwayat Hidup', file: null }],
    });

    const errorMap = errors as Record<string, string | undefined>;

    const addBerkasRow = () => {
        if (data.berkas.length >= 5) {
            return;
        }
        const defaultLabels = [
            'CV / Daftar Riwayat Hidup',
            'Ijazah Terakhir',
            'Transkrip Nilai',
            'Sertifikat Pendukung',
            'Surat Lamaran',
        ];
        const nextLabel = defaultLabels[data.berkas.length] ?? 'Berkas Pendukung';
        setData('berkas', [...data.berkas, { jenis: nextLabel, file: null }]);
    };

    const removeBerkasRow = (index: number) => {
        setData(
            'berkas',
            data.berkas.filter((_, idx) => idx !== index)
        );
    };

    const updateBerkasJenis = (index: number, jenis: string) => {
        const next = [...data.berkas];
        next[index] = { ...next[index], jenis };
        setData('berkas', next);
    };

    const updateBerkasFile = (index: number, file: File | null) => {
        const next = [...data.berkas];
        next[index] = { ...next[index], file };
        setData('berkas', next);
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        post('/pendaftaran', {
            forceFormData: true,
            onSuccess: () => {
                reset('nama_pelamar', 'telepon', 'email', 'posisi');
                setData('berkas', [{ jenis: 'CV / Daftar Riwayat Hidup', file: null }]);
            },
        });
    };

    return (
        <>
            <Head title="Formulir Pendaftaran Pelamar — Yayasan Putra Harapan" />

            <div className="min-h-screen bg-slate-50/80 text-slate-900">
                {/* Sticky Top Header */}
                <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
                    <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-4 px-4 sm:px-6">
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
                                    Portal Rekrutmen Calon Guru &amp; Karyawan
                                </p>
                            </div>
                        </Link>

                        <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href="/">
                                    <ArrowLeft className="h-4 w-4" />
                                    <span className="hidden sm:inline">Beranda</span>
                                </Link>
                            </Button>
                            <Button variant="outline" size="sm" asChild>
                                <Link href="/login">
                                    <LogIn className="h-4 w-4" />
                                    Masuk Internal
                                </Link>
                            </Button>
                        </div>
                    </div>
                </header>

                {/* Institutional Header Banner */}
                <section className="relative overflow-hidden bg-gradient-to-r from-slate-900 via-sky-950 to-slate-900 text-white">
                    <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -top-20 right-10 h-60 w-60 rounded-full bg-sky-500/20 blur-3xl"
                    />
                    <div className="relative mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
                        <div className="max-w-2xl space-y-2.5">
                            <Badge className="border border-sky-400/30 bg-sky-500/15 text-sky-200 hover:bg-sky-500/20">
                                Pendaftaran Terbuka — Tanpa Perlu Akun
                            </Badge>
                            <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                                Formulir Lamaran Guru &amp; Karyawan
                            </h1>
                            <p className="text-sm leading-relaxed text-slate-300">
                                Lengkapi biodata, kualifikasi pendidikan, dan berkas pendukung Anda untuk melamar di
                                unit pendidikan Yayasan Pendidikan Putra Harapan.
                            </p>
                        </div>
                    </div>
                </section>

                {/* Main Content */}
                <main className="mx-auto max-w-5xl px-4 py-7 sm:px-6 sm:py-9">
                    {flash.success && (
                        <Alert className="mb-6 border-emerald-200 bg-emerald-50 text-emerald-900 shadow-2xs">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <AlertTitle className="font-semibold">Pendaftaran Berhasil Dikirim</AlertTitle>
                            <AlertDescription>{flash.success}</AlertDescription>
                        </Alert>
                    )}

                    <div className="grid items-start gap-6 lg:grid-cols-12">
                        {/* Form Column */}
                        <div className="lg:col-span-8">
                            <Card className="border-slate-200/90 bg-white shadow-sm">
                                <form onSubmit={handleSubmit}>
                                    <CardHeader className="border-b border-slate-100 pb-4">
                                        <CardTitle className="text-lg text-slate-900">
                                            Data Pelamar &amp; Berkas Persyaratan
                                        </CardTitle>
                                        <CardDescription>
                                            Kolom bertanda <span className="font-semibold text-rose-600">*</span> wajib
                                            diisi dengan data yang benar dan dapat dihubungi.
                                        </CardDescription>
                                    </CardHeader>

                                    <CardContent className="space-y-6 pt-6">
                                        {/* Section 1: Identitas & Kontak */}
                                        <div className="space-y-4">
                                            <div className="flex items-center gap-2.5">
                                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                                                    1
                                                </span>
                                                <h2 className="text-sm font-semibold text-slate-900">
                                                    Identitas &amp; Kontak Pelamar
                                                </h2>
                                            </div>

                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <div className="space-y-1.5 sm:col-span-2">
                                                    <Label htmlFor="nama_pelamar">
                                                        Nama Lengkap <span className="text-rose-600">*</span>
                                                    </Label>
                                                    <div className="relative">
                                                        <User className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                        <Input
                                                            id="nama_pelamar"
                                                            placeholder="Contoh: Aulia Rahman, S.Pd."
                                                            className="pl-9"
                                                            value={data.nama_pelamar}
                                                            onChange={(e) => setData('nama_pelamar', e.target.value)}
                                                            required
                                                        />
                                                    </div>
                                                    {errors.nama_pelamar && (
                                                        <p className="text-xs text-destructive">{errors.nama_pelamar}</p>
                                                    )}
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="telepon">
                                                        Nomor Telepon / WhatsApp{' '}
                                                        <span className="text-rose-600">*</span>
                                                    </Label>
                                                    <div className="relative">
                                                        <Phone className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                        <Input
                                                            id="telepon"
                                                            type="tel"
                                                            placeholder="Contoh: 081234567890"
                                                            className="pl-9"
                                                            value={data.telepon}
                                                            onChange={(e) => setData('telepon', e.target.value)}
                                                            required
                                                        />
                                                    </div>
                                                    {errors.telepon && (
                                                        <p className="text-xs text-destructive">{errors.telepon}</p>
                                                    )}
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="email">
                                                        Alamat Surel (Email) <span className="text-rose-600">*</span>
                                                    </Label>
                                                    <div className="relative">
                                                        <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                        <Input
                                                            id="email"
                                                            type="email"
                                                            placeholder="Contoh: nama@email.com"
                                                            className="pl-9"
                                                            value={data.email}
                                                            onChange={(e) => setData('email', e.target.value)}
                                                            required
                                                        />
                                                    </div>
                                                    {errors.email && (
                                                        <p className="text-xs text-destructive">{errors.email}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Section 2: Pendidikan & Posisi */}
                                        <div className="space-y-4 border-t border-slate-100 pt-6">
                                            <div className="flex items-center gap-2.5">
                                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                                                    2
                                                </span>
                                                <h2 className="text-sm font-semibold text-slate-900">
                                                    Kualifikasi Pendidikan &amp; Posisi Tujuan
                                                </h2>
                                            </div>

                                            <div className="grid gap-4 sm:grid-cols-2">
                                                <div className="sm:col-span-2">
                                                    <PendidikanInput
                                                        idPrefix="pub_pendidikan"
                                                        label="Pendidikan Terakhir & Jurusan"
                                                        value={data.pendidikan_terakhir}
                                                        options={pendidikanOptions}
                                                        onChange={(val) => setData('pendidikan_terakhir', val)}
                                                        required
                                                        error={errors.pendidikan_terakhir}
                                                    />
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="jenjang_id">
                                                        Jenjang yang Dilamar <span className="text-rose-600">*</span>
                                                    </Label>
                                                    <NativeSelect
                                                        id="jenjang_id"
                                                        value={data.jenjang_id}
                                                        onChange={(e) => setData('jenjang_id', e.target.value)}
                                                        required
                                                    >
                                                        {jenjangList.map((jenjang) => (
                                                            <option key={jenjang.id} value={jenjang.id}>
                                                                {jenjang.kode} — {jenjang.nama}
                                                            </option>
                                                        ))}
                                                    </NativeSelect>
                                                    {errors.jenjang_id && (
                                                        <p className="text-xs text-destructive">{errors.jenjang_id}</p>
                                                    )}
                                                </div>

                                                <div className="space-y-1.5">
                                                    <Label htmlFor="posisi">
                                                        Posisi yang Dilamar <span className="text-rose-600">*</span>
                                                    </Label>
                                                    <div className="relative">
                                                        <Briefcase className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                                        <Input
                                                            id="posisi"
                                                            placeholder="Mis. Guru Matematika / Staf TU"
                                                            className="pl-9"
                                                            value={data.posisi}
                                                            onChange={(e) => setData('posisi', e.target.value)}
                                                            required
                                                        />
                                                    </div>
                                                    {errors.posisi && (
                                                        <p className="text-xs text-destructive">{errors.posisi}</p>
                                                    )}
                                                </div>
                                            </div>
                                        </div>

                                        {/* Section 3: Unggah Berkas */}
                                        <div className="space-y-3.5 border-t border-slate-100 pt-6">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-sky-100 text-xs font-bold text-sky-700">
                                                        3
                                                    </span>
                                                    <div>
                                                        <h2 className="text-sm font-semibold text-slate-900">
                                                            Berkas Persyaratan{' '}
                                                            <span className="font-normal text-slate-500">
                                                                (Opsional, maks. 5 berkas)
                                                            </span>
                                                        </h2>
                                                        <p className="text-xs text-slate-500">
                                                            Format PDF, JPG, JPEG, atau PNG (maksimal 2 MB per berkas).
                                                        </p>
                                                    </div>
                                                </div>

                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    onClick={addBerkasRow}
                                                    disabled={data.berkas.length >= 5}
                                                >
                                                    <FilePlus2 className="h-4 w-4 text-sky-700" />
                                                    Tambah Berkas
                                                </Button>
                                            </div>

                                            <div className="space-y-2.5">
                                                {data.berkas.map((row, index) => {
                                                    const fileError =
                                                        errorMap[`berkas.${index}.file`] ??
                                                        errorMap[`berkas.${index}.jenis`];

                                                    return (
                                                        <div
                                                            key={index}
                                                            className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 transition-colors hover:border-sky-200"
                                                        >
                                                            <div className="grid items-center gap-2.5 sm:grid-cols-12">
                                                                <div className="sm:col-span-5">
                                                                    <Label className="mb-1 block text-[11px] text-slate-500">
                                                                        Jenis Berkas
                                                                    </Label>
                                                                    <Input
                                                                        placeholder="Mis. CV, Ijazah, Sertifikat"
                                                                        className="h-9 bg-white text-sm"
                                                                        value={row.jenis}
                                                                        onChange={(e) =>
                                                                            updateBerkasJenis(index, e.target.value)
                                                                        }
                                                                    />
                                                                </div>

                                                                <div className="sm:col-span-6">
                                                                    <Label className="mb-1 block text-[11px] text-slate-500">
                                                                        Pilih Berkas
                                                                    </Label>
                                                                    <Input
                                                                        type="file"
                                                                        accept=".pdf,.jpg,.jpeg,.png"
                                                                        className="h-9 cursor-pointer bg-white text-xs file:mr-2.5 file:rounded-md file:border-0 file:bg-sky-50 file:px-2.5 file:py-1 file:text-xs file:font-medium file:text-sky-700 hover:file:bg-sky-100"
                                                                        onChange={(e) =>
                                                                            updateBerkasFile(
                                                                                index,
                                                                                e.target.files?.[0] ?? null
                                                                            )
                                                                        }
                                                                    />
                                                                </div>

                                                                <div className="flex items-end justify-end sm:col-span-1 sm:pt-4">
                                                                    {data.berkas.length > 1 && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="ghost"
                                                                            size="icon"
                                                                            className="h-9 w-9 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                                                            onClick={() => removeBerkasRow(index)}
                                                                            title="Hapus baris"
                                                                        >
                                                                            <Trash2 className="h-4 w-4" />
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            </div>

                                                            {row.file && (
                                                                <div className="mt-2 flex items-center gap-1.5 text-xs text-emerald-700">
                                                                    <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
                                                                    <span className="truncate font-medium">
                                                                        {row.file.name}
                                                                    </span>
                                                                    <span className="shrink-0 text-slate-400">
                                                                        ({formatFileSize(row.file.size)})
                                                                    </span>
                                                                </div>
                                                            )}

                                                            {fileError && (
                                                                <p className="mt-1.5 text-xs text-destructive">
                                                                    {fileError}
                                                                </p>
                                                            )}
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        </div>
                                    </CardContent>

                                    <CardFooter className="flex flex-col items-stretch justify-between gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4 sm:flex-row sm:items-center">
                                        <p className="flex items-center gap-1.5 text-xs text-slate-500">
                                            <UploadCloud className="h-4 w-4 shrink-0 text-sky-700" />
                                            Pastikan seluruh data sudah sesuai sebelum mengirim.
                                        </p>

                                        <Button
                                            type="submit"
                                            size="lg"
                                            className="bg-sky-700 font-medium shadow-xs hover:bg-sky-800"
                                            disabled={processing}
                                        >
                                            <Send className="h-4 w-4" />
                                            {processing ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran'}
                                        </Button>
                                    </CardFooter>
                                </form>
                            </Card>
                        </div>

                        {/* Sidebar Info Column */}
                        <aside className="space-y-4 lg:col-span-4">
                            <Card className="border-slate-200/90 bg-white shadow-2xs">
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                        <GraduationCap className="h-4 w-4 text-sky-700" />
                                        Tahapan Proses Seleksi
                                    </CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3.5">
                                    {SELECTION_STAGES.map((stage) => (
                                        <div key={stage.step} className="flex items-start gap-3">
                                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white">
                                                {stage.step}
                                            </span>
                                            <div className="min-w-0">
                                                <p className="text-xs font-semibold text-slate-900">{stage.label}</p>
                                                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                                                    {stage.desc}
                                                </p>
                                            </div>
                                        </div>
                                    ))}
                                </CardContent>
                            </Card>

                            <Card className="border-slate-200/90 bg-white shadow-2xs">
                                <CardHeader className="pb-3">
                                    <CardTitle className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                                        <FileText className="h-4 w-4 text-sky-700" />
                                        Berkas yang Disarankan
                                    </CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <ul className="space-y-2 text-xs text-slate-600">
                                        {DOCUMENT_TIPS.map((tip) => (
                                            <li key={tip} className="flex items-start gap-2">
                                                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
                                                <span className="leading-relaxed">{tip}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>
                            </Card>

                            <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-4 text-xs text-sky-950">
                                <div className="flex items-start gap-2.5">
                                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-700" />
                                    <div className="space-y-1">
                                        <p className="font-semibold text-sky-900">Kerahasiaan Data Pelamar</p>
                                        <p className="leading-relaxed text-sky-900/80">
                                            Seluruh data dan berkas yang diunggah disimpan secara privat dan hanya dapat
                                            diakses oleh SDM / Kepsek jenjang terkait, SDM Yayasan, Pimpinan Yayasan,
                                            dan Admin.
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-600">
                                <Info className="h-4 w-4 shrink-0 text-slate-400" />
                                <span>
                                    Butuh kembali ke halaman utama?{' '}
                                    <Link href="/" className="font-semibold text-sky-700 hover:underline">
                                        Lihat profil HRIS
                                    </Link>
                                </span>
                            </div>
                        </aside>
                    </div>
                </main>
            </div>
        </>
    );
}
