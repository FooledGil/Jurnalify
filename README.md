# Jurnalify (Jurnal PKL Smart)

Aplikasi **Jurnalify (Jurnal PKL Smart)** adalah platform web & mobile Flutter bergaya **Matte Obsidian Bento** khusus untuk membantu murid SMK mencatat kegiatan **Praktik Kerja Lapangan (PKL)** setiap hari secara cepat, mengelola kalender kerja dan kehadiran PKL, mendokumentasikan riwayat proyek/pekerjaan, serta menghasilkan dokumen resmi **DOCX** dan **PDF** (Sampul & Form-1 hingga Form-5) sesuai format buku jurnal PKL sekolah.

> **Penting:** Seluruh data bawaan pada `seed` menggunakan identitas fiktif sintetis. Dokumen template resmi pada `backend/templates/jurnal_pkl_template.docx` telah disanitasi agar bebas dari data pribadi contoh.

---

## Fitur Utama

- **Wizard Pendaftaran 4 Langkah + Hari Pertama PKL Fleksibel**: Saat mendaftar (`/register`), murid langsung melengkapi seluruh identitas Form-1 (`StudentProfile`, sekolah, orang tua, IDUKA, pembimbing), menentukan **hari pertama mulai hadir PKL (`pklStartDate`)** (tidak harus tanggal 1 awal bulan), serta memilih **hari kerja spesifik tempat PKL (`activeWorkdays`)**.
- **Quick Journal Entry & Antarmuka Matte Obsidian Bento**: Desain dashboard gelap matte bertingkat (`#0C0D0F` / `#151619` / `#101114`) dengan garis tepi tipis 1px, grafik batang ritme kegiatan harian bertekstur diagonal *hatch*, kalender mini interaktif, donut distribusi status, meter skor profil vertikal, dan panduan spotlight gelap 6 langkah dengan penjelasan terperinci (`OnboardingGuide`).
- **Editor Jurnal Harian & Auto-Save**: Input terstruktur langsung ke kolom Form-4 (`Judul Kegiatan`, `Unit Kerja`, `Catatan Kegiatan`) tanpa perantara AI, dengan *auto-save* berbasis *debounce* (indikasi `Menyimpan...` / `Tersimpan • HH:mm`, retry terbatas, dan perlindungan isi form saat koneksi terputus), dukungan multi-aktivitas dalam satu hari, dan lampiran foto.
- **Kalender PKL Sadar Zona Waktu (*Timezone-Safe*)**: Mengevaluasi jadwal kerja aktif (`activeWorkdays`), batas tanggal mulai `pklStartDate`, tanggal khusus (`specialWorkDates` / `customOffDates`), hari libur (`Holiday`), status jurnal, dan status kehadiran per tanggal `YYYY-MM-DD` sesuai zona waktu profil (`Asia/Jakarta` default).
- **Absensi Langsung 1-Klik**: Pencatatan status `PRESENT`, `SICK`, `PERMITTED`, `ABSENT`, `HOLIDAY`, dan `NON_WORKING_DAY` secara eksplisit langsung oleh murid (dapat diubah kapan saja pada tanggal hari kerja tanpa antrean birokrasi), dan mengisi jurnal **tidak pernah** otomatis mencatat kehadiran `PRESENT`.
- **Riwayat Pekerjaan & Proyek Multi-Hari**: Pengelolaan proyek PKL dan *work template*. Memilih proyek aktif hanya menampilkan ringkasan pekerjaan sebelumnya sebagai referensi baca-saja (*read-only*).
- **Catatan Kegiatan PKL (Form-5) & Foto di Section C**: Menghubungkan beberapa aktivitas harian yang sudah tercatat menjadi lembar Catatan Kegiatan terperinci, menyematkan foto lampiran **khusus ke dalam kotak `C. Pelaksanaan Kegiatan`**, mendukung sintesis otomatis pada bundel lengkap bila foto hanya ada di jurnal harian, dan menjaga kolom **Catatan Instruktur** tetap kosong siap paraf.
- **Ekspor 1-Klik DOCX & PDF Resmi (Form 1–5 + Bundel Lengkap)**: Engine OOXML modular ([`docx/`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/modules/documents/docx/docxBuilder.ts)) dengan penomoran kronologis `JournalEntry`, pemecahan tabel multi-halaman (Form-2 & Form-4), tata letak bebas luber/salah eja, tombol **Download DOCX Bulan Ini** langsung dari Dashboard, unduhan otomatis setelah dokumen selesai dibuat, serta konversi PDF melalui **LibreOffice headless** (`soffice`).

