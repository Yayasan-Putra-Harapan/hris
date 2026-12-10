<?php

return [
    /*
    |--------------------------------------------------------------------------
    | Driver Pembaca Master Data (MDM)
    |--------------------------------------------------------------------------
    |
    | Nilai yang didukung: "mock", "api"
    | Default "mock" agar pengembangan dan pengujian lokal tetap berjalan
    | tanpa ketergantungan jaringan, dan dapat dialihkan ke "api" melalui .env.
    |
    */
    'driver' => env('MDM_DRIVER', 'mock'),

    /*
    |--------------------------------------------------------------------------
    | Konfigurasi REST API Master Data Management (MDM)
    |--------------------------------------------------------------------------
    |
    | Mengacu pada dokumentasi OpenAPI 3.1.0:
    | REST API Docs — Yayasan Pendidikan Putra Harapan
    | Base URL resmi: https://mdm.putraharapan.my.id/api
    | Autentikasi: Laravel Sanctum Bearer Token
    |
    */
    'base_url' => rtrim((string) env('MDM_BASE_URL', 'https://mdm.putraharapan.my.id/api'), '/'),
    'token' => (string) env('MDM_API_TOKEN', ''),
    'timeout' => (int) env('MDM_TIMEOUT', 10),
    'retry_times' => (int) env('MDM_RETRY_TIMES', 2),
    'retry_sleep_ms' => (int) env('MDM_RETRY_SLEEP_MS', 200),
];
