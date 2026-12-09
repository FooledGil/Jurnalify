# Frontend Aplikasi Web — Jurnal PKL Smart

Antarmuka web responsif berbasis **React 18, TypeScript (strict), Vite, Tailwind CSS, TanStack Query, React Hook Form, Zod, Axios, dan GSAP** yang dirancang untuk kecepatan input catatan PKL harian murid SMK maupun peninjauan oleh instruktur IDUKA, guru pembimbing, dan administrator.

---

## Skrip NPM (`frontend/package.json`)

| Skrip | Perintah | Fungsi |
| :--- | :--- | :--- |
| `npm run dev` | `vite` | Menjalankan server pengembangan Vite pada `http://localhost:5173` |
| `npm run build` | `tsc -b && vite build` | Memeriksa build TypeScript strict dan memaketkan aset produksi ke `dist/` |
| `npm run preview` | `vite preview` | Mempratinjau hasil build produksi secara lokal |
| `npm test` | `vitest run` | Menjalankan suite pengujian komponen & integrasi React Testing Library (8 skenario uji) |
| `npm run typecheck` | `tsc --noEmit` | Pemeriksaan tipe TypeScript tanpa emisi berkas |
| `npm run lint` | `eslint .` | Pemeriksaan standar kode ESLint + aturan React Hooks |

---

## Prinsip UI/UX & Implementasi Kunci

- **Produktif & Minimalis**: Antarmuka netral (`slate-50`), warna aksen utama indigo/biru (`indigo-600`), status selesai hijau (`emerald`), status draf/tunggu kuning (`amber`), dan galat/perhatian merah (`rose`).
- **Format Waktu & Tanggal Indonesia**: Seluruh tanggal diformat dengan lokal Indonesia (contoh: `Senin, 7 Desember 2026`) dan format jam **24 jam** melalui pembantu tanggal lokal di [`src/lib/dateFormat.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/lib/dateFormat.ts) tanpa pergeseran hari akibat konversi UTC.
- **Navigasi Sederhana & Panduan Interaktif Login Pertama**:
  - Fokus 100% pada alur kerja murid SMK (pendaftaran mandiri melalui `/register`, tanpa akun admin/guru/instruktur).
  - Saat pertama kali login atau mendaftar, [`OnboardingGuide.tsx`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/components/onboarding/OnboardingGuide.tsx) otomatis muncul memandu tombol **Profil PKL**, **Jurnal Harian AI**, **Kehadiran**, **Catatan Form-5**, dan **Download DOCX**, serta dapat dibuka ulang kapan saja lewat tombol **`Panduan`** di header maupun Pengaturan.
  - Desktop: Sidebar dapat diciutkan (`collapsed`); Mobile: Drawer responsif yang menutup otomatis saat tombol `Escape` ditekan atau tautan dipilih.
- **Dashboard & Ekspor DOCX 1-Klik**:
  - Kartu **"3 Langkah Mudah Cetak Jurnal DOCX"** lengkap dengan tombol **`Download DOCX Bulan Ini`** yang langsung merangkum Sampul + Form 1–5 menjadi berkas `.docx` siap cetak.
  - Card *Quick Journal Entry* untuk langsung menulis catatan singkat, memilih template, menyimpan draf, atau menyusun draf formal dengan AI tanpa berpindah halaman.
- **Jurnal Harian dengan *Auto-Save* & Pengungkapan Bertahap**:
  - *Debounced auto-save* (jeda 1,5 detik setelah pengguna berhenti mengetik), indikator `Menyimpan...` / `Tersimpan • HH:mm`, retry otomatis terbatas, tombol `Coba Lagi`, peringatan `beforeunload` saat perubahan belum selesai tersimpan, dan penjagaan teks form saat terjadi gangguan koneksi.
  - Kolom opsional (hasil pekerjaan, lampiran foto, catatan tambahan) disembunyikan secara rapi melalui tombol *progressive disclosure*.
  - Catatan asli murid selalu ditampilkan berdampingan pada panel draf AI bersama pertanyaan klarifikasi opsional dan peringatan pemeriksaan sebelum ditandai `Selesai`.
- **Animasi Selektif (`src/lib/animations.ts`)**: Menggunakan GSAP hanya untuk kemunculan angka statistik satu kali per sesi dan umpan balik simpan ringan, serta menghormati penuh preferensi aksesibilitas `prefers-reduced-motion: reduce`.

---

## Struktur Direktori `frontend/src/`

```text
frontend/src/
├── components/
│   ├── attendance/   # AttendanceCalendar.tsx, AttendanceTable.tsx
│   ├── calendar/     # CalendarView.tsx
│   ├── common/       # LoadingState, ErrorState, EmptyState, ConfirmDialog, Badges, PageContainer
│   ├── dashboard/    # DashboardStats.tsx, QuickJournalEntry.tsx
│   ├── documents/    # DocumentPreview.tsx, ExportDialog.tsx
│   ├── journal/      # JournalEditor.tsx, JournalPreview.tsx
│   ├── layout/       # AppLayout.tsx, Sidebar.tsx, Header.tsx, ProtectedRoute.tsx
│   ├── notes/        # ActivityNoteEditor.tsx
│   ├── profile/      # ProfileForm.tsx
│   ├── projects/     # ProjectCard.tsx
│   └── templates/    # WorkTemplateSelector.tsx
├── contexts/         # AuthContext.tsx (token memori + bootstrap /auth/me), ToastContext.tsx
├── lib/              # apiClient.ts (single-flight refresh), dateFormat.ts, animations.ts
├── pages/            # 12 halaman aplikasi (Login, Register, Dashboard, DailyJournal, Calendar,
│                     # ActivityNotes, Attendance, WorkHistory, Documents, Profile, Settings, Supervision)
├── services/         # 14 klien modul REST API terpisah (auth, profile, calendar, attendance, ...)
├── test/             # setup.ts (Testing Library + polyfill JSDOM)
├── __tests__/        # Pengujian integrasi komponen & alur peran pengguna
├── App.tsx           # Definisi rute React Router v6 + guard peran
└── types/models.ts   # Kontrak TypeScript yang selaras dengan respons backend
```

---

## Komunikasi API & Manajemen Sesi

[`src/lib/apiClient.ts`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/lib/apiClient.ts) menyimpan *access token* hanya di memori (tidak menaruh JWT pada `localStorage` untuk meminimalkan risiko XSS), mengaktifkan `withCredentials: true` untuk cookie `HttpOnly` *refresh token*, dan menjalankan mekanisme *single-flight* refresh ketika beberapa permintaan bersamaan menerima `401 Unauthorized` sehingga sesi diperbarui satu kali secara aman sebelum mengulang permintaan asli.