---

## Tumpukan Teknologi (*Tech Stack*)

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend (Web)** | React 18, TypeScript (strict), Vite 6, Tailwind CSS 3.4, React Router v6, TanStack Query v5, React Hook Form + Zod, GSAP (animasi selektif + `prefers-reduced-motion`), Lucide React, Axios (dengan *single-flight refresh token interceptor*) |
| **Mobile (Flutter)** | Flutter (`3.x` / Dart `3.5+`), Flutter Riverpod, GoRouter, Dio (*single-flight refresh token* + pembaca cookie `jurnal_pkl_refresh`), SharedPreferences, Image Picker, Path Provider, OpenFilex, Antarmuka Matte Obsidian Bento |
| **Backend** | Node.js 22+, Express.js (`/api/v1`), TypeScript (strict), Prisma ORM (`@prisma/client`), Zod, JWT Access Token + Rotating `HttpOnly` Refresh Token Cookie, `bcryptjs`, Helmet, CORS, Rate Limiting, Multer (validasi magic bytes), OOXML (`jszip` + `@xmldom/xmldom`), LibreOffice headless (`soffice`), `pdf-lib` (emergency fallback) |
| **Basis Data** | PostgreSQL (Mendukung **PostgreSQL Eksternal** maupun **Embedded Persistent PostgreSQL Lokal** berbasis `@electric-sql/pglite` + `pglite-prisma-adapter` untuk pengembangan tanpa instalasi daemon tambahan) |
| **Pengujian** | Vitest + Supertest (Backend, 14 pengujian), Vitest + React Testing Library + jsdom (Frontend, 9 pengujian) |
| **Kontainer** | Docker, Docker Compose (PostgreSQL 16 Alpine + Backend + Nginx Frontend) |

---

## Struktur Folder Monorepo

```text
jurnal-pkl-smart/
├── backend/                     # Layanan REST API Express + Prisma + AI + OOXML/PDF Engine
│   ├── prisma/
│   │   ├── migrations/          # Migrasi DDL PostgreSQL
│   │   ├── schema.prisma        # 18 model & 12 enum relasional PKL
│   │   └── seed.ts              # Data demonstrasi sintetis (bebas PII contoh)
│   ├── scripts/
│   │   └── prepare-template.cjs # Generator sanitasi JURNAL_PKL.docx -> templates/
│   ├── src/
│   │   ├── config/              # Validasi env, dual-mode PostgreSQL/PGlite, inisialisasi DB
│   │   ├── middlewares/         # Autentikasi JWT, RBAC, validasi Zod, error handler
│   │   ├── modules/             # auth, profile, calendar, attendance, journals, activities,
│   │   │                        # ai, projects, activityNotes, attachments,
│   │   │                        # documents/docx/ (sections Form 1-5 & textboxHelpers), dashboard
│   │   └── utils/               # Access control, audit log, dateUtils YYYY-MM-DD, apiResponse
│   ├── templates/               # Template DOCX resmi tersanitasi (jurnal_pkl_template.docx)
│   ├── tests/                   # Suite pengujian Vitest + Supertest (14 pengujian)
│   ├── Dockerfile
│   └── README.md
├── frontend/                    # Aplikasi SPA React + Vite + Tailwind CSS + GSAP
│   ├── src/
│   │   ├── components/          # Komponen modular (attendance, calendar, common, dashboard,
│   │   │                        # documents, journal, layout, notes, onboarding, profile, projects, templates)
│   │   ├── contexts/            # AuthContext & ToastContext
│   │   ├── lib/                 # apiClient (refresh queue), dateFormat (id-ID 24j), animations
│   │   ├── pages/               # Halaman utama aplikasi (Login, Register 4-step, Dashboard, dll.)
│   │   ├── services/            # 14 modul layanan Axios terpisah
│   │   └── __tests__/           # Suite pengujian Vitest + React Testing Library (8 pengujian)
│   ├── Dockerfile
│   ├── nginx.conf
│   └── README.md
├── mobile/                      # Aplikasi Flutter Android & Web (Matte Obsidian Bento UI)
│   ├── lib/                     # app_router, core/ (theme, network, utils), models, providers,
│   │                            # services/ (REST API /api/v1), widgets/, & 9 layar features/
│   ├── test/                    # Suite pengujian unit & widget Flutter (11 pengujian)
│   ├── android/                 # Konfigurasi runner Android (id.pklsmart.jurnal_pkl_smart)
│   ├── web/                     # Konfigurasi runner Flutter Web
│   └── README.md
├── docs/                        # Dokumentasi arsitektur, API, AI, generator DOCX/PDF, & Git branch
├── docker-compose.yml           # Orkestrasi PostgreSQL + Backend + Frontend
├── JURNAL_PKL.docx              # Dokumen acuan format sekolah (dipakai hanya untuk prepare-template)
└── README.md
```

