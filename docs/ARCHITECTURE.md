# Arsitektur Sistem — Jurnal PKL Smart

Dokumen ini menjelaskan arsitektur tingkat tinggi, skema relasional basis data PostgreSQL (18 model Prisma), aturan evaluasi kalender sadar zona waktu, matriks otorisasi berbasis peran (*RBAC*), serta invarian integritas data yang dijaga di seluruh aplikasi.

---

## Arsitektur Tingkat Tinggi

```mermaid
flowchart LR
  SPA["React 18 SPA (Vite + Tailwind + TanStack Query)"]
  AX["Axios apiClient (Token Memori + Single-Flight Refresh)"]
  API["Express REST API (/api/v1 + Zod + Helmet + Rate Limit)"]
  RBAC["Middleware Autentikasi & RBAC (resolveAuthorizedStudentProfile)"]
  DB["PostgreSQL via Prisma ORM (Eksternal / Embedded PGlite)"]
  AI["AI Orchestrator (Gemini / OpenAI / Deterministic NLP Fallback)"]
  DOCX["OOXML Builder (jszip + xmldom) + LibreOffice Headless PDF"]
  STORE["Penyimpanan Privat Lokal (Attachment HMAC + Dokumen)"]

  SPA --> AX
  AX -->|"Bearer JWT + Cookie HttpOnly"| API
  API --> RBAC
  RBAC --> DB
  API --> AI
  API --> DOCX
  DOCX --> STORE
  RBAC --> STORE
```

### Karakteristik Desain Utama

1. **Pemisahan Kontrak Ketat**: Backend berada di `backend/src/` dan tidak pernah berbagi kode runtime secara langsung dengan `frontend/src/`. Seluruh komunikasi melewati endpoint `/api/v1` yang tervalidasi Zod.
2. **Keamanan Token Sesi**:
   - *Access Token* JWT berumur pendek (`15m`/`30m`) disimpan di memori JS (`apiClient.ts`) sehingga aman dari pencurian `localStorage`.
   - *Refresh Token* berotasi disimpan dalam cookie `HttpOnly` bernama `jurnal_pkl_refresh` dengan `path: /api/v1/auth` serta dicatat pada tabel `RefreshToken` (`familyId`, `tokenHash` SHA-256, `revokedAt`, `replacedByToken`) untuk mendeteksi pemakaian ulang token lama (*token reuse detection*) dan mencabut seluruh keluarga sesi terkait.
3. **Basis Data Dual-Mode**: `backend/src/config/database.ts` mendukung **PostgreSQL eksternal** melalui `DATABASE_URL` (`USE_EMBEDDED_POSTGRES=false`) serta **PostgreSQL persisten lokal** menggunakan `@electric-sql/pglite` + `pglite-prisma-adapter` (`USE_EMBEDDED_POSTGRES=true`), sehingga developer langsung dapat menguji migrasi SQL PostgreSQL nyata tanpa wajib menjalankan daemon Postgres terpisah.

---

## Diagram Entitas-Relasi (ER Diagram Prisma)

Seluruh skema didefinisikan di [`backend/prisma/schema.prisma`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/prisma/schema.prisma) dengan **18 model** dan **12 enum**.

```mermaid
erDiagram
  User ||--o{ RefreshToken : "memiliki sesi"
  User ||--o| StudentProfile : "akun murid"
  User ||--o{ StudentProfile : "instruktur membina"
  User ||--o{ StudentProfile : "guru membimbing"
  User ||--o{ AuditLog : "mencatat aksi"

  StudentProfile ||--o| WorkSchedule : "jadwal kerja"
  StudentProfile ||--o{ Holiday : "libur khusus"
  StudentProfile ||--o{ Attendance : "catatan hadir"
  StudentProfile ||--o{ AttendanceCorrection : "pengajuan koreksi"
  StudentProfile ||--o{ Project : "proyek kerja"
  StudentProfile ||--o{ WorkTemplate : "template kustom"
  StudentProfile ||--o{ DailyJournal : "jurnal harian"
  StudentProfile ||--o{ Activity : "aktivitas harian"
  StudentProfile ||--o{ JournalEntry : "baris Form-4"
  StudentProfile ||--o{ ActivityNote : "lembar Form-5"
  StudentProfile ||--o{ Attachment : "lampiran privat"
  StudentProfile ||--o{ GeneratedDocument : "riwayat ekspor"

  DailyJournal ||--o{ Activity : "terdiri dari"
  DailyJournal ||--o| JournalEntry : "disinkronkan ke"
  DailyJournal ||--o{ JournalRevision : "riwayat revisi"

  Project ||--o{ Activity : "mengelompokkan"
  WorkTemplate ||--o{ Activity : "dijadikan acuan"
  Activity ||--o{ Attachment : "foto bukti"
  ActivityNote ||--o{ Attachment : "foto Form-5"
  ActivityNote ||--o{ ActivityNoteLink : "tautan"
  Activity ||--o{ ActivityNoteLink : "ditautkan ke"
  Attendance ||--o{ AttendanceCorrection : "dikoreksi oleh"
```

