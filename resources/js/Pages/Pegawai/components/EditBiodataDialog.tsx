import { FormEvent, useEffect, useState } from 'react';
import { useForm } from '@inertiajs/react';
import { AlertTriangle, Eye, EyeOff, Pencil, Save } from 'lucide-react';
import PendidikanInput from '@/components/PendidikanInput';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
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
import { Textarea } from '@/components/ui/textarea';
import type { JenjangOption } from '@/types/hris';

export interface MasterBiodataSource {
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
}

interface EditBiodataDialogProps {
    pegawaiId: number;
    pegawaiJenjangId: number;
    pegawaiStatus: string;
    pegawaiTanggalMulai: string;
    pegawaiPendidikan: string | null;
    master: MasterBiodataSource;
    jenjangList: JenjangOption[];
    pendidikanOptions: string[];
    triggerLabel?: string;
    triggerVariant?: 'default' | 'outline' | 'secondary';
}

export default function EditBiodataDialog({
    pegawaiId,
    pegawaiJenjangId,
    pegawaiStatus,
    pegawaiTanggalMulai,
    pegawaiPendidikan,
    master,
    jenjangList,
    pendidikanOptions,
    triggerLabel = 'Edit Pegawai',
    triggerVariant = 'outline',
}: EditBiodataDialogProps) {
    const [open, setOpen] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const buildInitial = () => ({
        nama: master.nama ?? '',
        nik: master.nik ?? '',
        nip: master.nip ?? '',
        nuptk: master.nuptk ?? '',
        jenis_kelamin: (master.jenis_kelamin === 'P' ? 'P' : 'L') as 'L' | 'P',
        tempat_lahir: master.tempat_lahir ?? '',
        tanggal_lahir: master.tanggal_lahir ? master.tanggal_lahir.slice(0, 10) : '',
        jenjang_id: String(pegawaiJenjangId),
        role: master.role || (master.kategori === 'guru' ? 'guru' : 'staf'),
        status_kepegawaian: (master.status_kepegawaian || pegawaiStatus || 'tetap') as 'tetap' | 'kontrak' | 'honorer',
        telepon: master.telepon ?? '',
        email: master.email ?? '',
        alamat: master.alamat ?? '',
        pendidikan_terakhir: pegawaiPendidikan || master.pendidikan_terakhir || '',
        tanggal_masuk: (master.tanggal_masuk || pegawaiTanggalMulai || '').slice(0, 10),
        is_aktif: master.is_aktif ? '1' : '0',
        password: '',
    });

    const form = useForm(buildInitial());

    useEffect(() => {
        if (open) {
            form.setData(buildInitial());
            form.clearErrors();
            setShowPassword(false);
        }
    }, [open, master.id, master.nama, master.nik, master.telepon, master.email, pegawaiJenjangId, pegawaiPendidikan]);

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        form.transform((data) => ({
            ...data,
            is_aktif: data.is_aktif === '1',
        }));
        form.put(`/pegawai/${pegawaiId}/biodata`, {
            preserveScroll: true,
            onSuccess: () => {
                setOpen(false);
            },
        });
    };

    const mdmError = (form.errors as Record<string, string | undefined>).mdm;
    const isGuruOnly = master.kategori === 'guru';

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button size="sm" variant={triggerVariant}>
                    <Pencil className="h-4 w-4" />
                    {triggerLabel}
                </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Edit Data &amp; Biodata Pegawai</DialogTitle>
                    <DialogDescription>
                        Perubahan identitas akan dikirim langsung ke Master Data (
                        {isGuruOnly ? `PUT /v1/guru/${master.id}` : `PUT /v1/karyawan/${master.id}`}) dan otomatis
                        diselaraskan dengan data operasional HRIS.
                    </DialogDescription>
                </DialogHeader>

                {mdmError && (
                    <Alert variant="destructive">
                        <AlertTriangle className="h-4 w-4" />
                        <AlertDescription className="text-xs">{mdmError}</AlertDescription>
                    </Alert>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="edit_bio_nama">Nama Lengkap *</Label>
                            <Input
                                id="edit_bio_nama"
                                value={form.data.nama}
                                onChange={(e) => form.setData('nama', e.target.value)}
                                required
                            />
                            {form.errors.nama && <p className="text-xs text-destructive">{form.errors.nama}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_nik">NIK *</Label>
                            <Input
                                id="edit_bio_nik"
                                value={form.data.nik}
                                onChange={(e) => form.setData('nik', e.target.value)}
                                required
                            />
                            {form.errors.nik && <p className="text-xs text-destructive">{form.errors.nik}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_jk">Jenis Kelamin *</Label>
                            <NativeSelect
                                id="edit_bio_jk"
                                value={form.data.jenis_kelamin}
                                onChange={(e) => form.setData('jenis_kelamin', e.target.value as 'L' | 'P')}
                                required
                            >
                                <option value="L">Laki-laki (L)</option>
                                <option value="P">Perempuan (P)</option>
                            </NativeSelect>
                            {form.errors.jenis_kelamin && (
                                <p className="text-xs text-destructive">{form.errors.jenis_kelamin}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_nip">NIP (Opsional)</Label>
                            <Input
                                id="edit_bio_nip"
                                value={form.data.nip}
                                onChange={(e) => form.setData('nip', e.target.value)}
                            />
                            {form.errors.nip && <p className="text-xs text-destructive">{form.errors.nip}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_nuptk">NUPTK (Opsional)</Label>
                            <Input
                                id="edit_bio_nuptk"
                                value={form.data.nuptk}
                                onChange={(e) => form.setData('nuptk', e.target.value)}
                            />
                            {form.errors.nuptk && <p className="text-xs text-destructive">{form.errors.nuptk}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_tempat_lahir">Tempat Lahir</Label>
                            <Input
                                id="edit_bio_tempat_lahir"
                                value={form.data.tempat_lahir}
                                onChange={(e) => form.setData('tempat_lahir', e.target.value)}
                            />
                            {form.errors.tempat_lahir && (
                                <p className="text-xs text-destructive">{form.errors.tempat_lahir}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_tanggal_lahir">Tanggal Lahir *</Label>
                            <Input
                                id="edit_bio_tanggal_lahir"
                                type="date"
                                value={form.data.tanggal_lahir}
                                onChange={(e) => form.setData('tanggal_lahir', e.target.value)}
                                required
                            />
                            {form.errors.tanggal_lahir && (
                                <p className="text-xs text-destructive">{form.errors.tanggal_lahir}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_telepon">No. Telepon / WhatsApp *</Label>
                            <Input
                                id="edit_bio_telepon"
                                value={form.data.telepon}
                                onChange={(e) => form.setData('telepon', e.target.value)}
                                required
                            />
                            {form.errors.telepon && <p className="text-xs text-destructive">{form.errors.telepon}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_email">Alamat Surel (Email) *</Label>
                            <Input
                                id="edit_bio_email"
                                type="email"
                                value={form.data.email}
                                onChange={(e) => form.setData('email', e.target.value)}
                                required
                            />
                            {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                        </div>

                        <div className="sm:col-span-2">
                            <PendidikanInput
                                idPrefix="edit_bio_pendidikan"
                                value={form.data.pendidikan_terakhir}
                                options={pendidikanOptions}
                                onChange={(val) => form.setData('pendidikan_terakhir', val)}
                                allowEmpty
                                error={form.errors.pendidikan_terakhir}
                            />
                        </div>

                        <div className="space-y-1.5 sm:col-span-2">
                            <Label htmlFor="edit_bio_alamat">Alamat Lengkap</Label>
                            <Textarea
                                id="edit_bio_alamat"
                                rows={2}
                                value={form.data.alamat}
                                onChange={(e) => form.setData('alamat', e.target.value)}
                            />
                            {form.errors.alamat && <p className="text-xs text-destructive">{form.errors.alamat}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_jenjang">Jenjang / Unit *</Label>
                            <NativeSelect
                                id="edit_bio_jenjang"
                                value={form.data.jenjang_id}
                                onChange={(e) => form.setData('jenjang_id', e.target.value)}
                                required
                            >
                                {jenjangList.map((j) => (
                                    <option key={j.id} value={j.id}>
                                        {j.kode} — {j.nama}
                                    </option>
                                ))}
                            </NativeSelect>
                            {form.errors.jenjang_id && (
                                <p className="text-xs text-destructive">{form.errors.jenjang_id}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_role">Peran di Master Data *</Label>
                            <NativeSelect
                                id="edit_bio_role"
                                value={form.data.role}
                                onChange={(e) => form.setData('role', e.target.value)}
                                disabled={isGuruOnly}
                                required
                            >
                                {isGuruOnly ? (
                                    <option value="guru">Guru</option>
                                ) : (
                                    <>
                                        <option value="staf">Staf</option>
                                        <option value="pustakawan">Pustakawan</option>
                                        <option value="musyrif">Musyrif</option>
                                        <option value="kepala_sekolah">Kepala Sekolah</option>
                                        <option value="ketua_yayasan">Ketua Yayasan</option>
                                        <option value="guru">Guru</option>
                                    </>
                                )}
                            </NativeSelect>
                            {form.errors.role && <p className="text-xs text-destructive">{form.errors.role}</p>}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_status">Status Kepegawaian *</Label>
                            <NativeSelect
                                id="edit_bio_status"
                                value={form.data.status_kepegawaian}
                                onChange={(e) =>
                                    form.setData(
                                        'status_kepegawaian',
                                        e.target.value as 'tetap' | 'kontrak' | 'honorer'
                                    )
                                }
                                required
                            >
                                <option value="tetap">Tetap</option>
                                <option value="kontrak">Kontrak</option>
                                <option value="honorer">Honorer</option>
                            </NativeSelect>
                            {form.errors.status_kepegawaian && (
                                <p className="text-xs text-destructive">{form.errors.status_kepegawaian}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_tanggal_masuk">Tanggal Mulai Kerja *</Label>
                            <Input
                                id="edit_bio_tanggal_masuk"
                                type="date"
                                value={form.data.tanggal_masuk}
                                onChange={(e) => form.setData('tanggal_masuk', e.target.value)}
                                required
                            />
                            {form.errors.tanggal_masuk && (
                                <p className="text-xs text-destructive">{form.errors.tanggal_masuk}</p>
                            )}
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_aktif">Status Aktif di MDM</Label>
                            <NativeSelect
                                id="edit_bio_aktif"
                                value={form.data.is_aktif}
                                onChange={(e) => form.setData('is_aktif', e.target.value)}
                            >
                                <option value="1">Aktif</option>
                                <option value="0">Nonaktif</option>
                            </NativeSelect>
                        </div>

                        <div className="space-y-1.5">
                            <Label htmlFor="edit_bio_password">Ubah Kata Sandi MDM (Opsional)</Label>
                            <div className="relative">
                                <Input
                                    id="edit_bio_password"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Kosongkan jika tidak diubah"
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    className="pr-9"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword((prev) => !prev)}
                                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    aria-label="Tampilkan kata sandi"
                                >
                                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                </button>
                            </div>
                            {form.errors.password && (
                                <p className="text-xs text-destructive">{form.errors.password}</p>
                            )}
                        </div>
                    </div>

                    <DialogFooter className="gap-2">
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            Batal
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            <Save className="h-4 w-4" />
                            {form.processing ? 'Menyimpan ke MDM...' : 'Simpan Perubahan'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
