import { type FormEvent } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { ArrowLeft, CheckCircle2, FilePlus2, Trash2, Upload } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import PendidikanInput from '@/components/PendidikanInput';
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

    const addBerkasRow = () => {
        if (data.berkas.length >= 5) {
            return;
        }
        setData('berkas', [...data.berkas, { jenis: 'Ijazah Terakhir', file: null }]);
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
            <Head title="Formulir Pendaftaran Pelamar" />

            <div className="min-h-screen bg-background px-4 py-8">
                <div className="mx-auto max-w-2xl space-y-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                            <img
                                src="/images/logo-putra-harapan.jpg"
                                alt="Logo Yayasan Pendidikan Putra Harapan"
                                className="h-14 w-14 shrink-0 rounded-lg border bg-white object-contain p-1 shadow-xs"
                            />
                            <div className="space-y-1">
                                <Badge variant="secondary">Pendaftaran Calon Guru &amp; Karyawan (FR-08)</Badge>
                                <h1 className="text-2xl font-semibold tracking-tight">
                                    Formulir Pendaftaran Yayasan Pendidikan Putra Harapan
                                </h1>
                            </div>
                        </div>

                        <Button variant="outline" size="sm" asChild>
                            <Link href="/login">
                                <ArrowLeft className="h-4 w-4" />
                                Masuk Internal
                            </Link>
                        </Button>
                    </div>

                    {flash.success && (
                        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <AlertTitle>Pendaftaran Terkirim</AlertTitle>
                            <AlertDescription>{flash.success}</AlertDescription>
                        </Alert>
                    )}

                    <Card>
                        <form onSubmit={handleSubmit}>
                            <CardHeader>
                                <CardTitle>Data Pelamar dan Berkas Persyaratan</CardTitle>
                                <CardDescription>
                                    Data dan berkas yang dikirim hanya dapat diakses oleh pihak berwenang di yayasan
                                    (Kepala Sekolah jenjang terkait, Ketua SDM, dan Pimpinan Yayasan).
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="space-y-2 sm:col-span-2">
                                        <Label htmlFor="nama_pelamar">Nama Lengkap *</Label>
                                        <Input
                                            id="nama_pelamar"
                                            placeholder="Contoh: Aulia Rahman, S.Pd."
                                            value={data.nama_pelamar}
                                            onChange={(e) => setData('nama_pelamar', e.target.value)}
                                            required
                                        />
                                        {errors.nama_pelamar && (
                                            <p className="text-xs text-destructive">{errors.nama_pelamar}</p>
                                        )}
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="telepon">Nomor Telepon / WhatsApp *</Label>
                                        <Input
                                            id="telepon"
                                            type="tel"
                                            placeholder="Contoh: 081234567890"
                                            value={data.telepon}
                                            onChange={(e) => setData('telepon', e.target.value)}
                                            required
                                        />
                                        {errors.telepon && <p className="text-xs text-destructive">{errors.telepon}</p>}
                                    </div>

                                    <div className="space-y-2">
                                        <Label htmlFor="email">Alamat Surel (Email) *</Label>
                                        <Input
                                            id="email"
                                            type="email"
                                            placeholder="Contoh: nama@email.com"
                                            value={data.email}
                                            onChange={(e) => setData('email', e.target.value)}
                                            required
                                        />
                                        {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                                    </div>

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

                                    <div className="space-y-2 sm:col-span-2">
                                        <Label htmlFor="jenjang_id">Jenjang yang Dilamar *</Label>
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

                                    <div className="space-y-2 sm:col-span-2">
                                        <Label htmlFor="posisi">Posisi yang Dilamar *</Label>
                                        <Input
                                            id="posisi"
                                            placeholder="Contoh: Guru Matematika SMP / Staf Administrasi"
                                            value={data.posisi}
                                            onChange={(e) => setData('posisi', e.target.value)}
                                            required
                                        />
                                        {errors.posisi && <p className="text-xs text-destructive">{errors.posisi}</p>}
                                    </div>
                                </div>

                                <div className="space-y-3 border-t pt-4">
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <Label>Unggah Berkas Persyaratan (Opsional, maks. 5 berkas)</Label>
                                            <p className="text-xs text-muted-foreground">
                                                Format PDF, JPG, JPEG, atau PNG (maksimal 2 MB per berkas).
                                            </p>
                                        </div>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={addBerkasRow}
                                            disabled={data.berkas.length >= 5}
                                        >
                                            <FilePlus2 className="h-4 w-4" />
                                            Tambah Berkas
                                        </Button>
                                    </div>

                                    {data.berkas.map((row, index) => (
                                        <div
                                            key={index}
                                            className="grid gap-2 rounded-md border bg-muted/20 p-3 sm:grid-cols-12"
                                        >
                                            <div className="sm:col-span-5">
                                                <Input
                                                    placeholder="Jenis berkas (mis. CV, Ijazah)"
                                                    value={row.jenis}
                                                    onChange={(e) => updateBerkasJenis(index, e.target.value)}
                                                />
                                            </div>
                                            <div className="sm:col-span-6">
                                                <Input
                                                    type="file"
                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                    onChange={(e) =>
                                                        updateBerkasFile(index, e.target.files?.[0] ?? null)
                                                    }
                                                />
                                            </div>
                                            <div className="flex items-center justify-end sm:col-span-1">
                                                {data.berkas.length > 1 && (
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => removeBerkasRow(index)}
                                                        title="Hapus baris"
                                                    >
                                                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>

                            <CardFooter className="flex justify-end gap-2">
                                <Button type="submit" disabled={processing}>
                                    <Upload className="h-4 w-4" />
                                    {processing ? 'Mengirim Pendaftaran...' : 'Kirim Pendaftaran'}
                                </Button>
                            </CardFooter>
                        </form>
                    </Card>
                </div>
            </div>
        </>
    );
}