---

## Kalender Sadar Zona Waktu (*Timezone-Safe Local Dates*)

Untuk mencegah pergeseran tanggal akibat perbedaan UTC dan WIB/WITA/WIT (misalnya pukul 00:30 WIB terhitung sebagai hari kemarin jika dikonversi ke `toISOString().slice(0, 10)`):

- **Penyimpanan & Parameter API**: Tanggal kegiatan, jurnal, kehadiran, libur, dan periode PKL disimpan sebagai string kalender lokal `YYYY-MM-DD`, **bukan** `TIMESTAMP` UTC yang bergantung pada waktu jam.
- **Penentuan "Hari Ini"**: Backend memanggil `getTodayLocalDate(profile.timezone)` berbasis `Intl.DateTimeFormat('en-CA', { timeZone })` dengan zona waktu default `Asia/Jakarta` di [`backend/src/utils/dateUtils.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/utils/dateUtils.ts). Frontend menggunakan kalender lokal perangkat di [`frontend/src/lib/dateFormat.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/lib/dateFormat.ts).
- **Urutan Presedensi Evaluasi Hari Kerja (`evaluateDateRule` di `calendar.service.ts`)**:
  1. Di luar rentang `pklStartDate` s.d. `pklEndDate` -> **Bukan Hari Kerja** (`Di Luar Periode PKL`).
  2. Terdaftar di tabel `Holiday` (global atau milik murid) dan tidak ditimpa oleh `specialWorkDates` -> **Bukan Hari Kerja** (`Hari Libur (...)`).
  3. Masuk daftar `customOffDates` pada `WorkSchedule` -> **Bukan Hari Kerja** (`Libur Khusus Jadwal PKL`).
  4. Masuk daftar `specialWorkDates` pada `WorkSchedule` -> **Hari Kerja Aktif** (`Jadwal PKL Khusus`).
  5. Angka hari ISO (`1` = Senin s.d. `7` = Minggu) termasuk `activeWorkdays` -> **Hari Kerja Aktif** (`Hari Kerja PKL`), selain itu -> **Bukan Hari Kerja**.

> Murid tetap diizinkan mengisi catatan kegiatan pada hari libur/non-aktif apabila melaksanakan tugas atau lembur, namun UI wajib menampilkan banner status hari libur secara jelas.

---

## Kontrol Akses & Isolasi Akun Murid

Aplikasi menggunakan alur mandiri khusus **peserta PKL (`STUDENT`)** tanpa akun Admin, Guru Pembimbing, atau Instruktur di antarmuka web. Setiap pendaftar baru pada `/auth/register` otomatis dibuatkan akun `STUDENT` beserta `StudentProfile` pribadi.

Isolasi data ditegakkan di tingkat server oleh [`resolveAuthorizedStudentProfile`](file:///home/archgil/Proyek/jurnal-pkl-smart/backend/src/utils/accessControl.ts):
- Akun murid (`STUDENT`) hanya dapat membaca dan mengubah `StudentProfile`, `DailyJournal`, `Activity`, `Attendance`, `Project`, `WorkTemplate`, `ActivityNote`, `Attachment`, dan `GeneratedDocument` miliknya sendiri (upaya menyertakan `?studentId=` milik orang lain langsung ditolak dengan `403 FORBIDDEN`).
- Kolom `Catatan Instruktur` dan ruang tanda tangan/`Paraf` pada dokumen DOCX ekspor sengaja dibiarkan **kosong** agar siap diisi secara langsung oleh pembimbing di tempat PKL saat dicetak.

---

## Invarian Integritas Data

1. **Kehadiran Eksplisit**: Menyimpan atau menyelesaikan jurnal **tidak pernah** otomatis membuat entri `Attendance` berstatus `PRESENT`; namun murid bebas mencatat dan memperbarui status kehadirannya secara langsung untuk mengisi Form-2 & Rekap Form-3 DOCX.
2. **Draf AI Tidak Auto-Complete**: Pemanggilan endpoint AI maupun pemilihan *template* hanya menghasilkan draf berstatus `AI_GENERATED` atau `REVIEW_REQUIRED` — status `COMPLETED` hanya tercapai jika murid secara eksplisit menandai jurnal selesai.
3. **Catatan Asli Murid Terjaga**: Kolom `Activity.rawNote` selalu dipertahankan utuh saat hasil AI (`implementation`, `structuredNote`, `journalNotes`) dibuat atau diperbarui.
4. **Proyek Tidak Menyalin Teks Kemarin**: Memilih proyek aktif hanya menampilkan aktivitas terbaru sebagai kartu konteks baca-saja (*read-only*).
5. **Sinkronisasi Kronologis Form-4 & Riwayat Revisi**: Setiap perubahan status jurnal memanggil `syncStudentJournalEntries` untuk menghitung ulang `JournalEntry.sequenceNumber` berdasarkan urutan tanggal naik (`date ASC`), sekaligus merekam snapshot status ke `JournalRevision` dan mencatat jejak di `AuditLog`.
