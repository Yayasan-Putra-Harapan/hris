import { Head, Link, usePage } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, CheckCircle2, Printer, UserRound } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { JenjangOption, SharedPageProps } from '@/types/hris';
import EditBiodataDialog, { type MasterBiodataSource } from './components/EditBiodataDialog';

interface BiodataProps {
    pegawai: {
        id: number;
        rujukan_master_id: number;
        status_kepegawaian: string;
        tanggal_mulai_kerja: string;
        pendidikan_terakhir: string | null;
        diarsipkan_pada: string | null;
        jenjang: JenjangOption;
    };
    master: (MasterBiodataSource & {
        unit: {
            kode_unit: string;
            nama_unit: string;
            jenjang: string;
        } | null;
    }) | null;
    metrics: {
        lama_kerja_label: string;
        masa_menjabat_label: string;
        jumlah_pelatihan_selesai: number;
        total_jam_pelatihan: number;
        sertifikasi_berlaku_count: number;
        kandidat_aktif: boolean;
    };
    jabatanAktif: Array<{
        id: number;
        nama: string;
        tanggal_efektif: string | null;
    }>;
    guruMapelList: Array<{
        id: number;
        mapel_nama: string;
        kelas_nama: string;
        tahun_ajaran: string | null;
    }>;
    kontrakSkList: Array<{
        id: number;
        nomor_sk: string;
        jenis: string;
        tanggal_mulai: string | null;
        tanggal_berakhir: string | null;
        status: string;
    }>;
    riwayatJabatanList: Array<{
        id: number;
        jenis_perubahan: string;
        jabatan_baru_nama: string;
        tanggal_efektif: string | null;
        tanggal_selesai: string | null;
    }>;
    pelatihanList: Array<{
        id: number;
        nama_pelatihan: string;
        penyelenggara: string | null;
        tanggal_mulai: string | null;
        durasi_jam: number | null;
        status: string;
    }>;
    sertifikasiList: Array<{
        id: number;
        jenis: string;
        nomor: string | null;
        tanggal_terbit: string | null;
        masa_berlaku: string | null;
        status_efektif: string;
    }>;
    jenjangList: JenjangOption[];
    pendidikanOptions: string[];
    mdmError: string | null;
    printedAt: string;
    abilities: {
        can_edit_biodata: boolean;
    };
}

function formatKategori(kategori?: string): string {
    if (kategori === 'guru') return 'Guru';
    if (kategori === 'guru_dan_karyawan') return 'Guru & Karyawan';
    return 'Karyawan';
}