---

## Prasyarat Sistem

- **Node.js** `>= 20.x` (diuji pada Node `22.x` & `26.x`) dan **npm** `>= 10.x`
- **LibreOffice** (`soffice` di `PATH` atau melalui variabel `LIBREOFFICE_BIN`) agar konversi DOCX ke PDF di lingkungan lokal mempertahankan tata letak tabel, huruf, batas margin, dan gambar persis seperti dokumen Word.
- *(Opsional)* **PostgreSQL 16+** jika ingin menjalankan mode basis data eksternal non-embedded (`USE_EMBEDDED_POSTGRES=false`), atau **Docker / Docker Compose**.

---

## Panduan Instalasi & Menjalankan Secara Lokal

### 1. Konfigurasi Variabel Lingkungan (`.env`)

Salin berkas `.env.example` di masing-masing folder jika belum tersedia:

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Variabel utama pada `backend/.env`:

| Variabel | Default Contoh | Keterangan |
| :--- | :--- | :--- |
| `PORT` | `3000` | Port server Express API |
| `CORS_ORIGIN` | `http://localhost:5173` | Origin frontend yang diizinkan (pisahkan koma untuk banyak origin) |
| `USE_EMBEDDED_POSTGRES` | `true` | `true` memakai PostgreSQL lokal persisten via PGlite (`./data/pgdata`) tanpa instalasi Postgres terpisah; ubah ke `false` untuk `DATABASE_URL` eksternal |
| `DATABASE_URL` | `postgresql://postgres:postgres@localhost:5432/jurnal_pkl_smart?schema=public` | String koneksi PostgreSQL saat `USE_EMBEDDED_POSTGRES=false` atau saat menjalankan `prisma migrate deploy` |
| `JWT_ACCESS_SECRET` | *(min. 16 karakter)* | Rahasia penandatangan Access Token JWT |
| `JWT_REFRESH_SECRET` | *(min. 16 karakter)* | Rahasia sesi Refresh Token |
| `FILE_SIGNING_SECRET` | *(min. 16 karakter)* | Kunci HMAC untuk URL berbatas waktu lampiran privat |
| `DOCX_TEMPLATE_PATH` | `./templates/jurnal_pkl_template.docx` | Lokasi template resmi tersanitasi |
| `LIBREOFFICE_BIN` | `soffice` | Perintah binary LibreOffice headless |
| `AI_PROVIDER` | `auto` | Pilihan: `auto`, `gemini`, `openai`, atau `rule-based` |
| `GEMINI_API_KEY` | `""` | *(Opsional)* API key Google Gemini |
| `OPENAI_API_KEY` | `""` | *(Opsional)* API key OpenAI / endpoint kompatibel |

Variabel utama pada `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

### 2. Instalasi Dependensi & Penyiapan Basis Data

#### Mode A — Pengembangan Lokal Persisten Tanpa Setup PostgreSQL Eksternal (`USE_EMBEDDED_POSTGRES=true`)

```bash
# Backend
cd backend
npm install
npm run db:generate
npm run db:init
npm run db:seed

# Frontend
cd ../frontend
npm install
```

#### Mode B — PostgreSQL Eksternal (`USE_EMBEDDED_POSTGRES=false`)

Pastikan server PostgreSQL aktif dan `DATABASE_URL` pada `backend/.env` valid, lalu jalankan:

```bash
cd backend
npm install
npm run db:generate
npm run db:migrate
npm run db:seed
```

### 3. Menjalankan Aplikasi dalam Mode Pengembangan

Buka dua terminal terpisah:

```bash
# Terminal 1 — Backend (http://localhost:3000)
cd backend
npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

Pemeriksaan kesehatan API tersedia pada `GET http://localhost:3000/api/v1/health`.

---

## Menjalankan dengan Docker Compose

