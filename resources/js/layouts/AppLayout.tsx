import { type ComponentType, type PropsWithChildren, useState } from 'react';
import { Link, router, usePage } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpDown,
    Award,
    BookOpen,
    Briefcase,
    Calculator,
    CheckCircle2,
    Database,
    FileText,
    FileUser,
    GraduationCap,
    History,
    LayoutDashboard,
    Library,
    LogOut,
    Menu,
    ShieldAlert,
    ShieldCheck,
    SlidersHorizontal,
    UserMinus,
    Users,
    X,
} from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import type { SharedPageProps } from '@/types/hris';

interface AppLayoutProps extends PropsWithChildren {
    title?: string;
    description?: string;
}

interface NavItem {
    href: string;
    label: string;
    icon: ComponentType<{ className?: string }>;
    show: boolean;
}

interface NavGroup {
    category: string;
    items: NavItem[];
}

export default function AppLayout({ title, description, children }: AppLayoutProps) {
    const page = usePage<SharedPageProps>();
    const { auth, mdm, flash } = page.props;
    const currentUrl = page.url;
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

    const navGroups: NavGroup[] = [
        {
            category: 'Utama',
            items: [{ href: '/dashboard', label: 'Beranda', icon: LayoutDashboard, show: true }],
        },
        {
            category: 'Kepegawaian',
            items: [
                { href: '/pelamar', label: 'Pelamar', icon: FileUser, show: true },
                { href: '/pegawai', label: 'Pegawai', icon: Users, show: true },
                { href: '/jabatan', label: 'Jabatan Struktural', icon: Briefcase, show: true },
                { href: '/plotting-guru', label: 'Plotting Guru', icon: BookOpen, show: true },
            ],
        },
        {
            category: 'Operasional SDM',
            items: [
                { href: '/kontrak-sk', label: 'Kontrak & SK', icon: FileText, show: true },
                { href: '/mutasi-promosi', label: 'Mutasi & Promosi', icon: ArrowUpDown, show: true },
                { href: '/pelatihan', label: 'Pelatihan & Target', icon: GraduationCap, show: true },
                { href: '/sertifikasi', label: 'Sertifikasi', icon: Award, show: true },
                { href: '/pelanggaran', label: 'Pelanggaran', icon: ShieldAlert, show: true },
                { href: '/pengakhiran-kerja', label: 'Pengakhiran Kerja', icon: UserMinus, show: true },
            ],
        },
        {
            category: 'Promosi (SAW)',
            items: [
                { href: '/skema', label: 'Skema SAW', icon: SlidersHorizontal, show: true },
                {
                    href: '/rekomendasi',
                    label: 'Rekomendasi',
                    icon: Calculator,
                    show: Boolean(auth.user?.can_run_saw),
                },
                { href: '/riwayat-saw', label: 'Riwayat Hasil', icon: History, show: true },
            ],
        },
        {
            category: 'Sistem & Master Data',
            items: [
                { href: '/referensi', label: 'Sinkronisasi MDM', icon: Library, show: true },
                {
                    href: '/pengguna-audit',
                    label: 'Pengguna & Audit',
                    icon: ShieldCheck,
                    show: Boolean(auth.user?.can_manage_users),
                },
            ],
        },
    ]
        .map((group) => ({
            ...group,
            items: group.items.filter((item) => item.show),
        }))
        .filter((group) => group.items.length > 0);

    const handleLogout = () => {
        router.post('/logout');
    };

    const renderSidebarContent = () => (
        <div className="flex h-full flex-col">
            <div className="flex items-center gap-3 border-b px-4 py-4">
                <Link
                    href="/dashboard"
                    className="flex items-center gap-3"
                    onClick={() => setMobileMenuOpen(false)}
                >
                    <img
                        src="/images/logo-putra-harapan.jpg"
                        alt="Logo Yayasan Pendidikan Putra Harapan"
                        className="h-10 w-10 shrink-0 rounded-md border bg-white object-contain p-0.5"
                    />
                    <div className="leading-tight">
                        <div className="text-sm font-semibold tracking-tight text-foreground">
                            HRIS Putra Harapan
                        </div>
                        <div className="text-[11px] text-muted-foreground">Yayasan Pendidikan</div>
                    </div>
                </Link>
            </div>

            <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
                {navGroups.map((group) => (
                    <div key={group.category} className="space-y-1">
                        <div className="px-2.5 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                            {group.category}
                        </div>
                        <ul className="space-y-0.5">
                            {group.items.map((item) => {
                                const Icon = item.icon;
                                const active = currentUrl.startsWith(item.href);

                                return (
                                    <li key={item.href}>
                                        <Link
                                            href={item.href}
                                            onClick={() => setMobileMenuOpen(false)}
                                            className={cn(
                                                'flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors',
                                                active
                                                    ? 'bg-primary text-primary-foreground shadow-xs'
                                                    : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
                                            )}
                                        >
                                            <Icon className="h-4 w-4 shrink-0" />
                                            <span>{item.label}</span>
                                        </Link>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                ))}
            </nav>

            <div className="space-y-3 border-t p-3">
                <div className="flex items-center justify-between px-1">
                    <span className="text-[11px] text-muted-foreground">Sumber Master Data</span>
                    <Badge variant="outline" className="gap-1 text-[11px]">
                        <Database className="h-3 w-3" />
                        {mdm.driver.toUpperCase()}
                    </Badge>
                </div>

                {auth.user && (
                    <div className="rounded-md border bg-muted/40 p-2.5">
                        <div className="truncate text-xs font-medium text-foreground">{auth.user.name}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                            {auth.user.peran_label}
                            {auth.user.jenjang_kode ? ` · ${auth.user.jenjang_kode}` : ' · Semua Jenjang'}
                        </div>
                        <Button
                            variant="outline"
                            size="sm"
                            className="mt-2.5 w-full justify-center"
                            onClick={handleLogout}
                        >
                            <LogOut className="h-3.5 w-3.5" />
                            Keluar
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );

    return (
        <div className="flex min-h-screen bg-background">
            {/* Sidebar kiri tetap untuk desktop */}
            <aside className="sticky top-0 hidden h-screen w-64 shrink-0 border-r bg-card lg:block">
                {renderSidebarContent()}
            </aside>

            {/* Drawer sidebar untuk layar kecil */}
            {mobileMenuOpen && (
                <div className="fixed inset-0 z-50 flex lg:hidden">
                    <div
                        className="fixed inset-0 bg-black/40"
                        onClick={() => setMobileMenuOpen(false)}
                        aria-hidden="true"
                    />
                    <aside className="relative z-10 flex h-full w-64 flex-col border-r bg-card shadow-lg">
                        <button
                            type="button"
                            onClick={() => setMobileMenuOpen(false)}
                            className="absolute top-3.5 right-3 rounded-md p-1.5 text-muted-foreground hover:bg-accent"
                            aria-label="Tutup menu"
                        >
                            <X className="h-4 w-4" />
                        </button>
                        {renderSidebarContent()}
                    </aside>
                </div>
            )}

            <div className="flex min-w-0 flex-1 flex-col">
                {/* Bar atas ringkas khusus mobile */}
                <header className="sticky top-0 z-30 flex items-center justify-between border-b bg-card px-4 py-3 lg:hidden">
                    <Link href="/dashboard" className="flex items-center gap-2.5">
                        <img
                            src="/images/logo-putra-harapan.jpg"
                            alt="Logo Yayasan Pendidikan Putra Harapan"
                            className="h-8 w-8 rounded border bg-white object-contain p-0.5"
                        />
                        <span className="text-sm font-semibold tracking-tight text-foreground">
                            HRIS Putra Harapan
                        </span>
                    </Link>

                    <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => setMobileMenuOpen(true)}
                        aria-label="Buka menu navigasi"
                    >
                        <Menu className="h-4 w-4" />
                    </Button>
                </header>

                <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8">
                    {flash.success && (
                        <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            <AlertDescription>{flash.success}</AlertDescription>
                        </Alert>
                    )}

                    {flash.error && (
                        <Alert variant="destructive">
                            <AlertTriangle className="h-4 w-4" />
                            <AlertDescription>{flash.error}</AlertDescription>
                        </Alert>
                    )}

                    {(title || description) && (
                        <div className="space-y-1 border-b pb-4">
                            {title && <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>}
                            {description && <p className="text-sm text-muted-foreground">{description}</p>}
                        </div>
                    )}

                    {children}
                </main>
            </div>
        </div>
    );
}
