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
- **Navigasi Adaptif & Sadar Peran**:
  - Desktop: Sidebar dapat diciutkan (`collapsed`), lengkap dengan profil pengguna.
  - Mobile: Drawer responsif yang menutup otomatis saat tombol `Escape` ditekan atau tautan dipilih.
  - Menu disaring otomatis berdasarkan peran (`STUDENT`, `INSTRUCTOR`, `TEACHER`, `ADMIN`) pada [`Sidebar.tsx`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/components/layout/Sidebar.tsx) dan dilindungi oleh [`ProtectedRoute.tsx`](file:///home/archgil/Proyek/jurnal-pkl-smart/frontend/src/components/layout/ProtectedRoute.tsx).
- **Dashboard Berfokus Eksekusi Hari Ini**:
  - Sapaan sesuai jam lokal + nama pengguna + tanggal hari ini + status jadwal PKL dari kalender backend + notifikasi jurnal belum selesai.
  - Card *Quick Journal Entry* untuk langsung menulis catatan, memilih template kegiatan, menyimpan draf, atau menghasilkan pratinjau draf AI tanpa berpindah halaman.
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
