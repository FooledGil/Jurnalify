# Jurnal PKL Smart

Aplikasi **Jurnal PKL Smart** adalah platform web produktivitas untuk membantu murid SMK mencatat kegiatan **Praktik Kerja Lapangan (PKL)** setiap hari secara cepat, menyusun draf jurnal otomatis menggunakan AI yang terikat konteks nyata (*zero-hallucination*), mengelola kalender kerja dan kehadiran PKL, mendokumentasikan riwayat proyek/pekerjaan, serta menghasilkan dokumen resmi **DOCX** dan **PDF** (Sampul & Form-1 hingga Form-5) sesuai format buku jurnal PKL sekolah.

> **Penting:** Seluruh data bawaan pada `seed` menggunakan identitas fiktif sintetis. Dokumen template resmi pada `backend/templates/jurnal_pkl_template.docx` telah disanitasi agar bebas dari data pribadi contoh.

---

## Fitur Utama

- **Quick Journal Entry & Editor Jurnal Harian**: Input catatan kerja harian yang ringan dengan *auto-save* berbasis *debounce* (menyimpan draf otomatis dengan indikasi `Menyimpan...` / `Tersimpan • HH:mm`, retry terbatas, dan perlindungan isi form saat koneksi terputus), dukungan multi-aktivitas dalam satu hari, pengungkapan bertahap (*progressive disclosure*), lampiran foto, dan *template* pekerjaan.
- **Penyusunan Draf AI Berbahasa Indonesia Formal**: Mengubah catatan singkat sehari-hari menjadi draf terstruktur (Judul Kegiatan, Unit Kerja, Agenda, Pelaksanaan, Hasil Pekerjaan, Catatan Jurnal) tanpa mengarang fakta/metrik baru, menjaga catatan asli murid tetap utuh, mengajukan pertanyaan klarifikasi bila catatan terlalu singkat, dan tidak pernah otomatis menandai jurnal menjadi `COMPLETED`.
- **Kalender PKL Sadar Zona Waktu (*Timezone-Safe*)**: Mengevaluasi jadwal kerja aktif (`activeWorkdays`), tanggal khusus (`specialWorkDates` / `customOffDates`), hari libur (`Holiday`), rentang periode PKL (`pklStartDate` s.d. `pklEndDate`), status jurnal, dan status kehadiran per tanggal `YYYY-MM-DD` sesuai zona waktu profil (`Asia/Jakarta` default) — tanpa mengasumsikan semua Senin–Jumat adalah hari kerja.
- **Kehadiran & Pengajuan Koreksi**: Pencatatan status `PRESENT`, `SICK`, `PERMITTED`, `ABSENT`, `HOLIDAY`, dan `NON_WORKING_DAY` secara eksplisit (membuat jurnal **tidak pernah** otomatis mencatat kehadiran `PRESENT`), lengkap dengan alur pengajuan koreksi oleh murid dan persetujuan/penolakan oleh instruktur/admin.
- **Riwayat Pekerjaan & Proyek Multi-Hari**: Pengelolaan proyek PKL dan *work template*. Memilih proyek aktif hanya menampilkan ringkasan pekerjaan sebelumnya sebagai referensi baca-saja (*read-only*) tanpa menyalin isi jurnal hari kemarin secara otomatis.
- **Catatan Kegiatan PKL (Form-5) & RBAC Pembimbing**: Menghubungkan beberapa aktivitas harian yang sudah tercatat menjadi lembar Catatan Kegiatan terperinci lengkap dengan foto lampiran dan kolom **Catatan Instruktur** yang terkunci secara ketat untuk `INSTRUCTOR` / `TEACHER` / `ADMIN` yang berwenang.
- **Generator Dokumen Resmi DOCX & PDF (Form 1–5 + Bundel Lengkap)**: Mengisi template OOXML resmi sekolah beserta penomoran kronologis `JournalEntry`, pemecahan tabel multi-halaman (Form-2 & Form-4), penyematan foto pada kotak teks Form-5, kebijakan kolom tanda tangan/paraf kosong (tidak memalsukan tanda tangan), dan konversi ke PDF melalui **LibreOffice headless** (`soffice`).

---

## Tumpukan Teknologi (*Tech Stack*)

