import { useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, Archive, ArrowLeft, Database, Printer } from 'lucide-react';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';
import GuruMapelTab, {
    type GuruMapelOptionKelas,
    type GuruMapelOptionMapel,
    type GuruMapelRow,
} from './components/GuruMapelTab';
import KontrakSkTab, { type KontrakSkItem } from './components/KontrakSkTab';
import LinimasaTab, { type TimelineEventItem } from './components/LinimasaTab';
import PelanggaranTab, { type PelanggaranItem } from './components/PelanggaranTab';
import PelatihanTab, { type PelatihanItem } from './components/PelatihanTab';
import PengakhiranTab, { type PengakhiranKerjaItem } from './components/PengakhiranTab';
import RiwayatJabatanTab, { type JabatanOption, type RiwayatJabatanItem } from './components/RiwayatJabatanTab';
import SertifikasiTab, { type SertifikasiItem } from './components/SertifikasiTab';
import TargetPeningkatanSection, { type TargetPeningkatanItem } from './components/TargetPeningkatanSection';
import EditBiodataDialog from './components/EditBiodataDialog';

interface PegawaiShowProps {
    pegawai: {
        id: number;
        rujukan_master_id: number;
        status_kepegawaian: string;
        tanggal_mulai_kerja: string;
        pendidikan_terakhir: string | null;
        diarsipkan_pada: string | null;
        jenjang: JenjangOption;
        pendaftaran_id: number | null;
    };
    master: {
        id: number;
        nip: string | null;
        nuptk: string | null;
        nik: string;
        nama: string;
        jenis_kelamin: string;
        tempat_lahir: string | null;
        tanggal_lahir: string;
        role: string;
        roles?: string[];
        kategori?: 'guru' | 'karyawan' | 'guru_dan_karyawan';
        status_kepegawaian: string;
        telepon: string;
        email: string;
        alamat: string | null;
        pendidikan_terakhir: string | null;
        tanggal_masuk: string;
        is_aktif: boolean;
        foto_url?: string;
        unit: {
            kode_unit: string;
            nama_unit: string;
            jenjang: string;
        } | null;
    } | null;
    metrics: {
        lama_kerja_tahun: number;
        lama_kerja_label: string;
        pendidikan_terakhir: string | null;
        jumlah_pelatihan_selesai: number;
        total_jam_pelatihan: number;
        sertifikasi_berlaku_count: number;
        sertifikasi_kedaluwarsa_count: number;
        jumlah_pelanggaran: number;
        pelanggaran_terberat: string | null;
        masa_menjabat_bulan: number;
        masa_menjabat_tahun: number;
        masa_menjabat_label: string;
        jumlah_riwayat_jabatan: number;
        kandidat_aktif: boolean;
    };
    jabatanAktif: Array<{
        id: number;
        nama: string;
        jenjang_kode: string;
        tanggal_efektif: string | null;
    }>;
    kontrakSkList: KontrakSkItem[];
    riwayatJabatanList: RiwayatJabatanItem[];
    pelanggaranList: PelanggaranItem[];
    pelatihanList: PelatihanItem[];
    targetPeningkatanList: TargetPeningkatanItem[];
    linimasa: TimelineEventItem[];
    sertifikasiList: SertifikasiItem[];
    pengakhiranKerja: PengakhiranKerjaItem | null;
    jabatanOptions: JabatanOption[];
    guruMapelList: GuruMapelRow[];
    kelasOptions: GuruMapelOptionKelas[];
    mataPelajaranOptions: GuruMapelOptionMapel[];
    guruMapelError: string | null;
    mdmError: string | null;
    jenjangList: JenjangOption[];
    pendidikanOptions: string[];
    abilities: {
        can_update: boolean;
        can_edit_biodata: boolean;
        can_archive: boolean;
        can_terminate: boolean;
    };
}

