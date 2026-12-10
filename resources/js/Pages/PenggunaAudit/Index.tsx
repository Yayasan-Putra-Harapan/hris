import { type FormEvent, useState } from 'react';
import { Head, router, useForm, usePage } from '@inertiajs/react';
import { Pencil, Plus, Power, Search, ShieldCheck } from 'lucide-react';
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
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption, SharedPageProps } from '@/types/hris';

interface UserRow {
    id: number;
    name: string;
    email: string;
    peran: string | null;
    peran_label: string | null;
    jenjang_id: number | null;
    jenjang_kode: string | null;
    jenjang_nama: string | null;
    aktif: boolean;
}

interface AuditLogRow {
    id: number;
    pelaku: string;
    pelaku_peran: string;
    aksi: string;
    objek: string;
    detail: string | null;
    waktu: string;
}

interface PenggunaAuditProps {
    users: UserRow[];
    auditLogs: AuditLogRow[];
    aksiOptions: string[];
    jenjangList: JenjangOption[];
    roleOptions: Array<{ value: string; label: string }>;
    filters: {
        q_log: string;
        aksi: string;
    };
}

export default function PenggunaAuditIndex({
    users,
    auditLogs,
    aksiOptions,
    jenjangList,
    roleOptions,
    filters,
}: PenggunaAuditProps) {
    const currentUserId = usePage<SharedPageProps>().props.auth.user?.id;

    const [openForm, setOpenForm] = useState(false);
    const [editing, setEditing] = useState<UserRow | null>(null);
    const [searchLog, setSearchLog] = useState(filters.q_log);
    const [aksi, setAksi] = useState(filters.aksi);

    const form = useForm({
        name: '',
        email: '',
        password: '',
        peran: 'kepala_sekolah',
        jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
        aktif: true,
    });

    const openCreate = () => {
        setEditing(null);
        form.setData({
            name: '',
            email: '',
            password: '',
            peran: 'kepala_sekolah',
            jenjang_id: jenjangList[0] ? String(jenjangList[0].id) : '',
            aktif: true,
        });
        form.clearErrors();
        setOpenForm(true);
    };

    const openEdit = (u: UserRow) => {
        setEditing(u);
        form.setData({
            name: u.name,
            email: u.email,
            password: '',
            peran: u.peran ?? 'kepala_sekolah',
            jenjang_id: u.jenjang_id ? String(u.jenjang_id) : '',
            aktif: u.aktif,
        });
        form.clearErrors();
        setOpenForm(true);
    };

    const handleSubmit = (e: FormEvent) => {
        e.preventDefault();
        if (editing) {
            form.put(`/pengguna-audit/pengguna/${editing.id}`, {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        } else {
            form.post('/pengguna-audit/pengguna', {
                preserveScroll: true,
                onSuccess: () => setOpenForm(false),
            });
        }
    };

    const handleToggleStatus = (u: UserRow) => {
        router.patch(`/pengguna-audit/pengguna/${u.id}/status`, {}, { preserveScroll: true });
    };

    const applyLogFilter = (overrides: Partial<{ q_log: string; aksi: string }> = {}) => {
        router.get(
            '/pengguna-audit',
            {
                q_log: overrides.q_log ?? searchLog,
                aksi: overrides.aksi ?? aksi,
            },
            { preserveState: true, replace: true }
        );
    };

    return (
        <AppLayout
            title="Pengguna & Audit Log"
            description="Kelola akun internal (FR-04) dan pantau jejak tindakan penting pada sistem (FR-05, NFR-04). Khusus Ketua SDM & Pimpinan Yayasan."
        >
            <Head title="Pengguna & Audit Log" />

            <Tabs defaultValue="pengguna" className="w-full">
                <TabsList>
                    <TabsTrigger value="pengguna">Kelola Akun Pengguna ({users.length})</TabsTrigger>
                    <TabsTrigger value="audit">Audit Log ({auditLogs.length})</TabsTrigger>
                </TabsList>

                <TabsContent value="pengguna">
                    <Card>
                        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <ShieldCheck className="h-4 w-4" />
                                    Daftar Akun Internal (FR-04)
                                </CardTitle>
                                <CardDescription>
                                    Hanya untuk Kepala Sekolah, Ketua SDM, dan Pimpinan Yayasan. Guru dan pegawai aktif
                                    tidak memiliki akun login.
                                </CardDescription>
                            </div>
                            <Button size="sm" onClick={openCreate}>
                                <Plus className="h-4 w-4" />
                                Tambah Akun
                            </Button>
                        </CardHeader>
                        <CardContent>
                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Nama &amp; Surel</TableHead>
                                            <TableHead>Peran</TableHead>
                                            <TableHead>Cakupan Jenjang</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead className="text-right">Aksi</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {users.map((u) => (
                                            <TableRow key={u.id}>
                                                <TableCell>
                                                    <div className="font-medium">{u.name}</div>
                                                    <div className="text-xs text-muted-foreground">{u.email}</div>
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{u.peran_label ?? '—'}</Badge>
                                                </TableCell>
                                                <TableCell className="text-sm">
                                                    {u.jenjang_kode ? `${u.jenjang_kode} — ${u.jenjang_nama}` : 'Semua Jenjang'}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant={u.aktif ? 'default' : 'destructive'}>
                                                        {u.aktif ? 'Aktif' : 'Nonaktif'}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-1.5">
                                                        <Button size="sm" variant="outline" onClick={() => openEdit(u)}>
                                                            <Pencil className="h-3.5 w-3.5" />
                                                        </Button>
                                                        <Button
                                                            size="sm"
                                                            variant={u.aktif ? 'destructive' : 'secondary'}
                                                            disabled={u.id === currentUserId && u.aktif}
                                                            onClick={() => handleToggleStatus(u)}
                                                            title={u.aktif ? 'Nonaktifkan akun' : 'Aktifkan akun'}
                                                        >
                                                            <Power className="h-3.5 w-3.5" />
                                                        </Button>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                <TabsContent value="audit">
                    <Card>
                        <CardHeader>
                            <CardTitle className="text-base">Audit Log Tindakan Penting (FR-05)</CardTitle>
                            <CardDescription>
                                Mencatat pelaku, aksi, objek, detail, dan waktu untuk perubahan data, bobot, akun, dan
                                perhitungan SAW.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    applyLogFilter();
                                }}
                                className="grid gap-3 md:grid-cols-12"
                            >
                                <div className="md:col-span-6">
                                    <Input
                                        placeholder="Cari aksi, objek, atau detail..."
                                        value={searchLog}
                                        onChange={(e) => setSearchLog(e.target.value)}
                                    />
                                </div>
                                <div className="md:col-span-4">
                                    <NativeSelect
                                        value={aksi}
                                        onChange={(e) => {
                                            setAksi(e.target.value);
                                            applyLogFilter({ aksi: e.target.value });
                                        }}
                                    >
                                        <option value="">Semua Aksi</option>
                                        {aksiOptions.map((opt) => (
                                            <option key={opt} value={opt}>
                                                {opt}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </div>
                                <div className="md:col-span-2">
                                    <Button type="submit" variant="secondary" className="w-full">
                                        <Search className="h-4 w-4" />
                                        Saring
                                    </Button>
                                </div>
                            </form>

                            <div className="rounded-md border">
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Waktu</TableHead>
                                            <TableHead>Pelaku</TableHead>
                                            <TableHead>Aksi</TableHead>
                                            <TableHead>Objek &amp; Detail</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {auditLogs.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={4} className="py-8 text-center text-muted-foreground">
                                                    Belum ada catatan audit log.
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            auditLogs.map((log) => (
                                                <TableRow key={log.id}>
                                                    <TableCell className="font-mono text-xs">{log.waktu}</TableCell>
                                                    <TableCell>
                                                        <div className="text-sm font-medium">{log.pelaku}</div>
                                                        <div className="text-xs text-muted-foreground">
                                                            {log.pelaku_peran}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="outline" className="font-mono text-[11px]">
                                                            {log.aksi}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-sm font-medium">{log.objek}</div>
                                                        {log.detail && (
                                                            <div className="text-xs text-muted-foreground">
                                                                {log.detail}
                                                            </div>
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            <Dialog open={openForm} onOpenChange={setOpenForm}>
                <DialogContent>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <DialogHeader>
                            <DialogTitle>{editing ? 'Ubah Akun Pengguna' : 'Tambah Akun Pengguna'}</DialogTitle>
                            <DialogDescription>
                                Tetapkan peran internal dan jenjang (khusus Kepala Sekolah).
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-3">
                            <div className="space-y-1.5">
                                <Label>Nama Lengkap *</Label>
                                <Input
                                    value={form.data.name}
                                    onChange={(e) => form.setData('name', e.target.value)}
                                    required
                                />
                                {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label>Alamat Surel *</Label>
                                <Input
                                    type="email"
                                    value={form.data.email}
                                    onChange={(e) => form.setData('email', e.target.value)}
                                    required
                                />
                                {form.errors.email && <p className="text-xs text-destructive">{form.errors.email}</p>}
                            </div>

                            <div className="space-y-1.5">
                                <Label>{editing ? 'Kata Sandi Baru (Kosongkan jika tetap)' : 'Kata Sandi *'}</Label>
                                <Input
                                    type="password"
                                    value={form.data.password}
                                    onChange={(e) => form.setData('password', e.target.value)}
                                    required={!editing}
                                />
                                {form.errors.password && (
                                    <p className="text-xs text-destructive">{form.errors.password}</p>
                                )}
                            </div>

                            <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5">
                                    <Label>Peran *</Label>
                                    <NativeSelect
                                        value={form.data.peran}
                                        onChange={(e) => form.setData('peran', e.target.value)}
                                    >
                                        {roleOptions.map((opt) => (
                                            <option key={opt.value} value={opt.value}>
                                                {opt.label}
                                            </option>
                                        ))}
                                    </NativeSelect>
                                </div>

                                {form.data.peran === 'kepala_sekolah' && (
                                    <div className="space-y-1.5">
                                        <Label>Jenjang *</Label>
                                        <NativeSelect
                                            value={form.data.jenjang_id}
                                            onChange={(e) => form.setData('jenjang_id', e.target.value)}
                                        >
                                            <option value="">-- Pilih Jenjang --</option>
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
                                )}
                            </div>

                            <label className="flex items-center gap-2 text-sm">
                                <input
                                    type="checkbox"
                                    className="h-4 w-4"
                                    checked={form.data.aktif}
                                    disabled={editing?.id === currentUserId}
                                    onChange={(e) => form.setData('aktif', e.target.checked)}
                                />
                                Akun aktif (dapat masuk ke sistem)
                            </label>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setOpenForm(false)}>
                                Batal
                            </Button>
                            <Button type="submit" disabled={form.processing}>
                                Simpan
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </AppLayout>
    );
}
