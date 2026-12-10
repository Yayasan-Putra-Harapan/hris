import { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';

export interface TimelineEventItem {
    id: string;
    tanggal: string;
    kategori: string;
    judul: string;
    keterangan: string;
}

interface LinimasaTabProps {
    events: TimelineEventItem[];
}

const categoryLabels: Record<string, string> = {
    kepegawaian: 'Kepegawaian',
    kontrak_sk: 'Kontrak & SK',
    jabatan: 'Mutasi & Promosi',
    pelatihan: 'Pelatihan',
    target: 'Target Peningkatan',
    sertifikasi: 'Sertifikasi',
    pelanggaran: 'Pelanggaran',
    pengakhiran: 'Pengakhiran Kerja',
};

export default function LinimasaTab({ events }: LinimasaTabProps) {
    const [search, setSearch] = useState('');
    const [kategori, setKategori] = useState('');

    const filtered = useMemo(() => {
        const keyword = search.trim().toLowerCase();
        return events.filter((e) => {
            if (kategori && e.kategori !== kategori) {
                return false;
            }
            if (!keyword) {
                return true;
            }
            return (
                e.judul.toLowerCase().includes(keyword) ||
                e.keterangan.toLowerCase().includes(keyword) ||
                e.tanggal.includes(keyword)
            );
        });
    }, [events, search, kategori]);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                    <Clock className="h-4 w-4" />
                    Linimasa Riwayat Pegawai (FR-18)
                </CardTitle>
                <CardDescription>
                    Gabungan kronologis seluruh peristiwa kepegawaian dengan pencarian dan penyaringan kategori.
                </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-12">
                    <div className="sm:col-span-7">
                        <Input
                            placeholder="Cari judul, keterangan, atau tahun (mis. 2024)..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>
                    <div className="sm:col-span-5">
                        <NativeSelect value={kategori} onChange={(e) => setKategori(e.target.value)}>
                            <option value="">Semua Kategori</option>
                            {Object.entries(categoryLabels).map(([key, label]) => (
                                <option key={key} value={key}>
                                    {label}
                                </option>
                            ))}
                        </NativeSelect>
                    </div>
                </div>

                {filtered.length === 0 ? (
                    <p className="py-8 text-center text-sm text-muted-foreground">
                        Tidak ada peristiwa pada linimasa yang sesuai penyaringan.
                    </p>
                ) : (
                    <ol className="space-y-3 border-l-2 border-border pl-4">
                        {filtered.map((item) => (
                            <li key={item.id} className="rounded-md border bg-muted/20 p-3 text-sm">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant={
                                                item.kategori === 'pelanggaran' || item.kategori === 'pengakhiran'
                                                    ? 'destructive'
                                                    : 'secondary'
                                            }
                                            className="text-[11px]"
                                        >
                                            {categoryLabels[item.kategori] ?? item.kategori}
                                        </Badge>
                                        <span className="font-medium">{item.judul}</span>
                                    </div>
                                    <span className="font-mono text-xs text-muted-foreground">{item.tanggal}</span>
                                </div>
                                {item.keterangan && (
                                    <p className="mt-1 text-xs text-muted-foreground">{item.keterangan}</p>
                                )}
                            </li>
                        ))}
                    </ol>
                )}
            </CardContent>
        </Card>
    );
}
