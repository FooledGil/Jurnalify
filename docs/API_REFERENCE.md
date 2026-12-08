# Referensi REST API (`/api/v1`) — Jurnal PKL Smart

Semua endpoint dilayani pada prefix `/api/v1`. Seluruh permintaan terautentikasi memakai header:

```http
Authorization: Bearer <accessToken>
```

Serta menggunakan cookie `HttpOnly` bernama `jurnal_pkl_refresh` (jalur `/api/v1/auth`) untuk rotasi refresh token.

---

## Format Amplop Respons Standar

### Sukses (`2xx`)

```json
{
  "success": true,
  "data": { ... },
  "message": "Permintaan berhasil diproses",
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
*(Properti `meta` disertakan hanya pada endpoint paginasi.)*

### Galat (`4xx` / `5xx`)

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirimkan tidak valid",
    "details": [
      {
        "field": "date",
        "message": "Tanggal kegiatan tidak valid (gunakan YYYY-MM-DD)"
      }
    ]
  }
}
```

---

## 1. Kesehatan Layanan (*Health*)

### `GET /api/v1/health` *(Publik)*
Memeriksa kesiapan API server.

---

## 2. Autentikasi (`/api/v1/auth`)

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `POST` | `/auth/register` | Publik | Mendaftarkan akun baru (`STUDENT` secara otomatis mendapat `StudentProfile` + jadwal default Senin–Jumat `08:00–16:00`) dan menyetel cookie `jurnal_pkl_refresh` |
| `POST` | `/auth/login` | Publik | Masuk dengan `identifier` (email atau username) dan `password` |
| `POST` | `/auth/refresh` | Cookie/Body | Memutar refresh token dan mengembalikan `accessToken` baru |
| `POST` | `/auth/logout` | Cookie/Token | Mencabut refresh token aktif & membersihkan cookie |
| `GET` | `/auth/me` | Terautentikasi | Mengambil data akun saat ini beserta ringkasan `studentProfile` atau jumlah murid binaan |
| `POST` | `/auth/change-password` | Terautentikasi | Mengubah kata sandi & mencabut semua refresh token aktif |

#### Contoh `POST /api/v1/auth/login`
```json
// Request
{
  "identifier": "murid@pklsmart.id",
  "password": "Password123!"
}

// Response 200 OK
{
  "success": true,
  "data": {
    "user": {
      "id": "uuid-user",
      "name": "Nadia Putri Pratama",
      "email": "murid@pklsmart.id",
      "role": "STUDENT"
    },
    "accessToken": "eyJhbGciOi..."
  },
  "message": "Berhasil masuk ke Jurnal PKL Smart"
}
```

---

## 3. Profil PKL & Bimbingan (`/api/v1/profile`, `/api/v1/students`)

| Method | Endpoint | Akses | Keterangan |
| :--- | :--- | :--- | :--- |
| `GET` | `/profile` | Semua (RBAC) | Mengambil profil PKL peserta (parameter query `?studentId=` untuk pembimbing/admin) |
| `PUT` | `/profile` | `STUDENT`, `ADMIN` | Memperbarui identitas Form-1, `pklStartDate`, `pklEndDate`, `timezone`, dan `workSchedule` |
| `GET` | `/profile/document-data` | Semua (RBAC) | Mengambil ringkasan data identitas siap-cetak beserta daftar peringatan kolom yang masih kosong |
| `GET` | `/students` | `INSTRUCTOR`, `TEACHER`, `ADMIN` | Daftar peserta PKL di bawah pengawasan pengguna saat ini |
| `PATCH` | `/students/:studentId/assign` | `ADMIN` | Menetapkan `instructorUserId` dan/atau `teacherUserId` ke profil peserta |

---