export default function PegawaiBiodata({
    pegawai,
    master,
    metrics,
    jabatanAktif,
    guruMapelList,
    kontrakSkList,
    riwayatJabatanList,
    pelatihanList,
    sertifikasiList,
    jenjangList,
    pendidikanOptions,
    mdmError,
    printedAt,
    abilities,
}: BiodataProps) {
    const { flash } = usePage<SharedPageProps>().props;
    const namaTampil = master?.nama ?? `Pegawai Rujukan #${pegawai.rujukan_master_id}`;
    const tempatTanggalLahir = master
        ? [master.tempat_lahir, master.tanggal_lahir ? master.tanggal_lahir.slice(0, 10) : null]
              .filter(Boolean)
              .join(', ') || '-'
        : '-';

    return (
        <div className="min-h-screen bg-slate-100 py-6 print:bg-white print:py-0">
            <Head title={`Biodata — ${namaTampil}`} />

            {/* Toolbar aksi (disembunyikan saat cetak) */}
            <div className="mx-auto mb-4 flex max-w-[210mm] flex-wrap items-center justify-between gap-2 px-4 print:hidden sm:px-0">
                <Button variant="outline" size="sm" asChild>
                    <Link href={`/pegawai/${pegawai.id}`}>
                        <ArrowLeft className="h-4 w-4" />
                        Kembali ke Detail Pegawai
                    </Link>
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                    {abilities.can_edit_biodata && master && (
                        <EditBiodataDialog
                            pegawaiId={pegawai.id}
                            pegawaiJenjangId={pegawai.jenjang.id}
                            pegawaiStatus={pegawai.status_kepegawaian}
                            pegawaiTanggalMulai={pegawai.tanggal_mulai_kerja}
                            pegawaiPendidikan={pegawai.pendidikan_terakhir}
                            master={master}
                            jenjangList={jenjangList}
                            pendidikanOptions={pendidikanOptions}
                            triggerLabel="Edit Pegawai"
                            triggerVariant="outline"
                        />
                    )}
                    <Button size="sm" onClick={() => window.print()}>
                        <Printer className="h-4 w-4" />
                        Cetak / Simpan PDF
                    </Button>
                </div>
            </div>

            {/* Notifikasi flash (disembunyikan saat cetak) */}
            <div className="mx-auto mb-4 max-w-[210mm] space-y-2 px-4 print:hidden sm:px-0">
                {flash?.success && (
                    <Alert>
                        <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        <AlertDescription>{flash.success}</AlertDescription>
                    </Alert>
                )}
                {(flash?.error || mdmError) && (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription>{flash?.error ?? mdmError}</AlertDescription>
                    </Alert>
                )}
            </div>

            {/* Lembar Biodata A4 siap cetak */}
            <article className="mx-auto max-w-[210mm] border border-slate-200 bg-white px-8 py-8 text-slate-900 shadow-sm print:max-w-none print:border-0 print:px-6 print:py-4 print:shadow-none">
                {/* Kop Surat Yayasan */}
                <header className="flex items-center gap-4 border-b-2 border-slate-800 pb-4">
                    <img
                        src="/images/logo-putra-harapan.jpg"
                        alt="Logo Yayasan Pendidikan Putra Harapan"
                        className="h-16 w-16 shrink-0 rounded-md object-contain"
                    />
                    <div className="flex-1 text-center">
                        <p className="text-xs font-semibold uppercase tracking-widest text-slate-600">
                            Yayasan Pendidikan Putra Harapan
                        </p>
                        <h1 className="text-xl font-bold uppercase tracking-wide text-slate-900">
                            Biodata Pegawai &amp; Tenaga Pendidik
                        </h1>
                        <p className="text-xs text-slate-600">
                            Sistem Informasi Sumber Daya Manusia (HRIS) · Terintegrasi Master Data Yayasan
                        </p>
                    </div>
                    <div className="hidden w-16 shrink-0 sm:block" />
                </header>

                {/* Ringkasan Profil + Pas Foto */}
                <section className="mt-6 flex flex-col gap-5 sm:flex-row sm:items-start">
                    <div className="flex h-36 w-28 shrink-0 items-center justify-center overflow-hidden rounded border border-slate-300 bg-slate-50">
                        {master?.foto_url ? (
                            <img
                                src={master.foto_url}
                                alt={namaTampil}
                                className="h-full w-full object-cover"
                            />
                        ) : (
                            <div className="flex flex-col items-center gap-1 text-slate-400">
                                <UserRound className="h-10 w-10" />
                                <span className="text-[10px]">Foto 3×4</span>
                            </div>
                        )}
                    </div>

                    <div className="flex-1 space-y-1">
                        <h2 className="text-lg font-bold text-slate-900">{namaTampil}</h2>
                        <p className="text-sm text-slate-700">
                            {formatKategori(master?.kategori)} · Peran:{' '}
                            <span className="font-medium capitalize">
                                {(master?.roles && master.roles.length > 0
                                    ? master.roles.join(', ')
                                    : master?.role ?? '-'
                                ).replace(/_/g, ' ')}
                            </span>
                        </p>
                        <p className="text-sm text-slate-700">
                            Unit / Jenjang:{' '}
                            <span className="font-medium">
                                {master?.unit?.nama_unit ?? pegawai.jenjang.nama} ({pegawai.jenjang.kode})
                            </span>
                        </p>
                        <p className="text-xs text-slate-500">
                            ID HRIS #{pegawai.id} · Rujukan Master Data #{pegawai.rujukan_master_id} · Status:{' '}
                            <strong className="text-slate-700">
                                {metrics.kandidat_aktif ? 'Aktif' : 'Nonaktif / Diarsipkan'}
                            </strong>
                        </p>
                    </div>
                </section>

                {/* Bagian A: Identitas Pribadi */}
                <section className="mt-6">
                    <h3 className="mb-2 border-b border-slate-300 pb-1 text-sm font-bold uppercase tracking-wide text-slate-800">
                        A. Identitas Pribadi (Sumber: Master Data)
                    </h3>
                    <table className="w-full border-collapse text-sm">
                        <tbody>
                            <tr className="border-b border-slate-100">
                                <td className="w-48 py-1.5 font-medium text-slate-600">Nama Lengkap</td>
                                <td className="w-4 py-1.5">:</td>
                                <td className="py-1.5 font-semibold">{namaTampil}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">NIK</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">{master?.nik || '-'}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">NIP / NUPTK</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">
                                    {master?.nip || '-'} / {master?.nuptk || '-'}
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Jenis Kelamin</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">
                                    {master?.jenis_kelamin === 'L'
                                        ? 'Laki-laki'
                                        : master?.jenis_kelamin === 'P'
                                          ? 'Perempuan'
                                          : '-'}
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Tempat, Tanggal Lahir</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">{tempatTanggalLahir}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Pendidikan Terakhir</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">
                                    {pegawai.pendidikan_terakhir || master?.pendidikan_terakhir || '-'}
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">No. Telepon / WhatsApp</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">{master?.telepon || '-'}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Alamat Surel (Email)</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">{master?.email || '-'}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 align-top font-medium text-slate-600">Alamat Lengkap</td>
                                <td className="py-1.5 align-top">:</td>
                                <td className="py-1.5">{master?.alamat || '-'}</td>
                            </tr>
                        </tbody>
                    </table>
                </section>

                {/* Bagian B: Data Kepegawaian & Penugasan */}
                <section className="mt-6">
                    <h3 className="mb-2 border-b border-slate-300 pb-1 text-sm font-bold uppercase tracking-wide text-slate-800">
                        B. Data Kepegawaian &amp; Penugasan
                    </h3>
                    <table className="w-full border-collapse text-sm">
                        <tbody>
                            <tr className="border-b border-slate-100">
                                <td className="w-48 py-1.5 font-medium text-slate-600">Unit / Jenjang</td>
                                <td className="w-4 py-1.5">:</td>
                                <td className="py-1.5">
                                    {pegawai.jenjang.nama} ({pegawai.jenjang.kode})
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Jabatan Struktural Aktif</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5 font-medium">
                                    {jabatanAktif.length > 0
                                        ? jabatanAktif
                                              .map((j) =>
                                                  j.tanggal_efektif ? `${j.nama} (sejak ${j.tanggal_efektif})` : j.nama
                                              )
                                              .join(', ')
                                        : '-'}
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Status Kepegawaian</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5 capitalize">{pegawai.status_kepegawaian}</td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Tanggal Mulai Kerja</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">
                                    {pegawai.tanggal_mulai_kerja} (Masa kerja: {metrics.lama_kerja_label})
                                </td>
                            </tr>
                            <tr className="border-b border-slate-100">
                                <td className="py-1.5 font-medium text-slate-600">Pengalaman Struktural</td>
                                <td className="py-1.5">:</td>
                                <td className="py-1.5">{metrics.masa_menjabat_label}</td>
                            </tr>
                            {guruMapelList.length > 0 && (
                                <tr className="border-b border-slate-100">
                                    <td className="py-1.5 align-top font-medium text-slate-600">Mata Pelajaran Diampu</td>
                                    <td className="py-1.5 align-top">:</td>
                                    <td className="py-1.5">
                                        {guruMapelList
                                            .map((gm) => `${gm.mapel_nama} (${gm.kelas_nama})`)
                                            .join(', ')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </section>

                {/* Bagian C: Ringkasan Riwayat Kepegawaian */}
                {(riwayatJabatanList.length > 0 ||
                    pelatihanList.length > 0 ||
                    sertifikasiList.length > 0 ||
                    kontrakSkList.length > 0) && (
                    <section className="mt-6 space-y-4">
                        <h3 className="border-b border-slate-300 pb-1 text-sm font-bold uppercase tracking-wide text-slate-800">
                            C. Ringkasan Riwayat Kepegawaian (HRIS)
                        </h3>

                        {riwayatJabatanList.length > 0 && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Riwayat Jabatan</p>
                                <table className="w-full border-collapse border border-slate-200 text-xs">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Jenis</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Jabatan</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Periode</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {riwayatJabatanList.map((rj) => (
                                            <tr key={rj.id}>
                                                <td className="border border-slate-200 px-2 py-1 capitalize">
                                                    {rj.jenis_perubahan}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {rj.jabatan_baru_nama}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {rj.tanggal_efektif ?? '-'} s.d. {rj.tanggal_selesai ?? 'Sekarang'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {sertifikasiList.length > 0 && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Sertifikasi</p>
                                <table className="w-full border-collapse border border-slate-200 text-xs">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Jenis</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Nomor</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Berlaku s.d.</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sertifikasiList.map((s) => (
                                            <tr key={s.id}>
                                                <td className="border border-slate-200 px-2 py-1">{s.jenis}</td>
                                                <td className="border border-slate-200 px-2 py-1">{s.nomor ?? '-'}</td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {s.masa_berlaku ?? 'Seumur hidup'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1 capitalize">
                                                    {s.status_efektif}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {pelatihanList.length > 0 && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Pelatihan</p>
                                <table className="w-full border-collapse border border-slate-200 text-xs">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Nama Pelatihan</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Penyelenggara</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Tanggal</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Durasi</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {pelatihanList.map((p) => (
                                            <tr key={p.id}>
                                                <td className="border border-slate-200 px-2 py-1">{p.nama_pelatihan}</td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {p.penyelenggara ?? '-'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {p.tanggal_mulai ?? '-'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {p.durasi_jam ? `${p.durasi_jam} jam` : '-'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}

                        {kontrakSkList.length > 0 && (
                            <div>
                                <p className="mb-1 text-xs font-semibold text-slate-700">Riwayat Kontrak &amp; SK</p>
                                <table className="w-full border-collapse border border-slate-200 text-xs">
                                    <thead className="bg-slate-50">
                                        <tr>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Nomor SK</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Jenis</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Periode</th>
                                            <th className="border border-slate-200 px-2 py-1 text-left">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {kontrakSkList.map((sk) => (
                                            <tr key={sk.id}>
                                                <td className="border border-slate-200 px-2 py-1">{sk.nomor_sk}</td>
                                                <td className="border border-slate-200 px-2 py-1">{sk.jenis}</td>
                                                <td className="border border-slate-200 px-2 py-1">
                                                    {sk.tanggal_mulai ?? '-'} s.d. {sk.tanggal_berakhir ?? '-'}
                                                </td>
                                                <td className="border border-slate-200 px-2 py-1 capitalize">
                                                    {sk.status}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                )}

                {/* Tanda tangan */}
                <footer className="mt-10 grid grid-cols-2 gap-8 pt-4 text-center text-xs">
                    <div>
                        <p className="text-slate-600">Mengetahui,</p>
                        <p className="font-semibold">Ketua SDM Yayasan Pendidikan Putra Harapan</p>
                        <div className="h-16" />
                        <p className="mx-auto w-48 border-b border-slate-400" />
                    </div>
                    <div>
                        <p className="text-slate-600">Dicetak pada {printedAt}</p>
                        <p className="font-semibold">Pegawai Yang Bersangkutan</p>
                        <div className="h-16" />
                        <p className="font-medium">{namaTampil}</p>
                    </div>
                </footer>
            </article>
        </div>
    );
}
