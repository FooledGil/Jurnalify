# Strategi & Peta Branch Git — Jurnal PKL Smart

Repositori **Jurnal PKL Smart** disusun mengikuti alur percabangan modular agar setiap lapisan sistem (inti basis data, modul fitur backend, suite pengujian backend, modul antarmuka frontend, suite pengujian frontend, dan dokumentasi/deployment) memiliki riwayat komit yang bersih, teraudit, dan terintegrasi melalui *merge commit* (`--no-ff`) ke `develop` lalu dirilis ke `main`.

> **Catatan:** Seluruh branch fitur, pengujian, dan dokumentasi sengaja **dipertahankan** di repositori Git agar struktur modular proyek dapat ditelusuri kapan saja.

---

## Diagram Alur Percabangan (*Git Branch Graph*)

```mermaid
flowchart TD
  M0["main (Init Monorepo & Referensi)"] --> D1["develop (Integrasi Utama)"]

  subgraph BE["Backend Modules & Verifikasi"]
    B1["feat/backend-core-db"]
    B2["feat/backend-auth-profile"]
    B3["feat/backend-calendar-attendance"]
    B4["feat/backend-journals-ai"]
    B5["feat/backend-projects-notes-attachments"]
    B6["feat/backend-documents-dashboard"]
    BT["test/backend-suite (14 Uji)"]
  end

  subgraph FE["Frontend Modules & Verifikasi"]
    F1["feat/frontend-core-auth"]
    F2["feat/frontend-dashboard-journal"]
    F3["feat/frontend-calendar-attendance-projects"]
    F4["feat/frontend-notes-documents-profile"]
    FT["test/frontend-suite (8 Uji)"]
  end

  D1 --> B1 --> B2 --> B3 --> B4 --> B5 --> B6 --> BT
  BT -->|"merge --no-ff ke develop"| MB["backend (Milestone Backend)"]
  MB --> F1 --> F2 --> F3 --> F4 --> FT
  FT -->|"merge --no-ff ke develop"| MF["frontend (Milestone Frontend)"]
  MF --> DOC["docs/architecture-api-setup (Docker & Docs)"]
  DOC -->|"merge --no-ff ke develop"| FIX["fix/docker-build-and-deps (Dockerignore & Multer/ESLint)"]
  FIX -->|"merge --no-ff ke develop"| UX["feat/student-ux-and-onboarding (Student-Only, Guide & 1-Click DOCX)"]
  UX -->|"merge --no-ff ke develop"| DOCXFIX["fix/docx-form5-section-c-and-refactor (Form-5 Sec C & Modular DOCX)"]
  DOCXFIX -->|"merge --no-ff ke develop"| REG["feat/full-profile-register-and-start-date (Wizard Profil & Hari Pertama PKL)"]
  REG -->|"merge --no-ff ke develop"| GSAP["feat/gsap-minimalist-ui-and-nonblocking-guide (GSAP Minimalist & Top Guide)"]
  GSAP -->|"merge --no-ff ke develop"| DOC2["docs/v1.2-docx-register-gsap (Pembaruan Dokumentasi v1.2)"]
  DOC2 -->|"merge --no-ff ke develop"| RM["feat/remove-ai-and-spotlight-guide (Hapus Fitur AI & Guide Spotlight Gelap)"]
  RM -->|"merge --no-ff ke develop"| OBS["feat/obsidian-bento-redesign (Matte Obsidian Bento Dashboard & Visual Charts)"]
  OBS -->|"merge --no-ff ke develop"| FLT["feat/flutter-obsidian-app (Aplikasi Flutter 1:1 Matte Obsidian Bento UI)"]
  FLT -->|"merge --no-ff ke develop"| CI["chore/github-actions-apk-release (GitHub Remote, CI/CD & Release APK)"]
  CI -->|"merge --no-ff ke develop"| LAN["feat/default-lan-backend-and-health-check (Default URL LAN Android & Tes Koneksi)"]
  LAN -->|"merge --no-ff ke develop"| DOCX2["fix/docx-blank-pages-and-instructor-notes (Hapus Halaman Kosong & Kosongkan Kolom Catatan* Pembimbing)"]
  DOCX2 -->|"merge --no-ff ke develop"| REL["main (Rilis v1.4.3)"]
```

---

## Daftar Lengkap Branch

### Branch Utama & Rilis

| Branch | Peran |
| :--- | :--- |
| `main` | Branch rilis produksi stabil v1.0.0 (gabungan akhir dari `develop`) |
| `develop` | Branch integrasi utama tempat seluruh fitur, pengujian, dan dokumentasi digabungkan |
| `backend` | Penanda (*milestone branch*) kondisi lengkap backend beserta seluruh tes terverifikasi |
| `frontend` | Penanda (*milestone branch*) kondisi lengkap frontend beserta seluruh tes terverifikasi |