## 4. Kalender PKL & Hari Libur (`/api/v1/calendar`)

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/calendar/month?year=2026&month=12` | Mengembalikan seluruh tanggal pada bulan tersebut lengkap dengan `isWorkday`, `isHoliday`, `scheduleLabel`, `attendanceStatus`, `journalStatus`, dan `visualIndicator` (`COMPLETED` / `DRAFT` / `MISSING` / `NON_WORKDAY`) serta ringkasan statistik bulan |
| `GET` | `/calendar/day?date=2026-12-08` | Evaluasi rinci jadwal kerja dan hari libur untuk satu tanggal lokal |
| `GET` | `/calendar/workdays` | Konfigurasi `WorkSchedule` (`activeWorkdays`, `startTime`, `endTime`, `specialWorkDates`, `customOffDates`) |
| `PUT` | `/calendar/workdays` | Memperbarui konfigurasi hari kerja aktif & tanggal pengecualian |
| `GET` | `/calendar/holidays?year=2026` | Daftar hari libur global & khusus murid |
| `POST` | `/calendar/holidays` | Menambah hari libur baru (`isGlobal: true` khusus `ADMIN`) |
| `DELETE` | `/calendar/holidays/:id` | Menghapus hari libur yang berhak dihapus oleh pengguna |

---

## 5. Kehadiran & Pengajuan Koreksi (`/api/v1/attendance`)

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/attendance` | Daftar kehadiran dengan filter `month`, `year`, `startDate`, `endDate`, `status`, `studentId` |
| `GET` | `/attendance/summary` | Rekap angka `present`, `sick`, `permitted`, `absent`, `totalWorkdays`, dan `attendanceRate` |
| `GET` | `/attendance/monthly-report` | Rekap harian bulanan siap tampil untuk tabel kehadiran |
| `GET` | `/attendance/corrections` | Daftar pengajuan koreksi kehadiran |
| `POST` | `/attendance/corrections` | Murid mengajukan koreksi status (`PRESENT`, `SICK`, `PERMITTED`, `ABSENT`) disertai `reason` dan opsional `proofAttachmentId` |
| `PATCH` | `/attendance/corrections/:id` | `INSTRUCTOR` / `TEACHER` / `ADMIN` menyetujui (`APPROVED`) atau menolak (`REJECTED`) koreksi; persetujuan otomatis memperbarui tabel `Attendance` |
| `GET` | `/attendance/:date` | Detail kehadiran satu tanggal (`YYYY-MM-DD`) |
| `POST` | `/attendance` | Mencatat kehadiran baru secara eksplisit (`date`, `status`, `notes`) |
| `PATCH` | `/attendance/:id` | Memperbarui catatan kehadiran |

---

## 6. Jurnal Harian & Aktivitas (`/api/v1/journals`, `/api/v1/activities`)

