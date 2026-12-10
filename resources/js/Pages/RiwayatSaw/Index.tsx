import { Head, Link } from '@inertiajs/react';
import { Calculator, Eye, History } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';

interface PerhitunganRow {
    id: number;
    nama_jabatan: string;
    nama_jenjang: string;
    jenjang_kode: string;
    mode_bobot: string;
    pelaksana: string;
    waktu: string;
    kandidat_count: number;
    status_persetujuan: 'menunggu' | 'disetujui' | 'ditolak';
    penyetuju: string | null;
    disetujui_pada: string | null;
}

interface RiwayatSawIndexProps {
    perhitunganList: PerhitunganRow[];
    canRunSaw: boolean;
}

export default function RiwayatSawIndex({ perhitunganList, canRunSaw }: RiwayatSawIndexProps) {
    return (
        <AppLayout
            title="Riwayat Hasil Perhitungan SAW"
            description="Setiap hasil tersimpan sebagai salinan tetap (snapshot) yang tidak berubah saat skema atau bobot diperbarui (FR-32, BR-07)."
        >
            <Head title="Riwayat Hasil SAW" />

            <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                    <div>
                        <CardTitle className="flex items-center gap-2 text-base">
                            <History className="h-4 w-4" />
                            Daftar Riwayat Perhitungan
                        </CardTitle>
                        <CardDescription>
                            Menampilkan {perhitunganList.length} perhitungan dalam kewenangan Anda.
                        </CardDescription>
                    </div>

                    {canRunSaw && (
                        <Button size="sm" asChild>
                            <Link href="/rekomendasi">
                                <Calculator className="h-4 w-4" />
                                Jalankan Perhitungan Baru
                            </Link>
                        </Button>
                    )}
                </CardHeader>
                <CardContent>
                    <div className="rounded-md border">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>ID</TableHead>
                                    <TableHead>Waktu</TableHead>
                                    <TableHead>Jenjang &amp; Jabatan</TableHead>
                                    <TableHead>Mode Bobot</TableHead>
                                    <TableHead>Kandidat</TableHead>
                                    <TableHead>Dijalankan Oleh</TableHead>
                                    <TableHead>Persetujuan Pimpinan</TableHead>
                                    <TableHead className="text-right">Aksi</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {perhitunganList.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={8} className="py-8 text-center text-muted-foreground">
                                            Belum ada riwayat perhitungan SAW.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    perhitunganList.map((item) => (
                                        <TableRow key={item.id}>
                                            <TableCell className="font-mono text-xs">#{item.id}</TableCell>
                                            <TableCell className="font-mono text-xs">{item.waktu}</TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5">
                                                    <Badge variant="outline">{item.jenjang_kode}</Badge>
                                                    <span className="font-medium">{item.nama_jabatan}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="secondary" className="uppercase text-[11px]">
                                                    {item.mode_bobot}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>{item.kandidat_count} orang</TableCell>
                                            <TableCell className="text-sm">{item.pelaksana}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={
                                                        item.status_persetujuan === 'disetujui'
                                                            ? 'default'
                                                            : item.status_persetujuan === 'ditolak'
                                                              ? 'destructive'
                                                              : 'outline'
                                                    }
                                                >
                                                    {item.status_persetujuan === 'disetujui'
                                                        ? 'Disetujui'
                                                        : item.status_persetujuan === 'ditolak'
                                                          ? 'Ditolak'
                                                          : 'Menunggu'}
                                                </Badge>
                                                {item.penyetuju && (
                                                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                                                        {item.penyetuju}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <Button size="sm" variant="outline" asChild>
                                                    <Link href={`/riwayat-saw/${item.id}`}>
                                                        <Eye className="h-3.5 w-3.5" />
                                                        Lihat Detail
                                                    </Link>
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </AppLayout>
    );
}