export default function PegawaiShow({
    pegawai,
    master,
    metrics,
    jabatanAktif,
    kontrakSkList,
    riwayatJabatanList,
    pelanggaranList,
    pelatihanList,
    targetPeningkatanList,
    linimasa,
    sertifikasiList,
    pengakhiranKerja,
    jabatanOptions,
    guruMapelList,
    kelasOptions,
    mataPelajaranOptions,
    guruMapelError,
    mdmError,
    jenjangList,
    pendidikanOptions,
    abilities,
}: PegawaiShowProps) {
    const [openArchiveDialog, setOpenArchiveDialog] = useState(false);
    const isGuru = master?.kategori === 'guru' || master?.kategori === 'guru_dan_karyawan';

    const handleArchive = () => {
        router.post(`/pegawai/${pegawai.id}/arsip`, {}, {
            onFinish: () => setOpenArchiveDialog(false),
        });
    };

    return (
        <AppLayout
            title={master ? master.nama : `Pegawai Rujukan #${pegawai.rujukan_master_id}`}
            description={`Pegawai HRIS #${pegawai.id} · Rujukan Master Data #${pegawai.rujukan_master_id} · Jenjang ${pegawai.jenjang.kode}`}
        >
            <Head title={master ? master.nama : `Pegawai #${pegawai.id}`} />

            <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                    <Button variant="outline" size="sm" asChild>
                        <Link href="/pegawai">
                            <ArrowLeft className="h-4 w-4" />
                            Kembali ke Daftar Pegawai
                        </Link>
                    </Button>
                    <Badge variant={metrics.kandidat_aktif ? 'default' : 'destructive'}>
                        {metrics.kandidat_aktif ? 'Aktif (Kandidat SAW)' : 'Nonaktif / Diarsipkan'}
                    </Badge>
                    {jabatanAktif.map((jab) => (
                        <Badge
                            key={jab.id}
                            variant="outline"
                            className="border-sky-300 bg-sky-50 text-sky-900"
                        >
                            {jab.nama}
                        </Badge>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Button size="sm" variant="outline" asChild>
                        <Link href={`/pegawai/${pegawai.id}/biodata`}>
                            <Printer className="h-4 w-4" />
                            Cetak Biodata
                        </Link>
                    </Button>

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
                            triggerVariant="default"
                        />
                    )}

                    {abilities.can_archive && (
                        <Dialog open={openArchiveDialog} onOpenChange={setOpenArchiveDialog}>
                            <DialogTrigger asChild>
                                <Button size="sm" variant="destructive">
                                    <Archive className="h-4 w-4" />
                                    Arsipkan Pegawai
                                </Button>
                            </DialogTrigger>
                            <DialogContent>
                                <DialogHeader>
                                    <DialogTitle>Konfirmasi Pengarsipan Pegawai</DialogTitle>
                                    <DialogDescription>
                                        Data pegawai ini akan diarsipkan (tidak dihapus permanen) dan disembunyikan dari
                                        daftar aktif tanpa menghapus riwayat secara permanen.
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
            </div>

            {pegawai.diarsipkan_pada && (
                <Alert>
                    <Archive className="h-4 w-4" />
                    <AlertTitle>Data Pegawai Diarsipkan</AlertTitle>
                    <AlertDescription>Diarsipkan pada {pegawai.diarsipkan_pada}.</AlertDescription>
                </Alert>
            )}

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertTitle>Gagal membaca identitas dari Master Data</AlertTitle>
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Card>
                    <CardHeader className="pb-1 pt-4">
                        <CardDescription className="text-xs">Lama Kerja</CardDescription>
                        <CardTitle className="text-lg">{metrics.lama_kerja_label}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-1 pt-4">
                        <CardDescription className="text-xs">Masa Menjabat Struktural</CardDescription>
                        <CardTitle className="text-lg">{metrics.masa_menjabat_label}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-1 pt-4">
                        <CardDescription className="text-xs">Pelatihan Selesai</CardDescription>
                        <CardTitle className="text-lg">
                            {metrics.jumlah_pelatihan_selesai} ({metrics.total_jam_pelatihan} jam)
                        </CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-1 pt-4">
                        <CardDescription className="text-xs">Sertifikasi Berlaku</CardDescription>
                        <CardTitle className="text-lg">
                            {metrics.sertifikasi_berlaku_count}
                            {metrics.sertifikasi_kedaluwarsa_count > 0 && (
                                <span className="ml-1 text-xs font-normal text-destructive">
                                    ({metrics.sertifikasi_kedaluwarsa_count} kedaluwarsa)
                                </span>
                            )}
                        </CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-1 pt-4">
                        <CardDescription className="text-xs">Riwayat Pelanggaran</CardDescription>
                        <CardTitle className="text-lg">
                            {metrics.jumlah_pelanggaran === 0
                                ? '0 (Bersih)'
                                : `${metrics.jumlah_pelanggaran} (${metrics.pelanggaran_terberat})`}
                        </CardTitle>
                    </CardHeader>
                </Card>
            </section>

            <Tabs defaultValue="profil" className="w-full">
                <TabsList className="flex h-auto flex-wrap justify-start gap-1">
                    <TabsTrigger value="profil">Profil</TabsTrigger>
                    {isGuru && (
                        <TabsTrigger value="mapel">Mapel Diampu ({guruMapelList.length})</TabsTrigger>
                    )}
                    <TabsTrigger value="linimasa">Linimasa ({linimasa.length})</TabsTrigger>
                    <TabsTrigger value="kontrak-sk" className="gap-1.5">
                        Kontrak &amp; SK ({kontrakSkList.length})
                        {kontrakSkList.some(
                            (sk) => sk.expiry_state === 'kadaluarsa' || sk.expiry_state === 'akan_berakhir'
                        ) && <span className="inline-block h-2 w-2 rounded-full bg-amber-500" />}
                    </TabsTrigger>
                    <TabsTrigger value="jabatan">Mutasi &amp; Promosi ({riwayatJabatanList.length})</TabsTrigger>
                    <TabsTrigger value="pelanggaran">Pelanggaran ({pelanggaranList.length})</TabsTrigger>
                    <TabsTrigger value="pelatihan">Pelatihan &amp; Target ({pelatihanList.length})</TabsTrigger>
                    <TabsTrigger value="sertifikasi">Sertifikasi ({sertifikasiList.length})</TabsTrigger>
                    <TabsTrigger value="pengakhiran">Pengakhiran Kerja</TabsTrigger>
                </TabsList>

                <TabsContent value="profil">
                    <div className="grid gap-6 lg:grid-cols-2">
                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className="text-base">Data Operasional HRIS</CardTitle>
                                    <Badge variant="outline">{pegawai.jenjang.kode}</Badge>
                                </div>
                                <CardDescription>Data operasional yang dikelola pada basis data HRIS.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                                    <div>
                                        <dt className="text-muted-foreground">ID Rujukan Master Data</dt>
                                        <dd className="font-mono font-medium">#{pegawai.rujukan_master_id}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Jenjang Penugasan</dt>
                                        <dd className="font-medium">{pegawai.jenjang.nama}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Status Kepegawaian</dt>
                                        <dd className="font-medium capitalize">{pegawai.status_kepegawaian}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Tanggal Mulai Kerja</dt>
                                        <dd className="font-medium">{pegawai.tanggal_mulai_kerja}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Pendidikan Terakhir</dt>
                                        <dd className="font-medium">{pegawai.pendidikan_terakhir ?? '—'}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Jabatan Struktural Aktif</dt>
                                        <dd className="font-medium">
                                            {jabatanAktif.length > 0
                                                ? jabatanAktif.map((j) => j.nama).join(', ')
                                                : '— (Belum menjabat struktural)'}
                                        </dd>
                                    </div>
                                    <div>
                                        <dt className="text-muted-foreground">Asal Pendaftaran</dt>
                                        <dd className="font-medium">
                                            {pegawai.pendaftaran_id ? (
                                                <Link
                                                    href={`/pelamar/${pegawai.pendaftaran_id}`}
                                                    className="text-primary underline-offset-4 hover:underline"
                                                >
                                                    Lihat Pendaftaran #{pegawai.pendaftaran_id}
                                                </Link>
                                            ) : (
                                                'Langsung tertaut dari Master Data'
                                            )}
                                        </dd>
                                    </div>
                                </dl>
                            </CardContent>
                        </Card>

                        <Card>
                            <CardHeader>
                                <div className="flex items-center justify-between gap-2">
                                    <CardTitle className="flex items-center gap-2 text-base">
                                        <Database className="h-4 w-4" />
                                        Identitas Dasar (Master Data · Hanya Baca)
                                    </CardTitle>
                                    <Badge variant="secondary">Read-Only</Badge>
                                </div>
                                <CardDescription>
                                    Diambil langsung dari layanan Master Data tanpa disalin ke database HRIS.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                {!master ? (
                                    <p className="text-sm text-muted-foreground">
                                        Data identitas dengan ID Master #{pegawai.rujukan_master_id} belum ditemukan
                                        pada sumber Master Data aktif.
                                    </p>
                                ) : (
                                    <dl className="grid gap-3 text-sm sm:grid-cols-2">
                                        <div>
                                            <dt className="text-muted-foreground">Nama Lengkap</dt>
                                            <dd className="font-medium">{master.nama}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground">NIP / NUPTK</dt>
                                            <dd className="font-mono text-xs font-medium">
                                                {master.nip ?? '—'} / {master.nuptk ?? '—'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground">Unit Master Data</dt>
                                            <dd className="font-medium">
                                                {master.unit ? `${master.unit.jenjang} — ${master.unit.nama_unit}` : '—'}
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground">Kategori &amp; Peran MDM</dt>
                                            <dd className="mt-1 flex flex-wrap items-center gap-1">
                                                {master.kategori && (
                                                    <Badge
                                                        variant={
                                                            master.kategori === 'guru'
                                                                ? 'default'
                                                                : master.kategori === 'guru_dan_karyawan'
                                                                  ? 'outline'
                                                                  : 'secondary'
                                                        }
                                                    >
                                                        {master.kategori === 'guru'
                                                            ? 'Guru'
                                                            : master.kategori === 'guru_dan_karyawan'
                                                              ? 'Guru & Karyawan'
                                                              : 'Karyawan'}
                                                    </Badge>
                                                )}
                                                {(master.roles?.length ? master.roles : [master.role]).map(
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
                                            </dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground">Surel</dt>
                                            <dd className="font-medium">{master.email}</dd>
                                        </div>
                                        <div>
                                            <dt className="text-muted-foreground">Telepon</dt>
                                            <dd className="font-medium">{master.telepon}</dd>
                                        </div>
                                        <div className="sm:col-span-2">
                                            <dt className="text-muted-foreground">Alamat</dt>
                                            <dd className="font-medium">{master.alamat ?? '—'}</dd>
                                        </div>
                                    </dl>
                                )}
                            </CardContent>
                        </Card>
                    </div>
                </TabsContent>

                {isGuru && master && (
                    <TabsContent value="mapel">
                        <GuruMapelTab
                            guruMasterId={master.id}
                            guruNama={master.nama}
                            items={guruMapelList}
                            kelasOptions={kelasOptions}
                            mataPelajaranOptions={mataPelajaranOptions}
                            guruMapelError={guruMapelError}
                            canUpdate={abilities.can_update}
                        />
                    </TabsContent>
                )}

                <TabsContent value="linimasa">
                    <LinimasaTab events={linimasa} />
                </TabsContent>

                <TabsContent value="kontrak-sk">
                    <KontrakSkTab
                        pegawaiId={pegawai.id}
                        currentStatus={pegawai.status_kepegawaian}
                        items={kontrakSkList}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                </TabsContent>

                <TabsContent value="jabatan">
                    <RiwayatJabatanTab
                        pegawaiId={pegawai.id}
                        items={riwayatJabatanList}
                        jabatanOptions={jabatanOptions}
                        kontrakSkList={kontrakSkList}
                        masaMenjabatLabel={metrics.masa_menjabat_label}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                </TabsContent>

                <TabsContent value="pelanggaran">
                    <PelanggaranTab
                        pegawaiId={pegawai.id}
                        items={pelanggaranList}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                </TabsContent>

                <TabsContent value="pelatihan" className="space-y-4">
                    <PelatihanTab
                        pegawaiId={pegawai.id}
                        items={pelatihanList}
                        jumlahSelesai={metrics.jumlah_pelatihan_selesai}
                        totalJam={metrics.total_jam_pelatihan}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                    <TargetPeningkatanSection
                        pegawaiId={pegawai.id}
                        items={targetPeningkatanList}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                </TabsContent>

                <TabsContent value="sertifikasi">
                    <SertifikasiTab
                        pegawaiId={pegawai.id}
                        items={sertifikasiList}
                        canUpdate={abilities.can_update}
                        canArchive={abilities.can_archive}
                    />
                </TabsContent>

                <TabsContent value="pengakhiran">
                    <PengakhiranTab
                        pegawaiId={pegawai.id}
                        pengakhiranKerja={pengakhiranKerja}
                        canTerminate={abilities.can_terminate}
                    />
                </TabsContent>
            </Tabs>
        </AppLayout>
    );
}
