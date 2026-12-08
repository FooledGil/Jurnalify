import bcrypt from 'bcryptjs';
import {
  AccountStatus,
  ActivityNoteStatus,
  ActivityStatus,
  AttendanceStatus,
  HolidayType,
  JournalStatus,
  ProjectStatus,
  Role
} from '@prisma/client';
import { closeDatabase, initDatabase } from '../src/config/database';
import { syncStudentJournalEntries } from '../src/modules/journals/journals.service';
import { ensureSystemTemplatesExist } from '../src/modules/projects/projects.service';

/**
 * Safe synthetic development seed data.
 * Uses strictly fictional personas & organizations (zero real sample personal data).
 */
async function seed() {
  const prisma = await initDatabase();
  await ensureSystemTemplatesExist();

  const existing = await prisma.user.findUnique({ where: { email: 'murid@pklsmart.id' } });
  if (existing) {
    console.log('Seed data already present; skipping duplicate seed.');
    await closeDatabase();
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

  const instructor = await prisma.user.create({
    data: {
      name: 'Hendra Saputra, S.Kom.',
      email: 'instruktur@pklsmart.id',
      username: 'instruktur.hendra',
      passwordHash,
      role: Role.INSTRUCTOR,
      status: AccountStatus.ACTIVE
    }
  });

  const teacher = await prisma.user.create({
    data: {
      name: 'Dra. Ratna Sari, M.Pd.',
      email: 'guru@pklsmart.id',
      username: 'guru.ratna',
      passwordHash,
      role: Role.TEACHER,
      status: AccountStatus.ACTIVE
    }
  });

  await prisma.user.create({
    data: {
      name: 'Administrator Sistem',
      email: 'admin@pklsmart.id',
      username: 'admin.pkl',
      passwordHash,
      role: Role.ADMIN,
      status: AccountStatus.ACTIVE
    }
  });

  const studentUser1 = await prisma.user.create({
    data: {
      name: 'Nadia Putri Pratama',
      email: 'murid@pklsmart.id',
      username: 'nadia.putri',
      passwordHash,
      role: Role.STUDENT,
      status: AccountStatus.ACTIVE
    }
  });

  const studentUser2 = await prisma.user.create({
    data: {
      name: 'Bima Sakti Wijaya',
      email: 'murid2@pklsmart.id',
      username: 'bima.sakti',
      passwordHash,
      role: Role.STUDENT,
      status: AccountStatus.ACTIVE
    }
  });

  const profile1 = await prisma.studentProfile.create({
    data: {
      userId: studentUser1.id,
      instructorUserId: instructor.id,
      teacherUserId: teacher.id,
      fullName: 'Nadia Putri Pratama',
      gender: 'P',
      nisn: '0089123456',
      className: 'XII PPLG 1',
      expertiseProgram: 'Pengembangan Perangkat Lunak dan Gim',
      birthPlaceDate: 'Bandung, 14 Mei 2009',
      bloodType: 'O',
      schoolName: 'SMK Nusantara Teknologi',
      schoolAddress: 'Jl. Pendidikan No. 45, Bandung',
      studentPhone: '+62 812-3456-7890',
      parentName: 'Bambang Pratama',
      parentAddress: 'Jl. Melati Indah No. 12, Bandung',
      parentPhone: '+62 813-9876-5432',
      companyName: 'PT Sinar Digital Nusantara',
      businessField: 'Pengembangan Aplikasi Web dan Sistem Informasi',
      companyAddress: 'Jl. Asia Afrika No. 88, Bandung',
      companyPhone: '+62 22-420-8899',
      companyLeaderName: 'Ir. Bagus Prakoso',
      instructorName: 'Hendra Saputra, S.Kom.',
      teacherName: 'Dra. Ratna Sari, M.Pd.',
      city: 'Bandung',
      pklStartDate: '2026-10-01',
      pklEndDate: '2027-03-31',
      timezone: 'Asia/Jakarta',
      workSchedule: {
        create: {
          activeWorkdays: [1, 2, 3, 4, 5],
          startTime: '08:00',
          endTime: '16:00',
          specialWorkDates: [],
          customOffDates: []
        }
      }
    }
  });

  await prisma.studentProfile.create({
    data: {
      userId: studentUser2.id,
      fullName: 'Bima Sakti Wijaya',
      gender: 'L',
      nisn: '0089654321',
      className: 'XII TJKT 2',
      expertiseProgram: 'Teknik Jaringan Komputer dan Telekomunikasi',
      schoolName: 'SMK Nusantara Teknologi',
      schoolAddress: 'Jl. Pendidikan No. 45, Bandung',
      companyName: 'CV Cakra Infrastruktur Mandiri',
      businessField: 'Layanan Jaringan dan Cloud Server',
      companyAddress: 'Jl. Soekarno Hatta No. 120, Bandung',
      companyPhone: '+62 22-750-1122',
      instructorName: 'Rizky Ramadhan',
      teacherName: 'Dra. Ratna Sari, M.Pd.',
      city: 'Bandung',
      pklStartDate: '2026-10-01',
      pklEndDate: '2027-03-31',
      timezone: 'Asia/Jakarta',
      workSchedule: {
        create: {
          activeWorkdays: [1, 2, 3, 4, 5],
          startTime: '08:00',
          endTime: '16:00'
        }
      }
    }
  });

  // Global & company holidays in December 2026
  await prisma.holiday.createMany({
    data: [
      {
        studentId: null,
        date: '2026-12-25',
        name: 'Hari Raya Natal',
        type: HolidayType.NATIONAL,
        description: 'Hari libur nasional'
      },
      {
        studentId: profile1.id,
        date: '2026-12-31',
        name: 'Cuti Bersama Akhir Tahun IDUKA',
        type: HolidayType.COMPANY,
        description: 'Libur operasional akhir tahun perusahaan'
      }
    ]
  });

  // Custom template for Nadia
  const customTpl = await prisma.workTemplate.create({
    data: {
      studentId: profile1.id,
      name: 'Integrasi REST API Frontend',
      category: 'Pengembangan',
      defaultWorkUnit: 'Pengembangan Frontend & Integrasi API',
      promptHint: 'Sebutkan endpoint yang diintegrasikan serta penanganan loading/error-nya.',
      structureHint: 'Mengintegrasikan endpoint [nama] dan menangani state tampilan',
      isSystem: false
    }
  });

  const project1 = await prisma.project.create({
    data: {
      studentId: profile1.id,
      name: 'Portal Layanan Pelanggan Web',
      description: 'Pengembangan antarmuka dashboard portal pelanggan berbasis React dan TypeScript.',
      workUnit: 'Divisi Pengembangan Frontend',
      startDate: '2026-11-16',
      status: ProjectStatus.ACTIVE
    }
  });

  const project2 = await prisma.project.create({
    data: {
      studentId: profile1.id,
      name: 'Audit Aksesibilitas & Responsivitas UI',
      description: 'Pengujian dan perbaikan tata letak mobile serta kontras komponen UI.',
      workUnit: 'Divisi Quality Assurance & UI',
      startDate: '2026-12-01',
      status: ProjectStatus.ACTIVE
    }
  });

  // Attendance records for early December 2026
  const attendanceEntries: Array<{ date: string; status: AttendanceStatus; notes?: string }> = [
    { date: '2026-12-01', status: AttendanceStatus.PRESENT },
    { date: '2026-12-02', status: AttendanceStatus.PRESENT },
    { date: '2026-12-03', status: AttendanceStatus.PRESENT },
    { date: '2026-12-04', status: AttendanceStatus.PERMITTED, notes: 'Izin bimbingan laporan di sekolah' },
    { date: '2026-12-07', status: AttendanceStatus.PRESENT }
  ];

  for (const att of attendanceEntries) {
    await prisma.attendance.create({
      data: {
        studentId: profile1.id,
        date: att.date,
        status: att.status,
        notes: att.notes ?? null,
        recordedById: studentUser1.id
      }
    });
  }

  // Daily Journals & Activities for Dec 1 - Dec 7, 2026 (leaving Dec 8 open for Today Quick Entry!)
  const j1 = await prisma.dailyJournal.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-01',
      status: JournalStatus.APPROVED,
      title: 'Implementasi Komponen Tabel Riwayat Pesanan',
      summary: 'Membuat komponen tabel riwayat pesanan dengan filter status serta pengujian tampilan desktop dan mobile.',
      workUnit: 'Divisi Pengembangan Frontend',
      agenda: [
        'Membuat komponen tabel riwayat pesanan',
        'Menambahkan filter berdasarkan status pesanan',
        'Menguji responsivitas tabel di perangkat mobile'
      ],
      implementation:
        'Melakukan pengembangan komponen tabel riwayat pesanan menggunakan React dan Tailwind CSS, menambahkan filter status, serta menguji tampilan pada viewport desktop dan mobile.',
      workResult: 'Komponen tabel riwayat pesanan berjalan sesuai rancangan.',
      journalNotes:
        'Melakukan pengembangan komponen tabel riwayat pesanan menggunakan React dan Tailwind CSS, menambahkan filter status, serta menguji tampilan pada viewport desktop dan mobile.',
      instructorNote: 'Struktur komponen rapi dan sesuai standar proyek.',
      approvedById: instructor.id,
      approvedAt: new Date('2026-12-02T09:00:00+07:00')
    }
  });

  const act1 = await prisma.activity.create({
    data: {
      studentId: profile1.id,
      dailyJournalId: j1.id,
      projectId: project1.id,
      templateId: customTpl.id,
      date: '2026-12-01',
      orderIndex: 0,
      title: 'Implementasi Komponen Tabel Riwayat Pesanan',
      rawNote:
        'Hari ini membuat komponen tabel riwayat pesanan pakai React, tambah filter status, dan cek tampilan di layar kecil.',
      workUnit: 'Divisi Pengembangan Frontend',
      structuredNote:
        'Melakukan pengembangan komponen tabel riwayat pesanan menggunakan React dan Tailwind CSS, menambahkan filter status, serta menguji tampilan pada viewport desktop dan mobile.',
      agenda: [
        'Membuat komponen tabel riwayat pesanan',
        'Menambahkan filter berdasarkan status pesanan',
        'Menguji responsivitas tabel di perangkat mobile'
      ],
      implementation:
        'Melakukan pengembangan komponen tabel riwayat pesanan menggunakan React dan Tailwind CSS, menambahkan filter status, serta menguji tampilan pada viewport desktop dan mobile.',
      workResult: 'Komponen tabel riwayat pesanan berjalan sesuai rancangan.',
      status: ActivityStatus.COMPLETED
    }
  });

  const j2 = await prisma.dailyJournal.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-02',
      status: JournalStatus.COMPLETED,
      title: 'Integrasi Endpoint Detail Pesanan & Penanganan Error',
      summary: 'Menghubungkan halaman detail pesanan ke REST API serta menambahkan loading skeleton dan pesan error.',
      workUnit: 'Divisi Pengembangan Frontend',
      agenda: [
        'Menghubungkan halaman detail pesanan dengan REST API',
        'Menambahkan indikator loading dan penanganan error jaringan'
      ],
      implementation:
        'Mengintegrasikan endpoint detail pesanan ke antarmuka portal pelanggan menggunakan TanStack Query serta menambahkan state loading dan tampilan error.',
      workResult: 'Data detail pesanan dapat dimuat dari API dengan penanganan error yang jelas.',
      journalNotes:
        'Mengintegrasikan endpoint detail pesanan ke antarmuka portal pelanggan menggunakan TanStack Query serta menambahkan state loading dan tampilan error.'
    }
  });

  await prisma.activity.create({
    data: {
      studentId: profile1.id,
      dailyJournalId: j2.id,
      projectId: project1.id,
      date: '2026-12-02',
      orderIndex: 0,
      title: 'Integrasi Endpoint Detail Pesanan & Penanganan Error',
      rawNote:
        'Integrasi endpoint detail pesanan ke UI pakai TanStack Query dan buat loading skeleton serta pesan error kalau koneksi putus.',
      workUnit: 'Divisi Pengembangan Frontend',
      structuredNote:
        'Mengintegrasikan endpoint detail pesanan ke antarmuka portal pelanggan menggunakan TanStack Query serta menambahkan state loading dan tampilan error.',
      workResult: 'Data detail pesanan dapat dimuat dari API dengan penanganan error yang jelas.',
      status: ActivityStatus.COMPLETED
    }
  });

  const j3 = await prisma.dailyJournal.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-03',
      status: JournalStatus.COMPLETED,
      title: 'Audit Aksesibilitas Navigasi Keyboard & Kontras Warna',
      summary: 'Memeriksa fokus keyboard pada modal dialog dan memperbaiki label form pada halaman profil.',
      workUnit: 'Divisi Quality Assurance & UI',
      agenda: [
        'Memeriksa urutan fokus keyboard pada form dan dialog',
        'Melengkapi atribut label HTML pada seluruh input profil'
      ],
      implementation:
        'Melakukan pengujian navigasi keyboard pada komponen form dan dialog serta memastikan seluruh elemen input memiliki label aksesibel.',
      workResult: 'Navigasi keyboard dan pembacaan label form berjalan dengan baik.',
      journalNotes:
        'Melakukan pengujian navigasi keyboard pada komponen form dan dialog serta memastikan seluruh elemen input memiliki label aksesibel.'
    }
  });

  await prisma.activity.create({
    data: {
      studentId: profile1.id,
      dailyJournalId: j3.id,
      projectId: project2.id,
      date: '2026-12-03',
      orderIndex: 0,
      title: 'Audit Aksesibilitas Navigasi Keyboard & Kontras Warna',
      rawNote:
        'Mengecek navigasi keyboard pakai tombol Tab di halaman profil dan melengkapi label input.',
      workUnit: 'Divisi Quality Assurance & UI',
      structuredNote:
        'Melakukan pengujian navigasi keyboard pada komponen form dan dialog serta memastikan seluruh elemen input memiliki label aksesibel.',
      workResult: 'Navigasi keyboard dan pembacaan label form berjalan dengan baik.',
      status: ActivityStatus.COMPLETED
    }
  });

  const j4 = await prisma.dailyJournal.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-07',
      status: JournalStatus.DRAFT,
      title: 'Perbaikan Tata Letak Sidebar Mobile',
      summary: 'Menyesuaikan drawer navigasi mobile agar tidak menutupi tombol aksi utama.',
      workUnit: 'Divisi Pengembangan Frontend',
      implementation:
        'Memperbaiki posisi drawer navigasi pada tampilan mobile agar konten utama tetap nyaman diakses.',
      journalNotes:
        'Memperbaiki posisi drawer navigasi pada tampilan mobile agar konten utama tetap nyaman diakses.'
    }
  });

  await prisma.activity.create({
    data: {
      studentId: profile1.id,
      dailyJournalId: j4.id,
      projectId: project1.id,
      date: '2026-12-07',
      orderIndex: 0,
      title: 'Perbaikan Tata Letak Sidebar Mobile',
      rawNote:
        'Tadi memperbaiki drawer sidebar di layar HP supaya tombol simpan tidak ketutup saat menu dibuka.',
      workUnit: 'Divisi Pengembangan Frontend',
      status: ActivityStatus.IN_PROGRESS
    }
  });

  await syncStudentJournalEntries(profile1.id);

  // Sample Form-5 ActivityNote linked to act1
  const note = await prisma.activityNote.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-01',
      activityName: 'Pengembangan Fitur Tabel Riwayat Pesanan Portal Pelanggan',
      agenda: '1. Merancang struktur kolom tabel riwayat\n2. Mengimplementasikan filter status\n3. Menguji tata letak responsif',
      implementation:
        'Membangun komponen tabel riwayat pesanan berbasis React dan Tailwind CSS serta mengintegrasikan state filter status.',
      workProcess:
        'Tahap 1: Menyiapkan tipe data dan kolom tabel.\nTahap 2: Menambahkan kontrol filter status dan tampilan kartu untuk layar mobile.\nTahap 3: Menguji tampilan pada browser desktop dan mobile.',
      workResult: 'Fitur tabel riwayat pesanan dapat digunakan dan diuji pada tampilan responsif.',
      instructorNote: 'Implementasi sudah baik, pertahankan konsistensi penamaan komponen.',
      instructorId: instructor.id,
      status: ActivityNoteStatus.REVIEWED
    }
  });

  await prisma.activityNoteLink.create({
    data: {
      activityNoteId: note.id,
      activityId: act1.id
    }
  });

  console.log('Seed data Jurnal PKL Smart berhasil dibuat.');
  await closeDatabase();
}

seed().catch(async (err) => {
  console.error('Seed error:', err);
  await closeDatabase();
  process.exit(1);
});