Untuk menjalankan seluruh stack (`postgres` 16, `backend` + LibreOffice Writer, dan `frontend` Nginx) dalam satu perintah:

```bash
docker compose up --build -d
```

Akses layanan melalui:
- **Frontend SPA + Reverse Proxy API**: `http://localhost:8080`
- **Backend REST API Langsung**: `http://localhost:3000/api/v1/health`

Untuk mengisi data contoh awal pada container backend setelah container berjalan:

```bash
docker compose exec -T backend ./node_modules/.bin/tsx prisma/seed.ts
```

---

## Pendaftaran Akun Murid & Data Contoh (*Seed Sintetis*)

Aplikasi ditujukan langsung untuk **murid SMK** melalui alur pendaftaran mandiri:

1. Buka aplikasi (`http://localhost:8080` atau `http://localhost:5173`), lalu klik **`Buat Akun Murid Baru (Daftar)`** pada halaman masuk.
2. Setelah masuk pertama kali, sistem otomatis membuka **Panduan Interaktif Penggunaan** berisi pengenalan tombol-tombol utama (`Profil PKL`, `Jurnal Harian`, `Kehadiran`, `Catatan Form-5`, dan `Download DOCX`).

Jika menjalankan `npm run db:seed`, tersedia juga satu akun contoh murid sintetis untuk uji cepat:

| Peran | Email | Username | Kata Sandi | Hak Akses |
| :--- | :--- | :--- | :--- | :--- |
| **Murid PKL (Contoh)** | `murid@pklsmart.id` | `nadia.putri` | `Password123!` | Mengelola profil Form-1, jurnal harian, kehadiran langsung, proyek, catatan Form-5, dan ekspor DOCX/PDF pribadi |

> Tidak ada akun Administrator, Guru Pembimbing, atau Instruktur — seluruh data terisolasi ketat per akun murid.

---

## Pengujian, Pemeriksaan Tipe, Linting & Build Produksi

```bash
# Backend: Typecheck, Vitest + Supertest, Lint, dan Build dist/
cd backend
npm run typecheck
npm test
npm run lint
npm run build

# Frontend: Vitest + React Testing Library, Typecheck, Build Vite, dan Lint
cd ../frontend
npm test
npm run typecheck
npm run build
npm run lint

# Mobile (Flutter): Analisis Statis, Unit/Widget Tests, Build APK & Build Web
cd ../mobile
flutter pub get
flutter analyze --no-fatal-infos
flutter test
flutter build apk --debug
flutter build apk --release --android-skip-build-dependency-validation
flutter build web --release
```

---

## Integrasi GitHub & Build APK Otomatis (`FooledGil/Jurnalify`)

Repositori GitHub resmi: **https://github.com/FooledGil/Jurnalify**

Alur GitHub Actions sudah disiapkan di direktori `.github/workflows/`:

- **[`build-apk.yml`](.github/workflows/build-apk.yml)**: Membangun **Release APK Android** (`Jurnalify-<versi>.apk` + `SHA256SUMS.txt`) secara otomatis dan mengunggahnya sebagai artifact **`Jurnalify-Android-APK`** setiap ada push ke `main` atau pemicuan manual (`workflow_dispatch`, termasuk opsi `api_base_url`). Saat push tag versi `v*` (mis. `v1.4.1`), workflow otomatis menerbitkan **GitHub Release** beserta file `.apk` siap unduh.
- **[`ci.yml`](.github/workflows/ci.yml)**: Menjalankan `typecheck`, `lint`, `test`, dan `build` untuk `backend/`, `frontend/`, serta `flutter analyze --no-fatal-infos` dan `flutter test` untuk `mobile/` pada setiap push/PR ke `main` dan `develop`.

---

## Dokumentasi Lengkap

- [Dokumentasi Aplikasi Flutter (`mobile/`)](mobile/README.md)
- [Dokumentasi Backend](backend/README.md)
- [Dokumentasi Frontend](frontend/README.md)
- [Arsitektur Sistem & Diagram ER Basis Data](docs/ARCHITECTURE.md)
- [Referensi Lengkap REST API (`/api/v1`)](docs/API_REFERENCE.md)
- [Konfigurasi AI & Aturan Anti-Halusinasi](docs/AI_CONFIGURATION.md)
- [Mekanisme Generator Dokumen Resmi DOCX & PDF](docs/DOCUMENT_GENERATION.md)
- [Struktur Branch Git & Alur Penggabungan](docs/GIT_BRANCHING.md)
