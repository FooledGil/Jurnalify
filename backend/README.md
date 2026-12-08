# Backend REST API — Jurnal PKL Smart

Layanan backend berbasis **Node.js, Express, TypeScript, dan PostgreSQL (Prisma ORM)** yang menyediakan API terautentikasi pada prefix `/api/v1`, mesin kalender PKL sadar zona waktu, orkestrasi penyusunan draf AI non-halusinatif, penyimpanan lampiran privat bertanda tangan HMAC, dan pembuat dokumen resmi sekolah (`.docx` & `.pdf`).

---

## Skrip NPM (`backend/package.json`)

| Skrip | Perintah | Fungsi |
| :--- | :--- | :--- |
| `npm run dev` | `tsx watch src/server.ts` | Menjalankan server API mode pengembangan dengan *hot reload* |
| `npm run build` | `tsc -p tsconfig.build.json` | Mengompilasi kode TypeScript `src/` ke folder `dist/` |
| `npm start` | `node dist/server.js` | Menjalankan hasil build produksi |
| `npm run db:generate` | `prisma generate` | Menghasilkan Prisma Client dari `prisma/schema.prisma` |
| `npm run db:init` | `tsx src/config/initDb.ts` | Menginisialisasi PostgreSQL (atau PGlite `./data/pgdata`) dan menerapkan seluruh migrasi SQL |
| `npm run db:migrate` | `prisma migrate deploy` | Menerapkan migrasi Prisma pada PostgreSQL eksternal |
| `npm run db:migrate:dev` | `prisma migrate dev` | Membuat dan menerapkan migrasi baru selama pengembangan |
| `npm run db:seed` | `tsx prisma/seed.ts` | Mengisi data awal sintetis (template sistem, hari libur, akun demo lintas peran, data PKL Desember 2026) |
| `npm run template:prepare` | `node scripts/prepare-template.cjs` | Memproduksi template OOXML bersih `templates/jurnal_pkl_template.docx` dari berkas sumber tanpa menyertakan PII contoh |
| `npm test` | `vitest run` | Menjalankan seluruh suite pengujian integrasi dan unit backend (12 skenario uji) |
| `npm run typecheck` | `tsc --noEmit` | Memeriksa keamanan tipe TypeScript tanpa mengeluarkan output |
| `npm run lint` | `eslint "src/**/*.ts" "tests/**/*.ts"` | Memeriksa aturan kualitas kode ESLint |

---

## Peta Modul Backend (`src/modules/`)

| Modul | Path Prefix API | Tanggung Jawab Utama |
| :--- | :--- | :--- |
| `auth` | `/api/v1/auth` | Registrasi (`STUDENT`), login email/username, refresh token berotasi via cookie `HttpOnly` (`jurnal_pkl_refresh`) dengan deteksi *token reuse*, logout, dan ubah kata sandi |
| `profile` | `/api/v1/profile`, `/api/v1/students` | Profil Form-1 peserta & IDUKA, pemetaan kelengkapan data dokumen (`document-data`), daftar murid binaan instruktur/guru, penugasan pembimbing (`ADMIN`) |
| `calendar` | `/api/v1/calendar` | Evaluasi hari kerja efektif bulanan & harian (`YYYY-MM-DD`), pengaturan jadwal kerja (`activeWorkdays`, `specialWorkDates`, `customOffDates`), serta manajemen hari libur global & khusus murid |
| `attendance` | `/api/v1/attendance` | Pencatatan kehadiran eksplisit (tidak pernah otomatis dari jurnal), rekap bulanan, dan alur pengajuan/persetujuan koreksi kehadiran |
| `journals` | `/api/v1/journals` | CRUD jurnal harian per tanggal (`unique(studentId, date)`), sinkronisasi aktivitas harian, penomoran kronologis `JournalEntry` Form-4, penyelesaian, persetujuan, dan riwayat `JournalRevision` |
| `activities` | `/api/v1/activities` | Pengelolaan butir aktivitas individual secara terpisah maupun sebagai filter proyek/pencarian |
| `ai` | `/api/v1/ai` | Penyusunan draf jurnal, penyusunan draf Catatan Kegiatan Form-5, penyempurnaan redaksi formal, dan generasi pertanyaan klarifikasi dengan *rate limiter* khusus |
| `projects` | `/api/v1/projects`, `/api/v1/templates` | Proyek PKL multi-hari (beserta ringkasan aktivitas terbaru sebagai referensi baca-saja) serta template kegiatan sistem & buatan murid |
| `activityNotes` | `/api/v1/activity-notes` | Pengelolaan lembar Catatan Kegiatan PKL (Form-5), penautan multi-aktivitas (`ActivityNoteLink`), dan proteksi penulisan `instructorNote` khusus `INSTRUCTOR` / `TEACHER` / `ADMIN` |
| `attachments` | `/api/v1/attachments` | Unggah foto/PDF ke penyimpanan privat (validasi ukuran maks. 5 MB & *magic bytes* JPG/PNG/WEBP/PDF) serta akses berkas bertanda tangan HMAC SHA-256 |
| `documents` | `/api/v1/documents` | Katalog Form 1–5 & bundel lengkap, pratinjau terstruktur + peringatan kesiapan identitas, pembuatan berkas OOXML DOCX + konversi PDF LibreOffice, riwayat, dan unduhan aman |
| `dashboard` | `/api/v1/dashboard`, `/api/v1/reports` | Statistik ringkasan dashboard bulanan, aktivitas terbaru, laporan bulanan PKL, laporan kehadiran, dan kelengkapan jurnal |

---

## Keamanan, Penyimpanan & Konversi PDF

1. **Kontrol Akses Terpusat (`src/utils/accessControl.ts`)**: Fungsi `resolveAuthorizedStudentProfile` memverifikasi bahwa `STUDENT` hanya dapat mengakses profilnya sendiri, `INSTRUCTOR` hanya murid dengan `instructorUserId === user.id`, `TEACHER` hanya murid dengan `teacherUserId === user.id`, sedangkan `ADMIN` memiliki cakupan penuh.
2. **Validasi Skema & Amplop Respons (`src/middlewares/validate.middleware.ts`, `src/utils/apiResponse.ts`)**: Seluruh body, query, dan params divalidasi memakai Zod; kesalahan dikembalikan dalam format konsisten `{ success: false, error: { code, message, details } }`.
3. **Jejak Audit (`src/utils/audit.ts`)**: Aksi kritis (registrasi, perubahan kata sandi, persetujuan/revisi jurnal, perubahan jadwal/libur, koreksi kehadiran, generasi dokumen) dicatat pada tabel `AuditLog`.
4. **Penyimpanan Privat & Konversi PDF**: Berkas unggahan dan hasil ekspor disimpan pada direktori privat `STORAGE_ROOT_DIR` (`./storage`) — tidak diekspos sebagai folder statis publik. Pengunduhan foto memakai token HMAC berbatas waktu pada `GET /api/v1/attachments/:id/file?sig=...`, sedangkan konversi PDF memanggil `LIBREOFFICE_BIN` (`soffice --headless`) dengan profil sementara terisolasi di `/tmp/pkl-pdf-*` dan pembersihan otomatis.
