import { type FormEvent, useMemo, useState } from 'react';
import { Head, Link, router } from '@inertiajs/react';
import { AlertTriangle, ArrowLeft, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import AppLayout from '@/layouts/AppLayout';
import type { JenjangOption } from '@/types/hris';

interface KatalogItem {
    id: number;
    kode: string;
    nama: string;
    jenis: 'benefit' | 'cost';
    sumber_data: string;
    tipe_pencocokan: 'range' | 'category';
}

interface TingkatItem {
    id?: number;
    urutan_tingkat: number;
    label: string;
    aturan_pencocokan: {
        type?: 'range' | 'category';
        min?: number | null;
        max?: number | null;
        max_inclusive?: boolean;
        values?: string[];
    };
    nilai: number;
}

interface SkemaKriteriaItem {
    id: number;
    kriteria_id: number;
    kode: string;
    nama: string;
    jenis: 'benefit' | 'cost';
    sumber_data: string;
    tipe_pencocokan: 'range' | 'category';
    bobot: number;
    bobot_persen: number;
    urutan: number;
    tingkat: TingkatItem[];
}

interface SkemaShowProps {
    jabatan: {
        id: number;
        nama: string;
        is_kepala_sekolah: boolean;
        jenjang: JenjangOption;
    };
    katalogKriteria: KatalogItem[];
    skema: {
        id: number;
        skala_maks: number;
        mode_bobot: string;
        kriteria: SkemaKriteriaItem[];
    } | null;
    riwayatBobot: Array<{
        id: number;
        kriteria: string;
        bobot_lama_persen: number;
        bobot_baru_persen: number;
        pelaku: string;
        waktu: string;
    }>;
    canManage: boolean;
    errors?: Record<string, string>;
}

interface EditableLevel {
    label: string;
    type: 'range' | 'category';
    min: string;
    max: string;
    valuesText: string;
}

export default function SkemaShow({
    jabatan,
    katalogKriteria,
    skema,
    riwayatBobot,
    canManage,
    errors = {},
}: SkemaShowProps) {
    const [selectedIds, setSelectedIds] = useState<number[]>(
        skema ? skema.kriteria.map((k) => k.kriteria_id) : []
    );

    const [skalaMaks, setSkalaMaks] = useState<string>(skema ? String(skema.skala_maks) : '5');

    const activeScaleMax = Math.max(2, parseInt(skalaMaks, 10) || (skema?.skala_maks ?? 5));

    const formatScore = (value: number): string => {
        return String(Number(value.toFixed(4)));
    };

    const computeUniformScore = (totalLevels: number, orderT: number, jenis: 'benefit' | 'cost', scaleMax: number): number => {
        if (totalLevels <= 1) {
            return jenis === 'benefit' ? scaleMax : 1;
        }
        const span = scaleMax - 1;
        const steps = totalLevels - 1;
        return jenis === 'benefit'
            ? 1 + ((totalLevels - orderT) / steps) * span
            : 1 + ((orderT - 1) / steps) * span;
    };

    const handleSaveSkala = (e: FormEvent) => {
        e.preventDefault();
        router.put(
            `/skema/${jabatan.id}/skala`,
            { skala_maks: activeScaleMax },
            {
                preserveScroll: true,
                onSuccess: () => router.reload(),
            }
        );
    };

    const [weights, setWeights] = useState<Record<number, string>>(() => {
        const map: Record<number, string> = {};
        if (skema) {
            for (const item of skema.kriteria) {
                map[item.id] = String(item.bobot_persen);
            }
        }
        return map;
    });

    const [levelsBySkemaKriteria, setLevelsBySkemaKriteria] = useState<Record<number, EditableLevel[]>>(() => {
        const map: Record<number, EditableLevel[]> = {};
        if (skema) {
            for (const item of skema.kriteria) {
                map[item.id] = item.tingkat.map((t) => ({
                    label: t.label,
                    type: t.aturan_pencocokan?.type ?? item.tipe_pencocokan,
                    min: t.aturan_pencocokan?.min !== undefined && t.aturan_pencocokan?.min !== null ? String(t.aturan_pencocokan.min) : '',
                    max: t.aturan_pencocokan?.max !== undefined && t.aturan_pencocokan?.max !== null ? String(t.aturan_pencocokan.max) : '',
                    valuesText: Array.isArray(t.aturan_pencocokan?.values) ? t.aturan_pencocokan.values.join(', ') : '',
                }));
            }
        }
        return map;
    });

    const toggleKriteria = (id: number) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    const handleSyncKriteria = (e: FormEvent) => {
        e.preventDefault();
        router.post(
            `/skema/${jabatan.id}/kriteria`,
            { kriteria_ids: selectedIds },
            {
                preserveScroll: true,
                onSuccess: () => router.reload(),
            }
        );
    };

    const totalBobotPersen = useMemo(() => {
        if (!skema) return 0;
        return skema.kriteria.reduce((sum, item) => sum + (parseFloat(weights[item.id] ?? '0') || 0), 0);
    }, [skema, weights]);

    const hasNegativeWeight = useMemo(() => {
        if (!skema) return false;
        return skema.kriteria.some((item) => (parseFloat(weights[item.id] ?? '0') || 0) < 0);
    }, [skema, weights]);

    const isWeightValid = Math.abs(totalBobotPersen - 100) <= 0.01 && !hasNegativeWeight;

    const handleSaveBobot = (e: FormEvent) => {
        e.preventDefault();
        if (!skema) return;

        router.put(
            `/skema/${jabatan.id}/bobot`,
            {
                bobot: skema.kriteria.map((item) => ({
                    skema_kriteria_id: item.id,
                    persen: parseFloat(weights[item.id] ?? '0') || 0,
                })),
            },
            { preserveScroll: true }
        );
    };

    const handleResetEw = () => {
        router.post(`/skema/${jabatan.id}/bobot/reset-ew`, {}, {
            preserveScroll: true,
            onSuccess: () => router.reload(),
        });
    };

    const addLevel = (skemaKriteriaId: number, defaultType: 'range' | 'category') => {
        setLevelsBySkemaKriteria((prev) => ({
            ...prev,
            [skemaKriteriaId]: [
                ...(prev[skemaKriteriaId] ?? []),
                { label: '', type: defaultType, min: '', max: '', valuesText: '' },
            ],
        }));
    };

    const removeLevel = (skemaKriteriaId: number, idx: number) => {
        setLevelsBySkemaKriteria((prev) => ({
            ...prev,
            [skemaKriteriaId]: (prev[skemaKriteriaId] ?? []).filter((_, i) => i !== idx),
        }));
    };

    const updateLevelField = (
        skemaKriteriaId: number,
        idx: number,
        field: keyof EditableLevel,
        value: string
    ) => {
        setLevelsBySkemaKriteria((prev) => {
            const list = [...(prev[skemaKriteriaId] ?? [])];
            list[idx] = { ...list[idx], [field]: value };
            return { ...prev, [skemaKriteriaId]: list };
        });
    };

    const saveLevels = (skemaKriteriaId: number) => {
        const levels = levelsBySkemaKriteria[skemaKriteriaId] ?? [];
        router.put(
            `/skema/${jabatan.id}/kriteria/${skemaKriteriaId}/tingkat`,
            {
                tingkat: levels.map((lvl) => ({
                    label: lvl.label,
                    type: lvl.type,
                    min: lvl.type === 'range' && lvl.min !== '' ? parseFloat(lvl.min) : null,
                    max: lvl.type === 'range' && lvl.max !== '' ? parseFloat(lvl.max) : null,
                    values:
                        lvl.type === 'category'
                            ? lvl.valuesText
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                            : [],
                })),
            },
            { preserveScroll: true }
        );
    };

    return (
        <AppLayout
            title={`Skema Jabatan: ${jabatan.nama}`}
            description={`Jenjang ${jabatan.jenjang.kode} — ${jabatan.jenjang.nama}${!canManage ? ' (Mode Hanya Baca)' : ''}`}
        >
            <Head title={`Skema — ${jabatan.nama}`} />

            <div className="flex flex-wrap items-center justify-between gap-2">
                <Button variant="outline" size="sm" asChild>
                    <Link href="/skema">
                        <ArrowLeft className="h-4 w-4" />
                        Kembali ke Daftar Skema
                    </Link>
                </Button>
                {skema && (
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">Skala Seragam: 1–{skema.skala_maks}</Badge>
                        <Badge variant="secondary" className="uppercase">
                            Mode Bobot: {skema.mode_bobot === 'ew' ? 'Equal Weighting (EW)' : 'Bobot Manual Yayasan'}
                        </Badge>
                    </div>
                )}
            </div>

            {Object.keys(errors).length > 0 && (
                <Alert variant="destructive">
                    <AlertTriangle className="h-4 w-4" />
                    <AlertDescription>
                        <ul className="list-disc pl-4 text-xs">
                            {Object.values(errors).map((msg, idx) => (
                                <li key={idx}>{msg}</li>
                            ))}
                        </ul>
                    </AlertDescription>
                </Alert>
            )}

            {/* 1. Pemilihan Kriteria dari Katalog 6 Kriteria Tertutup */}
            <Card>
                <CardHeader>
                    <CardTitle className="text-base">1. Pilih Kriteria dari Katalog Bawaan (FR-20, FR-21, FR-23)</CardTitle>
                    <CardDescription>
                        Pilih minimal 2 kriteria. Setiap kali daftar kriteria berubah, bobot otomatis diatur sama rata
                        (Equal Weighting = 1/n).
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSyncKriteria} className="space-y-4">
                        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                            {katalogKriteria.map((item) => {
                                const checked = selectedIds.includes(item.id);
                                return (
                                    <label
                                        key={item.id}
                                        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition-colors ${
                                            checked ? 'border-primary bg-primary/5' : 'bg-card'
                                        } ${!canManage ? 'cursor-default opacity-80' : ''}`}
                                    >
                                        <input
                                            type="checkbox"
                                            className="mt-0.5 h-4 w-4"
                                            checked={checked}
                                            disabled={!canManage}
                                            onChange={() => toggleKriteria(item.id)}
                                        />
                                        <div className="space-y-1">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium">{item.nama}</span>
                                                <Badge
                                                    variant={item.jenis === 'cost' ? 'destructive' : 'outline'}
                                                    className="uppercase text-[10px]"
                                                >
                                                    {item.jenis}
                                                </Badge>
                                            </div>
                                            <div className="font-mono text-[11px] text-muted-foreground">
                                                {item.sumber_data}
                                            </div>
                                        </div>
                                    </label>
                                );
                            })}
                        </div>

                        {canManage && (
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-xs text-muted-foreground">
                                    Terpilih: <strong>{selectedIds.length}</strong> kriteria (minimal 2).
                                </span>
                                <Button type="submit" disabled={selectedIds.length < 2}>
                                    <Save className="h-4 w-4" />
                                    Simpan Kriteria &amp; Terapkan Bobot EW
                                </Button>
                            </div>
                        )}
                    </form>
                </CardContent>
            </Card>

            {/* 2. Pengaturan Skala Seragam (Anti-Bias Beda Jumlah Tingkat) */}
            {skema && skema.kriteria.length >= 2 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">
                            2. Skala Nilai Sub-Kriteria Seragam (Rentang 1 s.d. S)
                        </CardTitle>
                        <CardDescription>
                            Seluruh kriteria pada skema ini dipetakan secara konsisten ke rentang{' '}
                            <strong>1 s.d. {activeScaleMax}</strong> berapa pun jumlah tingkat sub-kriterianya (2, 3, 5,
                            atau 8 tingkat), sehingga rentang normalisasi semua kriteria seragam (
                            <strong>{(1 / activeScaleMax).toFixed(4)} s.d. 1.0000</strong>) dan bebas bias skala.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSaveSkala} className="flex flex-wrap items-end justify-between gap-4">
                            <div className="space-y-2">
                                <Label>Pilih Preset Skala atau Masukkan Batas Atas (S)</Label>
                                <div className="flex flex-wrap items-center gap-2">
                                    {[2, 3, 5, 10, 100].map((preset) => (
                                        <Button
                                            key={preset}
                                            type="button"
                                            size="sm"
                                            disabled={!canManage}
                                            variant={activeScaleMax === preset ? 'default' : 'outline'}
                                            onClick={() => setSkalaMaks(String(preset))}
                                        >
                                            1–{preset}
                                        </Button>
                                    ))}
                                    <div className="flex items-center gap-1.5 pl-2">
                                        <span className="text-xs text-muted-foreground">1 s.d.</span>
                                        <Input
                                            type="number"
                                            min={2}
                                            max={100}
                                            disabled={!canManage}
                                            value={skalaMaks}
                                            onChange={(e) => setSkalaMaks(e.target.value)}
                                            className="w-20"
                                        />
                                    </div>
                                </div>
                            </div>

                            {canManage && (
                                <Button type="submit" disabled={activeScaleMax < 2 || activeScaleMax > 100}>
                                    <Save className="h-4 w-4" />
                                    Terapkan Skala 1–{activeScaleMax}
                                </Button>
                            )}
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* 3. Pembobotan EW & Manual (Total 100%) */}
            {skema && skema.kriteria.length >= 2 && (
                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                        <div>
                            <CardTitle className="text-base">3. Pengaturan Bobot Kriteria (FR-23, FR-24, FR-25)</CardTitle>
                            <CardDescription>
                                Bobot awal otomatis Equal Weighting (1/n). Bobot manual harus non-negatif dan berjumlah
                                tepat 100%.
                            </CardDescription>
                        </div>
                        {canManage && (
                            <Button type="button" variant="outline" size="sm" onClick={handleResetEw}>
                                <RotateCcw className="h-3.5 w-3.5" />
                                Kembalikan ke Sama Rata (EW)
                            </Button>
                        )}
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSaveBobot} className="space-y-4">
                            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                {skema.kriteria.map((item) => (
                                    <div key={item.id} className="space-y-1.5 rounded-lg border p-3">
                                        <div className="flex items-center justify-between">
                                            <Label>{item.nama}</Label>
                                            <Badge variant="outline" className="uppercase text-[10px]">
                                                {item.jenis}
                                            </Badge>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <Input
                                                type="number"
                                                step="0.01"
                                                min="0"
                                                max="100"
                                                disabled={!canManage}
                                                value={weights[item.id] ?? ''}
                                                onChange={(e) =>
                                                    setWeights((prev) => ({ ...prev, [item.id]: e.target.value }))
                                                }
                                            />
                                            <span className="text-sm font-medium text-muted-foreground">%</span>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-muted/30 px-4 py-3">
                                <div className="flex items-center gap-2 text-sm">
                                    <span>Total Bobot:</span>
                                    <Badge variant={isWeightValid ? 'default' : 'destructive'}>
                                        {totalBobotPersen.toFixed(2)}%
                                    </Badge>
                                    {!isWeightValid && (
                                        <span className="text-xs text-destructive">
                                            Total bobot harus tepat 100% dan tidak boleh negatif sebelum disimpan.
                                        </span>
                                    )}
                                </div>

                                {canManage && (
                                    <Button type="submit" disabled={!isWeightValid}>
                                        <Save className="h-4 w-4" />
                                        Simpan Bobot Manual
                                    </Button>
                                )}
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            {/* 4. Sub-Kriteria Dinamis */}
            {skema && skema.kriteria.length >= 2 && (
                <div className="space-y-4">
                    <div>
                        <h2 className="text-lg font-semibold">4. Susunan Sub-Kriteria Dinamis (FR-22)</h2>
                        <p className="text-sm text-muted-foreground">
                            Urutkan tingkat dari <strong>terbaik (t = 1)</strong> ke terburuk. Jumlah tingkat bebas dan
                            boleh berbeda antarkriteria. Nilai x_ij dipetakan otomatis ke skala seragam{' '}
                            <strong>1 s.d. {activeScaleMax}</strong> (Benefit: tertinggi {activeScaleMax} → terendah 1;
                            Cost: terbaik 1 → terburuk {activeScaleMax}).
                        </p>
                    </div>

                    {skema.kriteria.map((item) => {
                        const levels = levelsBySkemaKriteria[item.id] ?? [];
                        const totalLevels = levels.length;

                        return (
                            <Card key={item.id}>
                                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <CardTitle className="text-base">{item.nama}</CardTitle>
                                        <Badge variant={item.jenis === 'cost' ? 'destructive' : 'default'}>
                                            {item.jenis.toUpperCase()}
                                        </Badge>
                                        <Badge variant="outline">{totalLevels} tingkat</Badge>
                                    </div>
                                    {canManage && (
                                        <div className="flex items-center gap-2">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() => addLevel(item.id, item.tipe_pencocokan)}
                                            >
                                                <Plus className="h-3.5 w-3.5" />
                                                Tambah Tingkat
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                disabled={totalLevels < 2}
                                                onClick={() => saveLevels(item.id)}
                                            >
                                                <Save className="h-3.5 w-3.5" />
                                                Simpan Sub-Kriteria
                                            </Button>
                                        </div>
                                    )}
                                </CardHeader>
                                <CardContent>
                                    <div className="rounded-md border">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead className="w-16">t</TableHead>
                                                    <TableHead className="w-20">Nilai x_ij</TableHead>
                                                    <TableHead>Label Tingkat (Terbaik → Terburuk)</TableHead>
                                                    <TableHead>Aturan Pencocokan ({item.tipe_pencocokan})</TableHead>
                                                    {canManage && <TableHead className="w-14 text-right">Hapus</TableHead>}
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {levels.map((lvl, idx) => {
                                                    const t = idx + 1;
                                                    const autoScore = computeUniformScore(
                                                        totalLevels,
                                                        t,
                                                        item.jenis,
                                                        activeScaleMax
                                                    );

                                                    return (
                                                        <TableRow key={idx}>
                                                            <TableCell className="font-mono text-xs">{t}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="secondary" className="font-mono">
                                                                    {formatScore(autoScore)}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell>
                                                                <Input
                                                                    disabled={!canManage}
                                                                    value={lvl.label}
                                                                    onChange={(e) =>
                                                                        updateLevelField(
                                                                            item.id,
                                                                            idx,
                                                                            'label',
                                                                            e.target.value
                                                                        )
                                                                    }
                                                                />
                                                            </TableCell>
                                                            <TableCell>
                                                                {lvl.type === 'range' ? (
                                                                    <div className="flex items-center gap-2">
                                                                        <Input
                                                                            type="number"
                                                                            step="0.01"
                                                                            placeholder="Min (≥)"
                                                                            disabled={!canManage}
                                                                            value={lvl.min}
                                                                            onChange={(e) =>
                                                                                updateLevelField(
                                                                                    item.id,
                                                                                    idx,
                                                                                    'min',
                                                                                    e.target.value
                                                                                )
                                                                            }
                                                                        />
                                                                        <span className="text-xs text-muted-foreground">
                                                                            s.d. &lt;
                                                                        </span>
                                                                        <Input
                                                                            type="number"
                                                                            step="0.01"
                                                                            placeholder="Max (<)"
                                                                            disabled={!canManage}
                                                                            value={lvl.max}
                                                                            onChange={(e) =>
                                                                                updateLevelField(
                                                                                    item.id,
                                                                                    idx,
                                                                                    'max',
                                                                                    e.target.value
                                                                                )
                                                                            }
                                                                        />
                                                                    </div>
                                                                ) : (
                                                                    <Input
                                                                        placeholder="Pisahkan dengan koma (mis. S3 atau tidak_ada)"
                                                                        disabled={!canManage}
                                                                        value={lvl.valuesText}
                                                                        onChange={(e) =>
                                                                            updateLevelField(
                                                                                item.id,
                                                                                idx,
                                                                                'valuesText',
                                                                                e.target.value
                                                                            )
                                                                        }
                                                                    />
                                                                )}
                                                            </TableCell>
                                                            {canManage && (
                                                                <TableCell className="text-right">
                                                                    <Button
                                                                        type="button"
                                                                        size="icon"
                                                                        variant="ghost"
                                                                        disabled={totalLevels <= 2}
                                                                        onClick={() => removeLevel(item.id, idx)}
                                                                    >
                                                                        <Trash2 className="h-4 w-4 text-muted-foreground" />
                                                                    </Button>
                                                                </TableCell>
                                                            )}
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    </div>
                                </CardContent>
                            </Card>
                        );
                    })}
                </div>
            )}

            {/* 4. Riwayat Perubahan Bobot (FR-25) */}
            {riwayatBobot.length > 0 && (
                <Card>
                    <CardHeader>
                        <CardTitle className="text-base">Riwayat Perubahan Bobot (FR-25)</CardTitle>
                        <CardDescription>
                            Perubahan bobot hanya berlaku untuk perhitungan berikutnya dan tidak mengubah hasil lama
                            (BR-07).
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="rounded-md border">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Waktu</TableHead>
                                        <TableHead>Pelaku</TableHead>
                                        <TableHead>Kriteria</TableHead>
                                        <TableHead>Bobot Lama → Baru</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {riwayatBobot.map((log) => (
                                        <TableRow key={log.id}>
                                            <TableCell className="font-mono text-xs">{log.waktu}</TableCell>
                                            <TableCell className="text-sm">{log.pelaku}</TableCell>
                                            <TableCell className="text-sm">{log.kriteria}</TableCell>
                                            <TableCell className="font-mono text-xs">
                                                {log.bobot_lama_persen}% → {log.bobot_baru_persen}%
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </CardContent>
                </Card>
            )}
        </AppLayout>
    );
}
