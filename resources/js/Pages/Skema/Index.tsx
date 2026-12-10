import { Head, Link } from '@inertiajs/react';
import { Eye, Settings2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface JabatanSkemaRow {
    id: number;
    nama: string;
    is_kepala_sekolah: boolean;
    jenjang: JenjangOption;
    skema: {
        id: number;
        skala_maks: number;
        mode_bobot: string;
        kriteria_count: number;
    } | null;
    can_manage: boolean;
}

interface KatalogKriteriaItem {
    id: number;
    kode: string;
    nama: string;
    jenis: 'benefit' | 'cost';
    sumber_data: string;
    deskripsi: string | null;
}

interface SkemaIndexProps {
    jabatanList: JabatanSkemaRow[];
    katalogKriteria: KatalogKriteriaItem[];
}

export default function SkemaIndex({ jabatanList, katalogKriteria }: SkemaIndexProps) {
    return (
        <AppLayout
            title="Skema Jabatan & Katalog Kriteria SAW"
            description="Pilih kriteria dari katalog bawaan, susun tingkat sub-kriteria dinamis, dan atur bobot sesuai kewenangan (FR-20 s.d. FR-25)."
        >
            <Head title="Skema Jabatan SAW" />

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Katalog Kriteria Bawaan HRIS (Tertutup — FR-20)</CardTitle>
                    <CardDescription>
                        Kriteria penilaian hanya berasal dari 6 katalog berikut yang datanya bersumber dari HRIS.
                        Penambahan kriteria bebas di luar katalog tidak diperbolehkan.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {katalogKriteria.map((item) => (
                            <div key={item.id} className="rounded-lg border bg-muted/20 p-3 text-sm">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium">{item.nama}</span>
                                    <Badge
                                        variant={item.jenis === 'cost' ? 'destructive' : 'default'}
                                        className="uppercase text-[10px]"
                                    >
                                        {item.jenis}
                                    </Badge>
                                </div>
                                <p className="mt-1 text-xs text-muted-foreground">{item.deskripsi}</p>
                                <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                                    Sumber: {item.sumber_data}
                                </p>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                    <CardTitle className="text-base">Daftar Skema per Jabatan &amp; Jenjang (FR-21)</CardTitle>
                    <CardDescription>
                        Ketua SDM mengatur skema jabatan Kepala Sekolah; Kepala Sekolah mengatur skema jabatan
                        struktural pada jenjangnya; Pimpinan Yayasan melihat seluruh skema.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Jenjang</TableHead>
                                    <TableHead>Jabatan</TableHead>
                                    <TableHead>Kewenangan Promosi</TableHead>
                                    <TableHead>Status Skema</TableHead>
                                    <TableHead>Mode Bobot</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {jabatanList.map((item) => (
                                    <TableRow key={item.id}>
                                        <TableCell>
                                            <Badge variant="outline">{item.jenjang.kode}</Badge>
                                        </TableCell>
                                        <TableCell className="font-medium">{item.nama}</TableCell>
                                        <TableCell>
                                            <Badge variant={item.is_kepala_sekolah ? 'default' : 'secondary'}>
                                                {item.is_kepala_sekolah ? 'Kepala Sekolah (Ketua SDM)' : 'Struktural (Kepsek)'}
                                            </Badge>
                                        </TableCell>
                                        <TableCell>
                                            {item.skema ? (
                                                <Badge variant="default">
                                                    Aktif ({item.skema.kriteria_count} kriteria)
                                                </Badge>
                                            ) : (
                                                <Badge variant="outline">Belum dikonfigurasi</Badge>
                                            )}
                                        </TableCell>
                                        <TableCell className="text-xs">
                                            {item.skema ? (
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant="secondary" className="uppercase text-[10px]">
                                                        {item.skema.mode_bobot}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-[10px]">
                                                        Skala 1–{item.skema.skala_maks}
                                                    </Badge>
                                                </div>
                                            ) : (
                                                '—'
                                            )}
                                        </TableCell>
                                        <TableCell className="text-right">
                                            <Button size="sm" variant={item.can_manage ? 'default' : 'outline'} asChild>
                                                <Link href={`/skema/${item.id}`}>
                                                    {item.can_manage ? (
                                                        <>
                                                            <Settings2 className="h-3.5 w-3.5" />
                                                            Kelola Skema
                                                        </>
                                                    ) : (
                                                        <>
                                                            <Eye className="h-3.5 w-3.5" />
                                                            Lihat Skema
                                                        </>
                                                    )}
                                                </Link>
                                            </Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
