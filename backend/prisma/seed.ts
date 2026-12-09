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
 * Safe synthetic development seed data (student-only workflow).
 * Automatically purges legacy non-student accounts (ADMIN / INSTRUCTOR / TEACHER)
 * and keeps strictly fictional student sample data (zero real personal PII).
 */
async function seed() {
  const prisma = await initDatabase();
  await ensureSystemTemplatesExist();

  // Purge any legacy non-student or secondary demo accounts safely
  const legacyUsers = await prisma.user.findMany({
    where: {
      OR: [
        { role: { not: Role.STUDENT } },
        { email: { in: ['instruktur@pklsmart.id', 'guru@pklsmart.id', 'admin@pklsmart.id', 'murid2@pklsmart.id'] } }
      ]
    },
    select: { id: true }
  });

  if (legacyUsers.length > 0) {
    const legacyIds = legacyUsers.map((u) => u.id);
    await prisma.studentProfile.updateMany({
      where: {
        OR: [{ instructorUserId: { in: legacyIds } }, { teacherUserId: { in: legacyIds } }]
      },
      data: { instructorUserId: null, teacherUserId: null }
    });
    await prisma.dailyJournal.updateMany({
      where: { approvedById: { in: legacyIds } },
      data: { status: JournalStatus.COMPLETED, approvedById: null, approvedAt: null, instructorNote: null }
    });
    await prisma.activityNote.updateMany({
      where: { instructorId: { in: legacyIds } },
      data: { instructorId: null, instructorNote: null, status: ActivityNoteStatus.FINALIZED }
    });
    await prisma.attendance.deleteMany({ where: { recordedById: { in: legacyIds } } });
    await prisma.generatedDocument.deleteMany({ where: { requestedById: { in: legacyIds } } });
    await prisma.journalRevision.deleteMany({ where: { revisedById: { in: legacyIds } } });
    await prisma.user.deleteMany({ where: { id: { in: legacyIds } } });
    console.log(`Purged ${legacyIds.length} legacy non-student/secondary demo account(s).`);
  }

  const existing = await prisma.user.findUnique({
    where: { email: 'murid@pklsmart.id' },
    include: { studentProfile: true }
  });
  if (existing) {
    if (existing.studentProfile) {
      await prisma.studentProfile.update({
        where: { id: existing.studentProfile.id },
        data: { instructorUserId: null, teacherUserId: null }
      });
      await prisma.dailyJournal.updateMany({
        where: { studentId: existing.studentProfile.id, status: JournalStatus.APPROVED },
        data: { status: JournalStatus.COMPLETED, approvedById: null, approvedAt: null, instructorNote: null }
      });
      await prisma.activityNote.updateMany({
        where: { studentId: existing.studentProfile.id },
        data: { instructorId: null, instructorNote: null, status: ActivityNoteStatus.FINALIZED }
      });
    }
    console.log('Seed data murid sudah tersedia dan disinkronkan.');
    await closeDatabase();
    return;
  }

  const passwordHash = await bcrypt.hash('Password123!', 10);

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

  const profile1 = await prisma.studentProfile.create({
    data: {
      userId: studentUser1.id,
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

  // Global & company holidays in December 2026
  const existingHoliday = await prisma.holiday.findFirst({ where: { date: '2026-12-25' } });
  if (!existingHoliday) {
    await prisma.holiday.create({
      data: {
        studentId: null,
        date: '2026-12-25',
        name: 'Hari Raya Natal',
        type: HolidayType.NATIONAL,
        description: 'Hari libur nasional'
      }
    });
  }

  await prisma.holiday.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-31',
      name: 'Cuti Bersama Akhir Tahun IDUKA',
      type: HolidayType.COMPANY,
      description: 'Libur operasional akhir tahun perusahaan'
    }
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

  // Daily Journals & Activities for Dec 1 - Dec 7, 2026
  const j1 = await prisma.dailyJournal.create({
    data: {
      studentId: profile1.id,
      date: '2026-12-01',
      status: JournalStatus.COMPLETED,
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
        'Melakukan pengembangan komponen tabel riwayat pesanan menggunakan React dan Tailwind CSS, menambahkan filter status, serta menguji tampilan pada viewport desktop dan mobile.'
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

  // Sample Form-5 ActivityNote linked to act1 (instructorNote left blank for print/hand-signing)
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
      instructorNote: null,
      instructorId: null,
      status: ActivityNoteStatus.FINALIZED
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