### Jurnal Harian (`/api/v1/journals`)

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/journals` | Daftar jurnal harian terpaginasi dengan filter `month`, `year`, `status`, `projectId`, `search` |
| `GET` | `/journals/by-date/:date` | Memuat evaluasi kalender + jurnal beserta aktivitas, proyek, template, dan lampiran pada tanggal `YYYY-MM-DD` (mencegah duplikasi tanggal) |
| `GET` | `/journals/:id` | Detail lengkap jurnal termasuk `journalEntry` dan 10 riwayat `JournalRevision` terbaru |
| `POST` | `/journals` | Membuat jurnal harian baru (`status`: `DRAFT` / `AI_GENERATED` / `REVIEW_REQUIRED`) + array `activities` minimal 1 item; mensinkronkan `JournalEntry` secara kronologis |
| `PATCH` | `/journals/:id` | Memperbarui isi jurnal, status draf, dan daftar aktivitas (termasuk mendukung *auto-save* frontend) |
| `DELETE` | `/journals/:id` | Menghapus jurnal yang belum disetujui (oleh pemilik/admin) |
| `POST` | `/journals/:id/complete` | Menandai jurnal berstatus `COMPLETED` setelah diperiksa murid |
| `POST` | `/journals/:id/approve` | Khusus `INSTRUCTOR` / `TEACHER` / `ADMIN`: menyetujui jurnal (`APPROVED`) + opsional `instructorNote` |
| `POST` | `/journals/:id/revise` | Membuka kembali jurnal untuk revisi (`DRAFT` / `REVIEW_REQUIRED`) dengan `reason` |

#### Contoh `POST /api/v1/journals`
```json
{
  "date": "2026-12-08",
  "status": "DRAFT",
  "title": "Pengembangan Komponen Navigasi React",
  "workUnit": "Pengembangan antarmuka aplikasi",
  "agenda": ["Membuat komponen navbar React", "Menguji tata letak responsif"],
  "implementation": "Membuat komponen navbar menggunakan React dan melakukan pengujian responsivitas.",
  "activities": [
    {
      "title": "Pengembangan Navbar",
      "rawNote": "Hari ini membuat navbar React dan menguji di browser.",
      "workUnit": "Pengembangan antarmuka aplikasi",
      "projectId": "uuid-project"
    }
  ]
}
```

### Aktivitas Individual (`/api/v1/activities`)

- `GET /activities`: Filter berdasarkan `date`, `projectId`, `search`, `page`, `limit`.
- `GET /activities/:id`, `POST /activities`, `PATCH /activities/:id`, `DELETE /activities/:id`.

---

## 7. Layanan AI (`/api/v1/ai`)

Dibatasi oleh `aiLimiter` (30 permintaan/menit dalam mode non-test). Lihat panduan rinci pada [Konfigurasi AI](file:///home/archgil/Proyek/jurnal-pkl-smart/docs/AI_CONFIGURATION.md).

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `POST` | `/ai/generate-journal` | Mengubah `rawNote` menjadi JSON terstruktur (`activity_title`, `work_unit`, `agenda`, `implementation`, `work_result`, `journal_notes`, `missing_information`, `clarification_questions`, `original_raw_note`, `status_recommendation`, `disclaimer`) |
| `POST` | `/ai/generate-activity-note` | Merangkum `rawNotes[]` menjadi struktur Form-5 (`activity_name`, `agenda`, `implementation`, `work_process`, `work_result`, `missing_information`) |
| `POST` | `/ai/refine-text` | Menghaluskan tata bahasa formal untuk `fieldType` (`implementation`, `work_process`, `work_result`, `agenda`) tanpa menambah fakta baru |
| `POST` | `/ai/ask-clarification` | Menghasilkan daftar `questions[]` bila catatan awal dinilai kurang lengkap |

---

## 8. Proyek & Template Kerja (`/api/v1/projects`, `/api/v1/templates`)

- **Proyek**: `GET /projects`, `POST /projects`, `PATCH /projects/:id`, `DELETE /projects/:id`. Respons daftar menyertakan `latestActivity` sebagai konteks baca-saja.
- **Template**: `GET /templates` (gabungan template sistem global + kustom murid), `POST /templates`, `PATCH /templates/:id`, `DELETE /templates/:id`.

---

## 9. Catatan Kegiatan PKL / Form-5 (`/api/v1/activity-notes`)

- `GET /activity-notes`, `GET /activity-notes/:id`, `POST /activity-notes`, `PATCH /activity-notes/:id`, `DELETE /activity-notes/:id`.
- Mendukung `activityIds[]` untuk menautkan aktivitas yang sudah tercatat di `DailyJournal` sehingga siswa tidak perlu menulis ulang catatan harian.
- Field `instructorNote` hanya diproses apabila pemanggil berstatus `INSTRUCTOR`, `TEACHER`, atau `ADMIN` (`403 FORBIDDEN` jika `STUDENT` mencoba mengirimkannya).

---

## 10. Lampiran Privat (`/api/v1/attachments`)

- `POST /attachments` (`multipart/form-data`, field `file`): Validasi ekstensi, MIME type, ukuran maksimal **5 MB**, dan pemeriksaan *magic bytes* (JPG, PNG, WEBP, PDF). Mengembalikan objek lampiran beserta `url` bertanda tangan HMAC SHA-256 berlaku 2 jam.
- `GET /attachments`: Daftar lampiran yang diizinkan untuk profil aktif.
- `GET /attachments/:id/file?sig=<hmac>&exp=<unix>`: Mengirimkan biner berkas privat setelah memverifikasi signature dan masa berlaku token.
- `DELETE /attachments/:id`: Menghapus metadata DB dan objek fisik pada storage.

---

## 11. Dokumen Resmi & Ekspor (`/api/v1/documents`)

| Method | Endpoint | Keterangan |
| :--- | :--- | :--- |
| `GET` | `/documents/templates` | Daftar katalog 6 tipe dokumen: `IDENTITY` (Form-1), `ATTENDANCE_FORM` (Form-2), `ATTENDANCE_RECAP` (Form-3), `DAILY_JOURNAL` (Form-4), `ACTIVITY_NOTE` (Form-5), dan `COMPLETE_BUNDLE` |
| `POST` | `/documents/preview` | Menyusun `previewData` terstruktur sebelum ekspor beserta peringatan jika profil identitas Form-1 belum lengkap |
| `POST` | `/documents/generate` | Membuat berkas `.docx` atau `.pdf` (`format`: `DOCX` / `PDF`), menyimpannya pada storage privat, dan mencatat di `GeneratedDocument` |
| `GET` | `/documents/history` | Riwayat generasi dokumen terpaginasi |
| `GET` | `/documents/:id` | Detail status job dokumen |
| `GET` | `/documents/:id/download` | Mengunduh berkas DOCX/PDF asli dengan header `Content-Disposition` yang terekspos CORS |

---

## 12. Dashboard & Laporan (`/api/v1/dashboard`, `/api/v1/reports`)

- `GET /dashboard/summary`: Sapaan waktu lokal (`greeting`), tanggal hari ini, jadwal kerja aktif, penghitung jurnal belum selesai, statistik bulanan (`journalsThisMonth`, `pendingJournals`, `attendancePercentage`, `totalActivitiesRecorded`), profil kelengkapan, serta draf/jurnal hari ini.
- `GET /dashboard/recent-activities?limit=6`: Daftar aktivitas/jurnal terbaru untuk panel dashboard.
- `GET /reports/monthly`, `GET /reports/attendance`, `GET /reports/journal-completeness`: Ringkasan rekap bulanan terstruktur.
