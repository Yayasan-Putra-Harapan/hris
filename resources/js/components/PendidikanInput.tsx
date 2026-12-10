import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';

interface PendidikanInputProps {
    idPrefix: string;
    label?: string;
    value: string;
    options: string[];
    onChange: (combinedValue: string) => void;
    required?: boolean;
    allowEmpty?: boolean;
    error?: string;
}

function splitPendidikan(raw: string, options: string[]): { jenjang: string; jurusan: string } {
    const leadingTrimmed = raw.replace(/^\s+/, '');
    if (!leadingTrimmed) {
        return { jenjang: '', jurusan: '' };
    }

    // Urutkan opsi terpanjang lebih dulu agar "SMA/MA/SMK/MAK" cocok sebelum awalan lain
    const sorted = [...options].sort((a, b) => b.length - a.length);
    for (const opt of sorted) {
        if (leadingTrimmed.trim().toUpperCase() === opt.toUpperCase()) {
            return { jenjang: opt, jurusan: '' };
        }
        if (leadingTrimmed.toUpperCase().startsWith(`${opt.toUpperCase()} `)) {
            return {
                jenjang: opt,
                // Jangan trim spasi di akhir agar pengguna dapat mengetik jurusan lebih dari satu kata
                jurusan: leadingTrimmed.slice(opt.length + 1),
            };
        }
    }

    // Dukung awalan pendek SMA/SMK/MA/MAK dari data eksternal
    const sltaMatch = leadingTrimmed.match(/^(SMA|SMK|MA|MAK)\b\s*(.*)$/i);
    if (sltaMatch && options.includes('SMA/MA/SMK/MAK')) {
        return {
            jenjang: 'SMA/MA/SMK/MAK',
            jurusan: sltaMatch[2] ?? '',
        };
    }

    return { jenjang: '', jurusan: leadingTrimmed };
}

function combinePendidikan(jenjang: string, jurusan: string): string {
    const j = jenjang.trim();
    if (!j) {
        return '';
    }
    const prodi = jurusan.replace(/^\s+/, '');
    if (!prodi) {
        return j;
    }

    return `${j} ${prodi}`.slice(0, 50);
}

export default function PendidikanInput({
    idPrefix,
    label = 'Pendidikan Terakhir',
    value,
    options,
    onChange,
    required = false,
    allowEmpty = false,
    error,
}: PendidikanInputProps) {
    const { jenjang, jurusan } = splitPendidikan(value, options);
    const maxJurusanLength = Math.max(10, 50 - (jenjang ? jenjang.length + 1 : 0));

    return (
        <div className="space-y-1.5">
            <Label htmlFor={`${idPrefix}_jenjang`}>
                {label}
                {required ? ' *' : ''}
            </Label>
            <div className="grid gap-2 sm:grid-cols-12">
                <div className="sm:col-span-5">
                    <NativeSelect
                        id={`${idPrefix}_jenjang`}
                        value={jenjang}
                        onChange={(e) => onChange(combinePendidikan(e.target.value, jurusan))}
                        required={required}
                    >
                        {allowEmpty && <option value="">-- Belum diisi --</option>}
                        {options.map((opt) => (
                            <option key={opt} value={opt}>
                                {opt}
                            </option>
                        ))}
                    </NativeSelect>
                </div>
                <div className="sm:col-span-7">
                    <Input
                        id={`${idPrefix}_jurusan`}
                        placeholder="Jurusan / Prodi (mis. Pendidikan, Manajemen)"
                        value={jurusan}
                        maxLength={maxJurusanLength}
                        disabled={!jenjang}
                        onChange={(e) => onChange(combinePendidikan(jenjang, e.target.value))}
                    />
                </div>
            </div>
            {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
    );
}
