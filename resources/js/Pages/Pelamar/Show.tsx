import { type FormEvent, useEffect, useState } from 'react';
import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangle,
    Archive,
    ArrowLeft,
    CheckCircle2,
    Clock,
    Download,
    Eye,
    EyeOff,
    FileText,
    KeyRound,
    Mail,
    MessageCircle,
    Save,
    UserCheck,
} from 'lucide-react';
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
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface MasterCandidateOption {
    id: number;
    nip: string | null;
    nama: string;
    jenjang: string | null;
    unit_nama: string | null;
    status_kepegawaian: string;
}

interface PelamarShowProps {
    pendaftaran: {
        id: number;
        nama_pelamar: string;
        kontak: string;
        telepon: string | null;
        email: string | null;
        pendidikan_terakhir: string;
        posisi: string;
        status: string;
        status_label: string;
        is_final: boolean;
        tanggal_daftar: string;
        pegawai_id: number | null;
        diarsipkan_pada: string | null;
        jenjang: JenjangOption;
        berkas: Array<{
            id: number;
            jenis: string;
            nama_asli: string;
            ukuran_byte: number;
        }>;
        riwayat_status: Array<{
            id: number;
            status_lama: string | null;
            status_baru: string;
            catatan: string | null;
            pelaku: string;
            diubah_pada: string;
        }>;
    };
    statusOptions: Array<{ value: string; label: string }>;
    nextStatusOptions: Array<{ value: string; label: string }>;
    availableMasterEmployees: MasterCandidateOption[];
    mdmError: string | null;
    abilities: {
        can_update: boolean;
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

function normalizeWhatsappNumber(raw: string | null): string | null {
    if (!raw) return null;
    const digits = raw.replace(/[^0-9]/g, '');
    if (digits.length < 8) return null;
    if (digits.startsWith('0')) {
        return `62${digits.slice(1)}`;
    }
    if (digits.startsWith('62')) {
        return digits;
    }
    return `62${digits}`;
}

function buildContactTemplate(
    status: string,
    nama: string,
    posisi: string,
    jenjangNama: string,
    latestNote: string | null
): { subject: string; body: string } {
    const noteLine = latestNote ? `\n\nCatatan / Jadwal:\n${latestNote}` : '';

    switch (status) {
        case 'wawancara':
            return {
                subject: `Undangan Wawancara — ${posisi} (${jenjangNama})`,
                body: `Assalamu'alaikum ${nama},\n\nSelamat, berkas lamaran Anda untuk posisi ${posisi} (${jenjangNama}) di Yayasan Pendidikan Putra Harapan telah lolos seleksi administrasi.\n\nKami mengundang Anda untuk mengikuti tahap Wawancara.${noteLine}\n\nMohon konfirmasi kehadiran Anda dengan membalas pesan ini. Terima kasih.\n\nHormat kami,\nTim SDM Yayasan Pendidikan Putra Harapan`,
            };
        case 'diterima':
            return {
                subject: `Pemberitahuan Kelulusan Seleksi — ${posisi} (${jenjangNama})`,
                body: `Assalamu'alaikum ${nama},\n\nSelamat! Berdasarkan hasil seleksi dan wawancara, Anda dinyatakan DITERIMA untuk posisi ${posisi} (${jenjangNama}) di Yayasan Pendidikan Putra Harapan.${noteLine}\n\nSilakan menghubungi Tim SDM untuk proses pelengkapan berkas dan tanda tangan SK/kontrak kerja. Terima kasih.\n\nHormat kami,\nTim SDM Yayasan Pendidikan Putra Harapan`,
            };
        case 'ditolak':
            return {
                subject: `Pemberitahuan Hasil Seleksi — ${posisi} (${jenjangNama})`,
                body: `Assalamu'alaikum ${nama},\n\nTerima kasih atas partisipasi Anda dalam proses seleksi posisi ${posisi} (${jenjangNama}) di Yayasan Pendidikan Putra Harapan.\n\nDengan berat hati kami sampaikan bahwa untuk saat ini Anda belum dapat melanjutkan ke tahap berikutnya.${noteLine}\n\nSemoga sukses di kesempatan mendatang. Terima kasih.\n\nHormat kami,\nTim SDM Yayasan Pendidikan Putra Harapan`,
            };
        case 'seleksi_administrasi':
            return {
                subject: `Informasi Seleksi Administrasi — ${posisi} (${jenjangNama})`,
                body: `Assalamu'alaikum ${nama},\n\nKami menginformasikan bahwa lamaran Anda untuk posisi ${posisi} (${jenjangNama}) di Yayasan Pendidikan Putra Harapan saat ini sedang dalam tahap Seleksi Administrasi.${noteLine}\n\nHasil pemeriksaan berkas akan kami informasikan kembali. Terima kasih.\n\nHormat kami,\nTim SDM Yayasan Pendidikan Putra Harapan`,
            };
        default:
            return {
                subject: `Konfirmasi Pendaftaran — ${posisi} (${jenjangNama})`,
                body: `Assalamu'alaikum ${nama},\n\nTerima kasih telah mendaftar untuk posisi ${posisi} (${jenjangNama}) di Yayasan Pendidikan Putra Harapan. Lamaran Anda telah kami terima dan akan segera diproses.\n\nHormat kami,\nTim SDM Yayasan Pendidikan Putra Harapan`,
            };
    }
}

export default function PelamarShow({
    pendaftaran,
    nextStatusOptions,
    availableMasterEmployees,
    mdmError,
    abilities,
}: PelamarShowProps) {
    const [openArchiveDialog, setOpenArchiveDialog] = useState(false);
    const [openConvertDialog, setOpenConvertDialog] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const latestNote = pendaftaran.riwayat_status[0]?.catatan ?? null;
    const defaultTemplate = buildContactTemplate(
        pendaftaran.status,
        pendaftaran.nama_pelamar,
        pendaftaran.posisi,
        pendaftaran.jenjang.nama,
        latestNote
    );
    const [contactMessage, setContactMessage] = useState(defaultTemplate.body);

    const guessedKategori: 'guru' | 'karyawan' = pendaftaran.posisi.toLowerCase().includes('guru')
        ? 'guru'
        : 'karyawan';
    const kontakTrimmed = pendaftaran.kontak.trim();
    const kontakIsEmail = kontakTrimmed.includes('@');
    const initialTelepon =
        pendaftaran.telepon ?? (kontakIsEmail ? '' : kontakTrimmed.replace(/[^0-9+]/g, ''));
    const initialEmail = pendaftaran.email ?? (kontakIsEmail ? kontakTrimmed : '');
    const waNumber = normalizeWhatsappNumber(initialTelepon || null);

    const statusForm = useForm({
        status: nextStatusOptions[0]?.value ?? '',
        catatan: '',
    });

    useEffect(() => {
        statusForm.setData('status', nextStatusOptions[0]?.value ?? '');
        const refreshed = buildContactTemplate(
            pendaftaran.status,
            pendaftaran.nama_pelamar,
            pendaftaran.posisi,
            pendaftaran.jenjang.nama,
            pendaftaran.riwayat_status[0]?.catatan ?? null
        );
        setContactMessage(refreshed.body);
    }, [pendaftaran.status, pendaftaran.riwayat_status.length]);

    // Mode 1: Daftarkan ke MDM (POST /v1/guru atau /v1/karyawan) + otomatis jadi Pegawai HRIS
    const convertMdmForm = useForm({
        mode: 'buat_mdm',
        kategori: guessedKategori,
        role: guessedKategori === 'guru' ? 'guru' : 'staf',
        nama: pendaftaran.nama_pelamar,
        nik: '',
        jenis_kelamin: 'L' as 'L' | 'P',
        tempat_lahir: '',
        tanggal_lahir: '',
        telepon: initialTelepon,
        email: initialEmail,
        alamat: '',
        status_kepegawaian: 'kontrak',
        tanggal_mulai_kerja: new Date().toISOString().slice(0, 10),
        nip: '',
        nuptk: '',
        password: '',
    });

    // Mode 2: Tautkan ke ID MDM yang sudah ada
    const convertLinkForm = useForm({
        mode: 'tautkan',
        rujukan_master_id: availableMasterEmployees[0] ? String(availableMasterEmployees[0].id) : '',
        status_kepegawaian: 'kontrak',
        tanggal_mulai_kerja: new Date().toISOString().slice(0, 10),
    });

    const handleStatusSubmit = (e: FormEvent) => {
        e.preventDefault();
        statusForm.patch(`/pelamar/${pendaftaran.id}/status`, {
            preserveScroll: true,
            onSuccess: () => statusForm.setData('catatan', ''),
        });
    };

    const handleChangeKategori = (nextKategori: 'guru' | 'karyawan') => {
        convertMdmForm.setData({
            ...convertMdmForm.data,
            kategori: nextKategori,
            role: nextKategori === 'guru' ? 'guru' : 'staf',
        });
    };

    const handleConvertMdmSubmit = (e: FormEvent) => {
        e.preventDefault();
        convertMdmForm.post(`/pelamar/${pendaftaran.id}/terima-pegawai`, {
            onSuccess: () => setOpenConvertDialog(false),
        });
    };

    const handleConvertLinkSubmit = (e: FormEvent) => {
        e.preventDefault();
        convertLinkForm.post(`/pelamar/${pendaftaran.id}/terima-pegawai`, {
            onSuccess: () => setOpenConvertDialog(false),
        });
    };

    const handleArchive = () => {
        router.post(`/pelamar/${pendaftaran.id}/arsip`, {}, {
            onFinish: () => setOpenArchiveDialog(false),
        });
    };

    const mdmConvertError = (convertMdmForm.errors as Record<string, string | undefined>).mdm;

    return (
        <AppLayout
            title={`Detail Pelamar #${pendaftaran.id}`}
            description={`${pendaftaran.nama_pelamar} · ${pendaftaran.posisi} (${pendaftaran.jenjang.kode})`}
        >
            <Head title={`Detail Pelamar — ${pendaftaran.nama_pelamar}`} />

            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href="/pelamar">
                        <ArrowLeft className="h-4 w-4" />
                        Kembali ke Daftar Pelamar
                    </Link>
                </Button>

                {abilities.can_archive && (
                    <Dialog open={openArchiveDialog} onOpenChange={setOpenArchiveDialog}>
                        <DialogTrigger asChild>
                            <Button variant="destructive" size="sm">
                                <Archive className="h-4 w-4" />
                                Arsipkan Pelamar
                            </Button>
                        </DialogTrigger>
                        <DialogContent>
                            <DialogHeader>
                                <DialogTitle>Konfirmasi Pengarsipan</DialogTitle>
                                <DialogDescription>
                                    Data pelamar <strong>{pendaftaran.nama_pelamar}</strong> akan dipindahkan ke arsip
                                    (tidak dihapus permanen) dan tidak lagi tampil di daftar aktif (FR-19).
                                </DialogDescription>
                            </DialogHeader>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setOpenArchiveDialog(false)}>
                                    Batal
                                </Button>
                                <Button variant="destructive" onClick={handleArchive}>
                                    Ya, Arsipkan
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                )}
            </div>

            {pendaftaran.diarsipkan_pada && (
                <Alert>
                    <Archive className="h-4 w-4" />
                    <AlertTitle>Data Diarsipkan</AlertTitle>
                    <AlertDescription>
                        Data pelamar ini telah diarsipkan pada {pendaftaran.diarsipkan_pada}.
                    </AlertDescription>
                </Alert>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
                <div className="space-y-6 lg:col-span-2">
                    <Card>
                        <CardHeader>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <CardTitle>Informasi Pendaftaran</CardTitle>
                                <Badge>{pendaftaran.status_label}</Badge>
                            </div>
                        </CardHeader>
                        <CardContent>
                            <dl className="grid gap-3 text-sm sm:grid-cols-2">
                                <div>
                                    <dt className="text-muted-foreground">Nama Lengkap</dt>
                                    <dd className="font-medium">{pendaftaran.nama_pelamar}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Nomor Telepon</dt>
                                    <dd className="font-medium">{pendaftaran.telepon ?? '—'}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Alamat Surel (Email)</dt>
                                    <dd className="font-medium">{pendaftaran.email ?? '—'}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Jenjang Tujuan</dt>
                                    <dd className="font-medium">
                                        {pendaftaran.jenjang.kode} — {pendaftaran.jenjang.nama}
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Posisi Dilamar</dt>
                                    <dd className="font-medium">{pendaftaran.posisi}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Pendidikan Terakhir</dt>
                                    <dd className="font-medium">{pendaftaran.pendidikan_terakhir}</dd>
                                </div>
                                <div>
                                    <dt className="text-muted-foreground">Tanggal Daftar</dt>
                                    <dd className="font-medium">{pendaftaran.tanggal_daftar}</dd>
                                </div>
                            </dl>

                            {pendaftaran.pegawai_id && (
                                <div className="mt-4 flex items-center justify-between rounded-md border bg-muted/30 p-3">
                                    <div className="text-sm">
                                        Pelamar ini sudah dijadikan <strong>Pegawai Operasional HRIS</strong>.
                                    </div>
                                    <Button size="sm" asChild>
                                        <Link href={`/pegawai/${pendaftaran.pegawai_id}`}>Lihat Profil Pegawai</Link>
                                    </Button>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Berkas Persyaratan (Privat)</CardTitle>
                            <CardDescription>
                                Berkas hanya dapat diunduh oleh peran berwenang pada jenjang terkait (NFR-02).
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {pendaftaran.berkas.length === 0 ? (
                                <p className="text-sm text-muted-foreground">Belum ada berkas yang diunggah.</p>
                            ) : (
                                <ul className="space-y-2">
                                    {pendaftaran.berkas.map((file) => (
                                        <li
                                            key={file.id}
                                            className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3 text-sm"
                                        >
                                            <div className="flex items-center gap-2">
                                                <FileText className="h-4 w-4 text-muted-foreground" />
                                                <div>
                                                    <div className="font-medium">{file.jenis}</div>
                                                    <div className="text-xs text-muted-foreground">
                                                        {file.nama_asli} ({Math.max(1, Math.round(file.ukuran_byte / 1024))} KB)
                                                    </div>
                                                </div>
                                            </div>
                                            <Button size="sm" variant="outline" asChild>
                                                <a href={`/pelamar/${pendaftaran.id}/berkas/${file.id}`}>
                                                    <Download className="h-3.5 w-3.5" />
                                                    Unduh
                                                </a>
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <Clock className="h-4 w-4" />
                                Riwayat Perubahan Status (FR-09)
                            </CardTitle>
                            <CardDescription>Setiap perubahan status tercatat bersama pelaku dan waktu.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ol className="space-y-3">
                                {pendaftaran.riwayat_status.map((log) => (
                                    <li key={log.id} className="rounded-md border bg-muted/20 p-3 text-sm">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                            <div className="font-medium">
                                                {log.status_lama ? `${log.status_lama} → ` : ''}
                                                {log.status_baru}
                                            </div>
                                            <span className="font-mono text-xs text-muted-foreground">
                                                {log.diubah_pada}
                                            </span>
                                        </div>
                                        <div className="mt-1 text-xs text-muted-foreground">Pelaku: {log.pelaku}</div>
                                        {log.catatan && <p className="mt-1.5 text-xs">{log.catatan}</p>}
                                    </li>
                                ))}
                            </ol>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    {abilities.can_update && (
                        <Card>
                            <CardHeader>
                                <CardTitle className="text-base">Tahap Seleksi Pelamar</CardTitle>
                                <CardDescription>
                                    Alur seleksi berjalan searah: Terdaftar → Seleksi Administrasi → Wawancara →
                                    Diterima / Ditolak.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {pendaftaran.is_final || nextStatusOptions.length === 0 ? (
                                    <div className="rounded-md border bg-muted/40 p-3 text-sm">
                                        <div className="flex items-center gap-2 font-medium">
                                            <CheckCircle2 className="h-4 w-4 text-primary" />
                                            Seleksi Selesai ({pendaftaran.status_label})
                                        </div>
                                        <p className="mt-1 text-xs text-muted-foreground">
                                            Status <strong>{pendaftaran.status_label}</strong> bersifat final dan tidak
                                            dapat dikembalikan ke tahap sebelumnya.
                                        </p>
                                    </div>
                                ) : (
                                    <form onSubmit={handleStatusSubmit} className="space-y-3">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="status">Lanjutkan ke Tahap Berikutnya *</Label>
                                            <NativeSelect
                                                id="status"
                                                value={statusForm.data.status}
                                                onChange={(e) => statusForm.setData('status', e.target.value)}
                                                required
                                            >
                                                {nextStatusOptions.map((opt) => (
                                                    <option key={opt.value} value={opt.value}>
                                                        {opt.label}
                                                    </option>
                                                ))}
                                            </NativeSelect>
                                            {statusForm.errors.status && (
                                                <p className="text-xs text-destructive">{statusForm.errors.status}</p>
                                            )}
                                        </div>

                                        <div className="space-y-1.5">
                                            <Label htmlFor="catatan">
                                                {statusForm.data.status === 'wawancara'
                                                    ? 'Jadwal & Lokasi Wawancara (Opsional)'
                                                    : 'Catatan (Opsional)'}
                                            </Label>
                                            <Textarea
                                                id="catatan"
                                                placeholder={
                                                    statusForm.data.status === 'wawancara'
                                                        ? 'Contoh: Senin, 15 Des 2026 pukul 09.00 WIB di Ruang Rapat Yayasan'
                                                        : 'Catatan hasil seleksi administrasi / wawancara...'
                                                }
                                                value={statusForm.data.catatan}
                                                onChange={(e) => statusForm.setData('catatan', e.target.value)}
                                            />
                                        </div>

                                        <Button type="submit" className="w-full" disabled={statusForm.processing}>
                                            Simpan Perubahan Status
                                        </Button>
                                    </form>
                                )}
                            </CardContent>
                        </Card>
                    )}

                    <Card>
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2 text-base">
                                <MessageCircle className="h-4 w-4" />
                                Hubungi Pelamar (WhatsApp / Email)
                            </CardTitle>
                            <CardDescription>
                                Kirim undangan wawancara atau informasi status{' '}
                                <strong>{pendaftaran.status_label}</strong> sekali klik ke pelamar.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="space-y-1.5">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="contact_message" className="text-xs">
                                        Isi Pesan (dapat disesuaikan sebelum dikirim)
                                    </Label>
                                    <button
                                        type="button"
                                        className="text-[11px] text-primary underline-offset-2 hover:underline"
                                        onClick={() => setContactMessage(defaultTemplate.body)}
                                    >
                                        Reset template
                                    </button>
                                </div>
                                <Textarea
                                    id="contact_message"
                                    rows={6}
                                    className="text-xs"
                                    value={contactMessage}
                                    onChange={(e) => setContactMessage(e.target.value)}
                                />
                            </div>

                            <div className="grid gap-2 sm:grid-cols-2">
                                {waNumber ? (
                                    <Button type="button" variant="default" size="sm" asChild>
                                        <a
                                            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(contactMessage)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <MessageCircle className="h-4 w-4" />
                                            Kirim WhatsApp
                                        </a>
                                    </Button>
                                ) : (
                                    <Button type="button" variant="outline" size="sm" disabled>
                                        <MessageCircle className="h-4 w-4" />
                                        No. WA Kosong
                                    </Button>
                                )}

                                {initialEmail ? (
                                    <Button type="button" variant="outline" size="sm" asChild>
                                        <a
                                            href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(initialEmail)}&su=${encodeURIComponent(defaultTemplate.subject)}&body=${encodeURIComponent(contactMessage)}`}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                        >
                                            <Mail className="h-4 w-4" />
                                            Kirim via Gmail
                                        </a>
                                    </Button>
                                ) : (
                                    <Button type="button" variant="outline" size="sm" disabled>
                                        <Mail className="h-4 w-4" />
                                        Email Kosong
                                    </Button>
                                )}
                            </div>
                        </CardContent>
                    </Card>

                    {abilities.can_update && pendaftaran.status === 'diterima' && !pendaftaran.pegawai_id && (
                        <Card className="border-primary/40">
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <UserCheck className="h-4 w-4" />
                                    Jadikan Pegawai (FR-10)
                                </CardTitle>
                                <CardDescription>
                                    Pendidikan terakhir (<strong>{pendaftaran.pendidikan_terakhir}</strong>) dan jenjang
                                    (<strong>{pendaftaran.jenjang.kode}</strong>) otomatis terbawa. Lengkapi identitas
                                    resmi untuk langsung mendaftarkannya ke Master Data (MDM) dan menjadikannya pegawai
                                    HRIS.
                                </CardDescription>
                            </CardHeader>
                            <CardContent className="space-y-3">
                                {mdmError && (
                                    <Alert variant="destructive">
                                        <AlertTriangle className="h-4 w-4" />
                                        <AlertDescription className="text-xs">{mdmError}</AlertDescription>
                                    </Alert>
                                )}

                                <Dialog
                                    open={openConvertDialog}
                                    onOpenChange={(open) => {
                                        setOpenConvertDialog(open);
                                        if (!open) {
                                            convertMdmForm.clearErrors();
                                            convertLinkForm.clearErrors();
                                        }
                                    }}
                                >
                                    <DialogTrigger asChild>
                                        <Button className="w-full">
                                            <UserCheck className="h-4 w-4" />
                                            Lengkapi Identitas &amp; Jadikan Pegawai
                                        </Button>
                                    </DialogTrigger>
                                    <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
                                        <DialogHeader>
                                            <DialogTitle>Jadikan Pelamar Sebagai Pegawai</DialogTitle>
                                            <DialogDescription>
                                                Pelamar <strong>{pendaftaran.nama_pelamar}</strong> · Jenjang{' '}
                                                <strong>{pendaftaran.jenjang.kode}</strong> · Pendidikan{' '}
                                                <strong>{pendaftaran.pendidikan_terakhir}</strong>.
                                            </DialogDescription>
                                        </DialogHeader>

                                        <Tabs defaultValue="buat-mdm" className="w-full">
                                            <TabsList className="grid w-full grid-cols-2">
                                                <TabsTrigger value="buat-mdm">Daftarkan ke MDM &amp; HRIS</TabsTrigger>
                                                <TabsTrigger value="tautkan">Tautkan ID MDM yang Ada</TabsTrigger>
                                            </TabsList>

                                            <TabsContent value="buat-mdm" className="pt-2">
                                                <form onSubmit={handleConvertMdmSubmit} className="space-y-4">
                                                    {mdmConvertError && (
                                                        <Alert variant="destructive">
                                                            <AlertTriangle className="h-4 w-4" />
                                                            <AlertDescription>{mdmConvertError}</AlertDescription>
                                                        </Alert>
                                                    )}

                                                    <div className="rounded-md border bg-muted/30 p-3">
                                                        <div className="grid gap-3 sm:grid-cols-2">
                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="cv_kategori">Kategori MDM *</Label>
                                                                <NativeSelect
                                                                    id="cv_kategori"
                                                                    value={convertMdmForm.data.kategori}
                                                                    onChange={(e) =>
                                                                        handleChangeKategori(
                                                                            e.target.value as 'guru' | 'karyawan'
                                                                        )
                                                                    }
                                                                    required
                                                                >
                                                                    <option value="guru">Guru (/v1/guru)</option>
                                                                    <option value="karyawan">
                                                                        Karyawan (/v1/karyawan)
                                                                    </option>
                                                                </NativeSelect>
                                                            </div>

                                                            <div className="space-y-1.5">
                                                                <Label htmlFor="cv_role">Peran di MDM *</Label>
                                                                {convertMdmForm.data.kategori === 'guru' ? (
                                                                    <Input id="cv_role" value="Guru" disabled readOnly />
                                                                ) : (
                                                                    <NativeSelect
                                                                        id="cv_role"
                                                                        value={convertMdmForm.data.role}
                                                                        onChange={(e) =>
                                                                            convertMdmForm.setData(
                                                                                'role',
                                                                                e.target.value
                                                                            )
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
                                                            Hanya mengirim <strong>1 kali</strong> ke{' '}
                                                            <code className="rounded bg-muted px-1">
                                                                {convertMdmForm.data.kategori === 'guru'
                                                                    ? 'POST /v1/guru'
                                                                    : 'POST /v1/karyawan'}
                                                            </code>
                                                            , lalu ID baru dari MDM langsung ditautkan ke HRIS.
                                                        </p>
                                                    </div>

                                                    <div className="grid gap-3 sm:grid-cols-2">
                                                        <div className="space-y-1.5 sm:col-span-2">
                                                            <Label htmlFor="cv_nama">Nama Lengkap *</Label>
                                                            <Input
                                                                id="cv_nama"
                                                                value={convertMdmForm.data.nama}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('nama', e.target.value)
                                                                }
                                                                required
                                                            />
                                                            {convertMdmForm.errors.nama && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.nama}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_nik">NIK *</Label>
                                                            <Input
                                                                id="cv_nik"
                                                                placeholder="16 digit NIK"
                                                                value={convertMdmForm.data.nik}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('nik', e.target.value)
                                                                }
                                                                required
                                                            />
                                                            {convertMdmForm.errors.nik && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.nik}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_jk">Jenis Kelamin *</Label>
                                                            <NativeSelect
                                                                id="cv_jk"
                                                                value={convertMdmForm.data.jenis_kelamin}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData(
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
                                                            <Label htmlFor="cv_tempat_lahir">Tempat Lahir</Label>
                                                            <Input
                                                                id="cv_tempat_lahir"
                                                                placeholder="Purwokerto"
                                                                value={convertMdmForm.data.tempat_lahir}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData(
                                                                        'tempat_lahir',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            />
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_tgl_lahir">Tanggal Lahir *</Label>
                                                            <Input
                                                                id="cv_tgl_lahir"
                                                                type="date"
                                                                value={convertMdmForm.data.tanggal_lahir}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData(
                                                                        'tanggal_lahir',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                required
                                                            />
                                                            {convertMdmForm.errors.tanggal_lahir && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.tanggal_lahir}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_email">Surel (Email) *</Label>
                                                            <Input
                                                                id="cv_email"
                                                                type="email"
                                                                placeholder="nama@putraharapan.my.id"
                                                                value={convertMdmForm.data.email}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('email', e.target.value)
                                                                }
                                                                required
                                                            />
                                                            {convertMdmForm.errors.email && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.email}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_telepon">Telepon *</Label>
                                                            <Input
                                                                id="cv_telepon"
                                                                placeholder="081234567890"
                                                                value={convertMdmForm.data.telepon}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('telepon', e.target.value)
                                                                }
                                                                required
                                                            />
                                                            {convertMdmForm.errors.telepon && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.telepon}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_status">Status Kepegawaian *</Label>
                                                            <NativeSelect
                                                                id="cv_status"
                                                                value={convertMdmForm.data.status_kepegawaian}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData(
                                                                        'status_kepegawaian',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                <option value="tetap">Tetap</option>
                                                                <option value="kontrak">Kontrak</option>
                                                                <option value="honorer">Honorer</option>
                                                            </NativeSelect>
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_tgl_mulai">Tanggal Mulai Kerja *</Label>
                                                            <Input
                                                                id="cv_tgl_mulai"
                                                                type="date"
                                                                value={convertMdmForm.data.tanggal_mulai_kerja}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData(
                                                                        'tanggal_mulai_kerja',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                required
                                                            />
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_nip">NIP (Opsional)</Label>
                                                            <Input
                                                                id="cv_nip"
                                                                value={convertMdmForm.data.nip}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('nip', e.target.value)
                                                                }
                                                            />
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="cv_nuptk">NUPTK (Opsional)</Label>
                                                            <Input
                                                                id="cv_nuptk"
                                                                value={convertMdmForm.data.nuptk}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('nuptk', e.target.value)
                                                                }
                                                            />
                                                        </div>

                                                        <div className="space-y-1.5 sm:col-span-2">
                                                            <div className="flex items-center justify-between gap-2">
                                                                <Label htmlFor="cv_password">
                                                                    Kata Sandi Awal Akun MDM * (min. 6 karakter)
                                                                </Label>
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="sm"
                                                                    className="h-7 text-xs"
                                                                    onClick={() => {
                                                                        convertMdmForm.setData(
                                                                            'password',
                                                                            generateTemporaryPassword()
                                                                        );
                                                                        setShowPassword(true);
                                                                    }}
                                                                >
                                                                    <KeyRound className="h-3.5 w-3.5" />
                                                                    Isi Sandi Sementara
                                                                </Button>
                                                            </div>
                                                            <div className="flex gap-2">
                                                                <Input
                                                                    id="cv_password"
                                                                    type={showPassword ? 'text' : 'password'}
                                                                    placeholder="Masukkan sandi awal atau klik Isi Sandi Sementara"
                                                                    value={convertMdmForm.data.password}
                                                                    onChange={(e) =>
                                                                        convertMdmForm.setData(
                                                                            'password',
                                                                            e.target.value
                                                                        )
                                                                    }
                                                                    minLength={6}
                                                                    required
                                                                />
                                                                <Button
                                                                    type="button"
                                                                    variant="outline"
                                                                    size="icon"
                                                                    onClick={() => setShowPassword((prev) => !prev)}
                                                                >
                                                                    {showPassword ? (
                                                                        <EyeOff className="h-4 w-4" />
                                                                    ) : (
                                                                        <Eye className="h-4 w-4" />
                                                                    )}
                                                                </Button>
                                                            </div>
                                                            {convertMdmForm.errors.password && (
                                                                <p className="text-xs text-destructive">
                                                                    {convertMdmForm.errors.password}
                                                                </p>
                                                            )}
                                                        </div>

                                                        <div className="space-y-1.5 sm:col-span-2">
                                                            <Label htmlFor="cv_alamat">Alamat (Opsional)</Label>
                                                            <Textarea
                                                                id="cv_alamat"
                                                                rows={2}
                                                                value={convertMdmForm.data.alamat}
                                                                onChange={(e) =>
                                                                    convertMdmForm.setData('alamat', e.target.value)
                                                                }
                                                            />
                                                        </div>
                                                    </div>

                                                    <DialogFooter>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            onClick={() => setOpenConvertDialog(false)}
                                                            disabled={convertMdmForm.processing}
                                                        >
                                                            Batal
                                                        </Button>
                                                        <Button type="submit" disabled={convertMdmForm.processing}>
                                                            <Save className="h-4 w-4" />
                                                            {convertMdmForm.processing
                                                                ? 'Mengirim ke MDM...'
                                                                : 'Kirim ke MDM & Jadikan Pegawai'}
                                                        </Button>
                                                    </DialogFooter>
                                                </form>
                                            </TabsContent>

                                            <TabsContent value="tautkan" className="pt-2">
                                                <form onSubmit={handleConvertLinkSubmit} className="space-y-4">
                                                    {availableMasterEmployees.length > 0 && (
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="master_picker">
                                                                Pilih dari Master Data Belum Tertaut
                                                            </Label>
                                                            <NativeSelect
                                                                id="master_picker"
                                                                value={convertLinkForm.data.rujukan_master_id}
                                                                onChange={(e) =>
                                                                    convertLinkForm.setData(
                                                                        'rujukan_master_id',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                <option value="">
                                                                    -- Pilih karyawan Master Data --
                                                                </option>
                                                                {availableMasterEmployees.map((emp) => (
                                                                    <option key={emp.id} value={emp.id}>
                                                                        #{emp.id} — {emp.nama} ({emp.jenjang ?? '-'})
                                                                    </option>
                                                                ))}
                                                            </NativeSelect>
                                                        </div>
                                                    )}

                                                    <div className="space-y-1.5">
                                                        <Label htmlFor="rujukan_master_id">
                                                            ID Rujukan Master Data *
                                                        </Label>
                                                        <Input
                                                            id="rujukan_master_id"
                                                            type="number"
                                                            min={1}
                                                            placeholder="Masukkan ID Karyawan MDM"
                                                            value={convertLinkForm.data.rujukan_master_id}
                                                            onChange={(e) =>
                                                                convertLinkForm.setData(
                                                                    'rujukan_master_id',
                                                                    e.target.value
                                                                )
                                                            }
                                                            required
                                                        />
                                                        {convertLinkForm.errors.rujukan_master_id && (
                                                            <p className="text-xs text-destructive">
                                                                {convertLinkForm.errors.rujukan_master_id}
                                                            </p>
                                                        )}
                                                    </div>

                                                    <div className="grid gap-4 sm:grid-cols-2">
                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="link_status_kepegawaian">
                                                                Status Kepegawaian *
                                                            </Label>
                                                            <NativeSelect
                                                                id="link_status_kepegawaian"
                                                                value={convertLinkForm.data.status_kepegawaian}
                                                                onChange={(e) =>
                                                                    convertLinkForm.setData(
                                                                        'status_kepegawaian',
                                                                        e.target.value
                                                                    )
                                                                }
                                                            >
                                                                <option value="tetap">Tetap</option>
                                                                <option value="kontrak">Kontrak</option>
                                                                <option value="honorer">Honorer</option>
                                                            </NativeSelect>
                                                        </div>

                                                        <div className="space-y-1.5">
                                                            <Label htmlFor="link_tanggal_mulai_kerja">
                                                                Tanggal Mulai Kerja *
                                                            </Label>
                                                            <Input
                                                                id="link_tanggal_mulai_kerja"
                                                                type="date"
                                                                value={convertLinkForm.data.tanggal_mulai_kerja}
                                                                onChange={(e) =>
                                                                    convertLinkForm.setData(
                                                                        'tanggal_mulai_kerja',
                                                                        e.target.value
                                                                    )
                                                                }
                                                                required
                                                            />
                                                        </div>
                                                    </div>

                                                    <DialogFooter>
                                                        <Button
                                                            type="button"
                                                            variant="outline"
                                                            onClick={() => setOpenConvertDialog(false)}
                                                            disabled={convertLinkForm.processing}
                                                        >
                                                            Batal
                                                        </Button>
                                                        <Button type="submit" disabled={convertLinkForm.processing}>
                                                            Konversi Menjadi Pegawai
                                                        </Button>
                                                    </DialogFooter>
                                                </form>
                                            </TabsContent>
                                        </Tabs>
                                    </DialogContent>
                                </Dialog>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </div>
        </AppLayout>
    );
}