### Branch Fitur & Pengujian Backend

| Branch | Cakupan Implementasi |
| :--- | :--- |
| `feat/backend-core-db` | Skema PostgreSQL Prisma (`schema.prisma`), migrasi DDL `20261208000000_init`, adapter dual-mode `PostgreSQL`/`PGlite`, utilitas tanggal lokal, RBAC `accessControl`, audit log, skrip sanitasi template `prepare-template.cjs` -> `templates/jurnal_pkl_template.docx`, dan middleware inti |
| `feat/backend-auth-profile` | Autentikasi JWT + *rotating refresh token cookie* (`jurnal_pkl_refresh`), deteksi token reuse, profil Form-1 murid & IDUKA, daftar murid binaan & penetapan pembimbing |
| `feat/backend-calendar-attendance` | Mesin kalender PKL sadar zona waktu (`evaluateDateRule`), hari libur nasional/sekolah/perusahaan/khusus, pencatatan kehadiran eksplisit, rekap bulanan, dan pengajuan/persetujuan koreksi |
| `feat/backend-journals-ai` | Jurnal harian unik per tanggal, aktivitas harian & CRUD aktivitas terpisah, sinkronisasi nomor urut kronologis `JournalEntry`, riwayat revisi `JournalRevision`, dan layanan AI abstrak + fallback bahasa formal |
| `feat/backend-projects-notes-attachments` | Proyek PKL multi-hari dengan referensi konteks baca-saja, template kegiatan sistem & murid, Catatan Kegiatan Form-5 + tautan multi-aktivitas + RBAC `instructorNote`, serta unggahan berkas privat bertanda tangan HMAC |
| `feat/backend-documents-dashboard` | Builder OOXML `docxBuilder.ts` (Sampul, Form 1–5, Bundel Lengkap), penyematan foto Form-5, konverter PDF headless LibreOffice (`pdfConverter.ts`), API dashboard & laporan bulanan, bootstrap `app.ts`/`server.ts`, dan `seed.ts` |
| `test/backend-suite` | Pengujian unit (`calendar-date.test.ts`) dan pengujian integrasi Supertest API + DOCX/PDF (`backend-api.test.ts`) — total 12 pengujian |

### Branch Fitur & Pengujian Frontend

| Branch | Cakupan Implementasi |
| :--- | :--- |
| `feat/frontend-core-auth` | Setup Vite + TypeScript + Tailwind + ESLint, `models.ts`, `apiClient.ts` (*single-flight refresh*), `dateFormat.ts`, `animations.ts` (GSAP), 14 modul layanan REST, `AuthContext`, `ToastContext`, layout shell (`Sidebar` & `Header`), dan halaman `Login` / `Register` |
| `feat/frontend-dashboard-journal` | Halaman `Dashboard` + statistik + `QuickJournalEntry`, template selector, dan `DailyJournalPage` + `JournalEditor` (*debounced auto-save*, multi-aktivitas, *progressive disclosure*, pratinjau/klarifikasi AI, foto) |
| `feat/frontend-calendar-attendance-projects` | `CalendarPage` + `CalendarView` (indikator warna + label aksesibel), `AttendancePage` (`AttendanceCalendar` + `AttendanceTable` + koreksi RBAC), serta `WorkHistoryPage` (`ProjectCard` + manajemen template kustom) |
| `feat/frontend-notes-documents-profile` | `ActivityNotesPage` (Form-5 + tautan aktivitas + pembatasan `instructorNote` sesuai peran), `DocumentsPage` (`DocumentPreview` + `ExportDialog` DOCX/PDF), `ProfilePage`, `SettingsPage` (jadwal PKL & libur + ganti kata sandi), dan `SupervisionPage` |
| `test/frontend-suite` | Suite pengujian React Testing Library + Vitest (`auth-and-navigation.test.tsx`, `calendar-attendance-documents.test.tsx`, `journal-and-ai.test.tsx`) + perbaikan guard hidrasi `JournalEditor.tsx` — total 8 pengujian |

### Branch Dokumentasi, Deployment & Perbaikan

