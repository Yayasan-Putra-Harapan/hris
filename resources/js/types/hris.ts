export interface AuthUser {
    id: number;
    name: string;
    email: string;
    peran: 'kepala_sekolah' | 'ketua_sdm' | 'pimpinan_yayasan' | 'admin' | null;
    peran_label: string | null;
    jenjang_id: number | null;
    jenjang_kode: string | null;
    jenjang_nama: string | null;
    can_archive: boolean;
    has_all_jenjang_access: boolean;
    can_run_saw: boolean;
    can_approve_saw?: boolean;
    can_manage_users: boolean;
}

export interface SharedPageProps {
    app: {
        name: string;
        cycle: string;
    };
    mdm: {
        driver: string;
    };
    auth: {
        user: AuthUser | null;
    };
    flash: {
        success: string | null;
        error: string | null;
    };
    [key: string]: unknown;
}

export interface JenjangOption {
    id: number;
    kode: string;
    nama: string;
}
