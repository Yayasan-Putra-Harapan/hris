import { type FormEvent } from 'react';
import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { CheckCircle2, FileUser, LockKeyhole } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { SharedPageProps } from '@/types/hris';

export default function Login() {
    const { flash } = usePage<SharedPageProps>().props;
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

            <div className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
                <div className="w-full max-w-md space-y-4">
                    <div className="flex flex-col items-center space-y-2 text-center">
                        <img
                            src="/images/logo-putra-harapan.jpg"
                            alt="Logo Yayasan Pendidikan Putra Harapan"
                            className="h-16 w-16 rounded-lg border bg-white object-contain p-1 shadow-xs"
                        />
                        <Badge variant="secondary">HRIS Yayasan Pendidikan Putra Harapan</Badge>
                        <h1 className="text-2xl font-semibold tracking-tight">Masuk ke Sistem Internal</h1>
                        <p className="text-sm text-muted-foreground">
                            Akses khusus Kepala Sekolah, Ketua SDM, dan Pimpinan Yayasan.
                        </p>
                    </div>

                    {flash.success && (
                        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <AlertDescription>{flash.success}</AlertDescription>
                        </Alert>
                    )}

                    <Card>
                        <form onSubmit={handleSubmit}>
                            <CardHeader>
                                <CardTitle className="flex items-center gap-2 text-base">
                                    <LockKeyhole className="h-4 w-4" />
                                    Autentikasi Pengguna
                                </CardTitle>
                                <CardDescription>
                                    Gunakan surel dan kata sandi akun internal yang telah terdaftar.
                                </CardDescription>
                            </CardHeader>

                            <CardContent className="space-y-4">
                                <div className="space-y-2">
                                    <Label htmlFor="email">Alamat Surel</Label>
                                    <Input
                                        id="email"
                                        type="email"
                                        autoComplete="username"
                                        placeholder="nama@putraharapan.id"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        required
                                    />
                                    {errors.email && <p className="text-xs text-destructive">{errors.email}</p>}
                                </div>

                                <div className="space-y-2">
                                    <Label htmlFor="password">Kata Sandi</Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        autoComplete="current-password"
                                        value={data.password}
                                        onChange={(e) => setData('password', e.target.value)}
                                        required
                                    />
                                    {errors.password && <p className="text-xs text-destructive">{errors.password}</p>}
                                </div>

                                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                                    <input
                                        type="checkbox"
                                        className="h-4 w-4 rounded border-input"
                                        checked={data.remember}
                                        onChange={(e) => setData('remember', e.target.checked)}
                                    />
                                    Ingat sesi masuk saya
                                </label>
                            </CardContent>

                            <CardFooter className="flex flex-col gap-3">
                                <Button type="submit" className="w-full" disabled={processing}>
                                    {processing ? 'Memproses...' : 'Masuk'}
                                </Button>

                                <div className="w-full border-t pt-3 text-center">
                                    <p className="mb-2 text-xs text-muted-foreground">
                                        Calon guru atau karyawan yang ingin melamar?
                                    </p>
                                    <Button type="button" variant="outline" className="w-full" asChild>
                                        <Link href="/pendaftaran">
                                            <FileUser className="h-4 w-4" />
                                            Buka Formulir Pendaftaran Pelamar
                                        </Link>
                                    </Button>
                                </div>
                            </CardFooter>
                        </form>
                    </Card>

                    <p className="text-center text-xs text-muted-foreground">
                        Guru dan pegawai aktif tidak memerlukan akun login. Pengelolaan akun dilakukan oleh pihak
                        berwenang di yayasan.
                    </p>
                </div>
            </div>
        </>
    );
}