| Branch | Cakupan Implementasi |
| :--- | :--- |
| `docs/architecture-api-setup` | Konfigurasi container (`backend/Dockerfile`, `frontend/Dockerfile`, `frontend/nginx.conf`, `docker-compose.yml`), `README.md` root/backend/frontend, serta seluruh panduan teknis di `docs/*.md` |
| `fix/docker-build-and-deps` | Penambahan `.dockerignore` backend/frontend, mode non-interaktif `DEBIAN_FRONTEND=noninteractive` untuk `apt-get`, serta pembaruan `multer` v2.5 & `eslint` v10 |
| `feat/student-ux-and-onboarding` | Penyederhanaan fokus khusus murid PKL (hapus panel/akun admin, guru, & instruktur), pendaftaran mandiri `/register`, panduan interaktif login pertama (`OnboardingGuide`), absensi langsung, dan tombol unduh 1-klik DOCX |
| `fix/docx-form5-section-c-and-refactor` | Modularisasi engine OOXML ke `backend/src/modules/documents/docx/`, perbaikan penyematan foto khusus kotak **C. Pelaksanaan Kegiatan**, sintesis otomatis `COMPLETE_BUNDLE`, perbaikan perataan/typo/overlap Form 1–5, serta kebersihan `storage/` |
| `feat/full-profile-register-and-start-date` | Perluasan `POST /auth/register` dan wizard 4 langkah `/register` untuk pengisian lengkap Form-1 sejak pendaftaran + penentuan tanggal hari pertama PKL kustom (`pklStartDate`) & hari kerja tempat PKL (`activeWorkdays`) |
| `feat/gsap-minimalist-ui-and-nonblocking-guide` | Redesain antarmuka minimalis berinspirasikan GSAP (permukaan netral bersih, transisi staggered, counter KPI, spotlight glide) serta panduan onboarding **non-blocking top-center text** |
| `docs/v1.2-docx-register-gsap` | Pembaruan dokumentasi arsitektur OOXML modular, kontrak `/auth/register` lengkap, dan peta branch rilis `v1.2.0` |
| `feat/remove-ai-and-spotlight-guide` | Menghapus seluruh fitur *Generate dengan AI* pada antarmuka pencatatan harian/Form-5 (`ai.service.ts` dihapus) serta meningkatkan `OnboardingGuide` dengan spotlight penggelap layar penuh kecuali section target dan penjelasan lebih detail |
| `feat/obsidian-bento-redesign` | Redesain menyeluruh menjadi **Matte Obsidian Bento UI** (`#0C0D0F` / `#151619` / `#101114`, pola *diagonal hatch*, pill aktif putih, Cobalt Sky `#6EA1FF`, Emerald Mint `#38D399`), lengkap dengan grafik batang aktivitas nyata, kalender mini interaktif, SVG donut status, dan meter skor kelengkapan Form-1 (`DashboardCharts.tsx`) |
| `feat/flutter-obsidian-app` | Porting aplikasi **Flutter** (`mobile/`) yang setara 1:1 dengan web `v1.3.0`: desain **Matte Obsidian Bento UI**, 4 langkah pendaftaran profil penuh Form-1 + `pklStartDate` & `activeWorkdays`, panduan spotlight gelap 6 langkah (`OnboardingGuideOverlay`), 9 rute lengkap tanpa fitur AI, integrasi penuh `/api/v1` (dengan ekstraksi refresh token cookie `jurnal_pkl_refresh`), unggah foto & unduhan langsung DOCX/PDF, serta 11 pengujian unit/widget Flutter |
| `chore/github-actions-apk-release` | Integrasi remote GitHub `FooledGil/Jurnalify`, penambahan workflow CI monorepo (`.github/workflows/ci.yml`), workflow build & rilis APK Android otomatis (`.github/workflows/build-apk.yml`), kenaikan versi aplikasi Android ke `1.4.1+2`, dan pembaruan dokumentasi |
| `feat/default-lan-backend-and-health-check` | Penetapan default backend Android ke `http://192.168.17.86:3000/api/v1`, normalisasi otomatis skema & akhiran `/api/v1`, tombol `Tes Koneksi` (`/health`) + `Reset Default` di Login & Pengaturan, kenaikan versi ke `1.4.2+3`, serta dinamisasi versi artifact workflow `build-apk.yml` |
| `fix/docx-blank-pages-and-instructor-notes` | Pengosongan kolom pembimbing/instruktur di DOCX (Form-4 `Catatan*`, Form-3 `Catatan Pembimbing Dunia Kerja`, Form-5 `Catatan Instruktur`), pemindahan uraian kegiatan murid ke Form-4 `Unit Kerja/Pekerjaan`, perbaikan unwrap `<w:sdt>` pada blok tanda tangan `<w:sectPr>`, serta eliminasi halaman kosong (Cover/Form-1, Form-4, & Form-5 multi-lembar) |