| Lapisan | Teknologi |
| :--- | :--- |
| **Frontend** | React 18, TypeScript (strict), Vite 6, Tailwind CSS 3.4, React Router v6, TanStack Query v5, React Hook Form + Zod, GSAP (animasi selektif + `prefers-reduced-motion`), Lucide React, Axios (dengan *single-flight refresh token interceptor*) |
| **Backend** | Node.js 22+, Express.js (`/api/v1`), TypeScript (strict), Prisma ORM (`@prisma/client`), Zod, JWT Access Token + Rotating `HttpOnly` Refresh Token Cookie, `bcryptjs`, Helmet, CORS, Rate Limiting, Multer (validasi magic bytes), OOXML (`jszip` + `@xmldom/xmldom`), LibreOffice headless (`soffice`), `pdf-lib` (emergency fallback) |
| **Basis Data** | PostgreSQL (Mendukung **PostgreSQL Eksternal** maupun **Embedded Persistent PostgreSQL Lokal** berbasis `@electric-sql/pglite` + `pglite-prisma-adapter` untuk pengembangan tanpa instalasi daemon tambahan) |
| **Pengujian** | Vitest + Supertest (Backend, 12 pengujian), Vitest + React Testing Library + jsdom (Frontend, 8 pengujian) |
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
│   │   │                        # ai, projects, activityNotes, attachments, documents, dashboard
│   │   └── utils/               # Access control, audit log, dateUtils YYYY-MM-DD, apiResponse
│   ├── templates/               # Template DOCX resmi tersanitasi (jurnal_pkl_template.docx)
│   ├── tests/                   # Suite pengujian Vitest + Supertest
│   ├── Dockerfile
│   └── README.md
├── frontend/                    # Aplikasi SPA React + Vite + Tailwind CSS
│   ├── src/
│   │   ├── components/          # Komponen modular (attendance, calendar, common, dashboard,
│   │   │                        # documents, journal, layout, notes, profile, projects, templates)
│   │   ├── contexts/            # AuthContext & ToastContext
│   │   ├── lib/                 # apiClient (refresh queue), dateFormat (id-ID 24j), animations
│   │   ├── pages/               # Halaman utama aplikasi (termasuk panel bimbingan)
│   │   ├── services/            # 14 modul layanan Axios terpisah
│   │   └── __tests__/           # Suite pengujian Vitest + React Testing Library
│   ├── Dockerfile
│   ├── nginx.conf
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

Untuk mengisi data awal pada container backend setelah container berjalan:

```bash
docker compose exec backend npx tsx prisma/seed.ts
```

---

## Akun Demonstrasi (*Seed Data Sintetis*)

Setelah menjalankan `npm run db:seed`, akun berikut siap digunakan untuk menguji seluruh alur RBAC. **Semua akun memakai kata sandi `Password123!`**.

| Peran | Email | Username | Hak Akses Utama |
| :--- | :--- | :--- | :--- |
| **Murid PKL 1** | `murid@pklsmart.id` | `nadia.putri` | Kelola profil PKL, jurnal harian, kehadiran, koreksi, proyek, catatan kegiatan, ekspor DOCX/PDF |
| **Murid PKL 2** | `murid2@pklsmart.id` | `bima.sakti` | Murid kedua untuk verifikasi isolasi data antar-murid (`403 FORBIDDEN`) |
| **Instruktur IDUKA** | `instruktur@pklsmart.id` | `instruktur.hendra` | Memantau murid binaan, menyetujui/merevisi jurnal, mengulas koreksi kehadiran, mengisi `Catatan Instruktur` Form-5 |
| **Guru Pembimbing** | `guru@pklsmart.id` | `guru.ratna` | Memantau jurnal, kehadiran, catatan kegiatan, dan ekspor dokumen murid binaan |
| **Administrator** | `admin@pklsmart.id` | `admin.pkl` | Akses penuh lintas profil peserta, penetapan pembimbing, dan hari libur global |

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
```

---

## Dokumentasi Lengkap

- [Dokumentasi Backend](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/README.md)
- [Dokumentasi Frontend](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/README.md)
- [Arsitektur Sistem & Diagram ER Basis Data](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/ARCHITECTURE.md)
- [Referensi Lengkap REST API (`/api/v1`)](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/API_REFERENCE.md)
- [Konfigurasi AI & Aturan Anti-Halusinasi](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/AI_CONFIGURATION.md)
- [Mekanisme Generator Dokumen Resmi DOCX & PDF](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/DOCUMENT_GENERATION.md)
- [Struktur Branch Git & Alur Penggabungan](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/GIT_BRANCHING.md)
