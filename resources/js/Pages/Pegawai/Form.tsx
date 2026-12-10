import { type FormEvent } from 'react';
import { Head, Link, useForm } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Save } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import PendidikanInput from '@/components/PendidikanInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface MasterOption {
    id: number;
    nip: string | null;
    nama: string;
    kategori?: 'guru' | 'karyawan' | 'guru_dan_karyawan';
    roles?: string[];
    jenjang: string | null;
    unit_nama: string | null;
    status_kepegawaian: string;
    pendidikan_terakhir: string | null;
    tanggal_masuk: string;
}

interface PegawaiFormProps {
    mode: 'create' | 'edit';
    pegawai: {
        id: number;
        rujukan_master_id: number;
        jenjang_id: number;
        status_kepegawaian: string;
        tanggal_mulai_kerja: string;
        pendidikan_terakhir: string;
    } | null;
    jenjangList: JenjangOption[];
    pendidikanOptions: string[];
    availableMasterEmployees: MasterOption[];
    mdmError: string | null;
}

export default function PegawaiForm({
    mode,
    pegawai,
    jenjangList,
    pendidikanOptions,
    availableMasterEmployees,
    mdmError,
}: PegawaiFormProps) {
    const isEdit = mode === 'edit' && pegawai !== null;

    const { data, setData, post, put, processing, errors } = useForm({
        rujukan_master_id: isEdit ? String(pegawai.rujukan_master_id) : '',
        jenjang_id: isEdit ? String(pegawai.jenjang_id) : jenjangList[0] ? String(jenjangList[0].id) : '',
        status_kepegawaian: isEdit ? pegawai.status_kepegawaian : 'tetap',
        tanggal_mulai_kerja: isEdit ? pegawai.tanggal_mulai_kerja : new Date().toISOString().slice(0, 10),
        pendidikan_terakhir: isEdit ? pegawai.pendidikan_terakhir : 'S1',
    });

    const handlePickMaster = (selectedId: string) => {
        setData('rujukan_master_id', selectedId);
        const found = availableMasterEmployees.find((emp) => String(emp.id) === selectedId);
        if (!found) {
            return;
        }

        if (found.status_kepegawaian) {
            setData('status_kepegawaian', found.status_kepegawaian);
        }
        if (found.tanggal_masuk) {
            setData('tanggal_mulai_kerja', found.tanggal_masuk.slice(0, 10));
        }
        if (found.pendidikan_terakhir) {
            setData('pendidikan_terakhir', found.pendidikan_terakhir);
        }
        if (found.jenjang) {
            const matchedJenjang = jenjangList.find((j) => j.kode.toUpperCase() === found.jenjang?.toUpperCase());
            if (matchedJenjang) {
                setData('jenjang_id', String(matchedJenjang.id));
            }
        }
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (isEdit && pegawai) {
            put(`/pegawai/${pegawai.id}`);
        } else {
            post('/pegawai');
        }
    };

    return (
        <AppLayout
            title={isEdit ? 'Ubah Data Operasional Pegawai' : 'Tambah Pegawai Operasional'}
            description="Identitas dasar tetap dikelola Master Data; formulir ini hanya menyimpan data operasional HRIS (FR-11)."
        >
            <Head title={isEdit ? 'Ubah Pegawai' : 'Tambah Pegawai'} />

            <div className="mb-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href={isEdit && pegawai ? `/pegawai/${pegawai.id}` : '/pegawai'}>
                        <ArrowLeft className="h-4 w-4" />
                        Kembali
                    </Link>
                </Button>
            </div>

            {mdmError && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>{mdmError}</AlertDescription>
                </Alert>
            )}

            <Card className="max-w-2xl">
                <form onSubmit={handleSubmit}>
                    <CardHeader>
                        <CardTitle>{isEdit ? `Pegawai #${pegawai?.id}` : 'Tautkan Pegawai dari Master Data'}</CardTitle>
                        <CardDescription>
                            Satu pegawai HRIS merujuk tepat satu ID karyawan pada Master Data melalui kolom{' '}
                            <code className="rounded bg-muted px-1 py-0.5 text-xs">rujukan_master_id</code>.
                        </CardDescription>
                    </CardHeader>

                    <CardContent className="space-y-4">
                        {!isEdit && availableMasterEmployees.length > 0 && (
                            <div className="space-y-1.5">
                                <Label htmlFor="master_select">Pilih Karyawan Master Data (Belum Tertaut)</Label>
                                <NativeSelect
                                    id="master_select"
                                    value={data.rujukan_master_id}
                                    onChange={(e) => handlePickMaster(e.target.value)}
                                >
                                    <option value="">-- Pilih dari Master Data --</option>
                                    {availableMasterEmployees.map((emp) => (
                                        <option key={emp.id} value={emp.id}>
                                            #{emp.id} — {emp.nama} [
                                            {emp.kategori === 'guru'
                                                ? 'Guru'
                                                : emp.kategori === 'guru_dan_karyawan'
                                                  ? 'Guru & Karyawan'
                                                  : 'Karyawan'}
                                            ] ({emp.jenjang ?? '-'} · {emp.status_kepegawaian})
                                        </option>
                                    ))}
                                </NativeSelect>
                            </div>
                        )}

                        <div className="space-y-1.5">
                            <Label htmlFor="rujukan_master_id">ID Rujukan Master Data *</Label>
                            <Input
                                id="rujukan_master_id"
                                type="number"
                                min={1}
                                value={data.rujukan_master_id}
                                onChange={(e) => setData('rujukan_master_id', e.target.value)}
                                disabled={isEdit}
                                required
                            />
                            {errors.rujukan_master_id && (
                                <p className="text-xs text-destructive">{errors.rujukan_master_id}</p>
                            )}
                        </div>

                        <div className="grid gap-4 sm:grid-cols-2">
                            <div className="space-y-1.5">
                                <Label htmlFor="jenjang_id">Jenjang *</Label>
                                <NativeSelect
                                    id="jenjang_id"
                                    value={data.jenjang_id}
                                    onChange={(e) => setData('jenjang_id', e.target.value)}
                                    required
                                >
                                    {jenjangList.map((j) => (
                                        <option key={j.id} value={j.id}>
                                            {j.kode} — {j.nama}
                                        </option>
                                    ))}
                                </NativeSelect>
                                {errors.jenjang_id && <p className="text-xs text-destructive">{errors.jenjang_id}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="status_kepegawaian">Status Kepegawaian *</Label>
                                <NativeSelect
                                    id="status_kepegawaian"
                                    value={data.status_kepegawaian}
                                    onChange={(e) => setData('status_kepegawaian', e.target.value)}
                                    required
                                >
                                    <option value="tetap">Tetap</option>
                                    <option value="kontrak">Kontrak</option>
                                    <option value="honorer">Honorer</option>
                                </NativeSelect>
                                {errors.status_kepegawaian && (
                                    <p className="text-xs text-destructive">{errors.status_kepegawaian}</p>
                                )}
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="tanggal_mulai_kerja">Tanggal Mulai Kerja *</Label>
                                <Input
                                    id="tanggal_mulai_kerja"
                                    type="date"
                                    value={data.tanggal_mulai_kerja}
                                    onChange={(e) => setData('tanggal_mulai_kerja', e.target.value)}
                                    required
                                />
                                {errors.tanggal_mulai_kerja && (
                                    <p className="text-xs text-destructive">{errors.tanggal_mulai_kerja}</p>
                                )}
                            </div>

                            <div className="sm:col-span-2">
                                <PendidikanInput
                                    idPrefix="edit_pendidikan"
                                    label="Pendidikan Terakhir & Jurusan"
                                    value={data.pendidikan_terakhir}
                                    options={pendidikanOptions}
                                    onChange={(val) => setData('pendidikan_terakhir', val)}
                                    allowEmpty
                                    error={errors.pendidikan_terakhir}
                                />
                            </div>
                        </div>
                    </CardContent>

                    <CardFooter className="flex justify-end gap-2">
                        <Button type="button" variant="outline" asChild>
                            <Link href={isEdit && pegawai ? `/pegawai/${pegawai.id}` : '/pegawai'}>Batal</Link>
                        </Button>
                        <Button type="submit" disabled={processing}>
                            <Save className="h-4 w-4" />
                            {processing ? 'Menyimpan...' : 'Simpan Data'}
                        </Button>
                    </CardFooter>
                </form>
            </Card>
        </AppLayout>
    );
}
