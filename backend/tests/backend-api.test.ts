import { AccountStatus, JournalStatus, Role } from '@prisma/client';
import bcrypt from 'bcryptjs';
import JSZip from 'jszip';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closeDatabase, getPrisma, initDatabase } from '../src/config/database';
import { setAiProviderOverride } from '../src/modules/ai/ai.service';
import { IAiProvider } from '../src/modules/ai/ai.providers';
import { ensureSystemTemplatesExist } from '../src/modules/projects/projects.service';

// Minimal valid 1x1 red PNG binary
const VALID_1X1_PNG = Buffer.from(
  '89504e470d0a1a0a0000000d4948445200000001000000010802000000907753de0000000c49444154789c63f8cfc000000301010018dd8db00000000049454e44ae426082',
  'hex'
);

let app: ReturnType<typeof createApp>;

let student1Token = '';
let student1Id = '';
let student2Token = '';
let instructorToken = '';
let unassignedInstructorToken = '';
let teacherToken = '';
let adminToken = '';

let createdJournalId = '';
let createdAttendanceId = '';
let createdProjectId = '';
let createdTemplateId = '';
let uploadedAttachmentId = '';
let uploadedSignedUrl = '';
let createdActivityId = '';
let createdActivityNoteId = '';

describe('Jurnal PKL Smart Backend — Full Integration Suite', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await initDatabase({ inMemory: true });
    await ensureSystemTemplatesExist();

    const prisma = getPrisma();
    const pwHash = await bcrypt.hash('Password123!', 6);

    await prisma.user.create({
      data: {
        name: 'Instruktur Terdaftar',
        email: 'instruktur.test@pklsmart.id',
        passwordHash: pwHash,
        role: Role.INSTRUCTOR,
        status: AccountStatus.ACTIVE
      }
    });

    await prisma.user.create({
      data: {
        name: 'Instruktur Lain',
        email: 'instruktur.lain@pklsmart.id',
        passwordHash: pwHash,
        role: Role.INSTRUCTOR,
        status: AccountStatus.ACTIVE
      }
    });

    await prisma.user.create({
      data: {
        name: 'Guru Pembimbing Test',
        email: 'guru.test@pklsmart.id',
        passwordHash: pwHash,
        role: Role.TEACHER,
        status: AccountStatus.ACTIVE
      }
    });

    await prisma.user.create({
      data: {
        name: 'Admin Sistem Test',
        email: 'admin.test@pklsmart.id',
        passwordHash: pwHash,
        role: Role.ADMIN,
        status: AccountStatus.ACTIVE
      }
    });

    app = createApp();
  });

  afterAll(async () => {
    setAiProviderOverride(null);
    await closeDatabase();
  });

  it('registers students, logs in all roles, and enforces HttpOnly refresh token rotation & reuse detection', async () => {
    // Reject unauthenticated access
    const unauth = await request(app).get('/api/v1/profile');
    expect(unauth.status).toBe(401);

    // Register Student 1
    const reg1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Nadia Tester',
      email: 'nadia.test@pklsmart.id',
      username: 'nadia.test',
      password: 'Password123!'
    });
    expect(reg1.status).toBe(201);
    expect(reg1.body.success).toBe(true);
    expect(reg1.body.data.accessToken).toBeTruthy();
    const cookies1 = reg1.headers['set-cookie'] as unknown as string[];
    expect(cookies1?.[0]).toContain('HttpOnly');

    student1Token = reg1.body.data.accessToken;

    // Refresh token rotation
    const refreshRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies1);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.data.accessToken).toBeTruthy();
    student1Token = refreshRes.body.data.accessToken;

    // Reusing rotated old cookie must fail with 401
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', cookies1);
    expect(reuseRes.status).toBe(401);
    expect(reuseRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    // Re-login Student 1 after token family revocation
    const login1 = await request(app).post('/api/v1/auth/login').send({
      identifier: 'nadia.test@pklsmart.id',
      password: 'Password123!'
    });
    expect(login1.status).toBe(200);
    student1Token = login1.body.data.accessToken;
    student1Id = login1.body.data.user.studentProfile.id;

    // Register Student 2
    const reg2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Bima Tester',
      email: 'bima.test@pklsmart.id',
      password: 'Password123!'
    });
    expect(reg2.status).toBe(201);
    student2Token = reg2.body.data.accessToken;

    // Login Instructor, Unassigned Instructor, Teacher, Admin
    const loginInstr = await request(app).post('/api/v1/auth/login').send({
      identifier: 'instruktur.test@pklsmart.id',
      password: 'Password123!'
    });
    instructorToken = loginInstr.body.data.accessToken;

    const loginOtherInstr = await request(app).post('/api/v1/auth/login').send({
      identifier: 'instruktur.lain@pklsmart.id',
      password: 'Password123!'
    });
    unassignedInstructorToken = loginOtherInstr.body.data.accessToken;

    const loginTeacher = await request(app).post('/api/v1/auth/login').send({
      identifier: 'guru.test@pklsmart.id',
      password: 'Password123!'
    });
    teacherToken = loginTeacher.body.data.accessToken;

    const loginAdmin = await request(app).post('/api/v1/auth/login').send({
      identifier: 'admin.test@pklsmart.id',
      password: 'Password123!'
    });
    adminToken = loginAdmin.body.data.accessToken;

    // Assign Instructor & Teacher to Student 1 as Admin
    const instrMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${instructorToken}`);
    const teacherMe = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${teacherToken}`);

    const assignRes = await request(app)
      .patch(`/api/v1/students/${student1Id}/assign`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        instructorUserId: instrMe.body.data.id,
        teacherUserId: teacherMe.body.data.id
      });
    expect(assignRes.status).toBe(200);
  });

  it('updates StudentProfile and enforces strict RBAC isolation across students and unassigned supervisors', async () => {
    const updateRes = await request(app)
      .put('/api/v1/profile')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        fullName: 'Nadia Putri Tester',
        nisn: '0089000111',
        className: 'XII PPLG 1',
        expertiseProgram: 'Pengembangan Perangkat Lunak dan Gim',
        schoolName: 'SMK Nusantara Teknologi',
        schoolAddress: 'Jl. Pendidikan No. 45, Bandung',
        companyName: 'PT Sinar Digital Nusantara',
        businessField: 'Pengembangan Sistem Web',
        companyAddress: 'Jl. Asia Afrika No. 88, Bandung',
        companyPhone: '+62 22-420-8899',
        instructorName: 'Instruktur Terdaftar',
        teacherName: 'Guru Pembimbing Test',
        city: 'Bandung',
        pklStartDate: '2026-10-01',
        pklEndDate: '2027-03-31',
        timezone: 'Asia/Jakarta',
        activeWorkdays: [1, 2, 3, 4, 5]
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.completeness.isComplete).toBe(true);
    expect(updateRes.body.data.completeness.percentage).toBe(100);

    // Student 2 CANNOT access Student 1 profile or journals
    const crossStudent = await request(app)
      .get(`/api/v1/profile?studentId=${student1Id}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(crossStudent.status).toBe(403);

    // Unassigned Instructor CANNOT access Student 1
    const unassignedAccess = await request(app)
      .get(`/api/v1/journals?studentId=${student1Id}`)
      .set('Authorization', `Bearer ${unassignedInstructorToken}`);
    expect(unassignedAccess.status).toBe(403);

    // Assigned Instructor & Teacher CAN access Student 1
    const assignedAccess = await request(app)
      .get(`/api/v1/profile?studentId=${student1Id}`)
      .set('Authorization', `Bearer ${instructorToken}`);
    expect(assignedAccess.status).toBe(200);
    expect(assignedAccess.body.data.profile.fullName).toBe('Nadia Putri Tester');

    const teacherAccess = await request(app)
      .get(`/api/v1/profile?studentId=${student1Id}`)
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(teacherAccess.status).toBe(200);
  });

  it('manages Projects, custom WorkTemplates, Holidays, and Calendar month evaluation', async () => {
    const projRes = await request(app)
      .post('/api/v1/projects')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        name: 'Dashboard PKL React',
        description: 'Membangun aplikasi web pelaporan PKL.',
        workUnit: 'Pengembangan Frontend',
        startDate: '2026-12-01'
      });
    expect(projRes.status).toBe(201);
    createdProjectId = projRes.body.data.id;

    const tplRes = await request(app)
      .post('/api/v1/templates')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        name: 'Code Review Mingguan',
        category: 'Koordinasi',
        defaultWorkUnit: 'Pengembangan Frontend',
        promptHint: 'Catat masukan yang diterima saat review kode.'
      });
    expect(tplRes.status).toBe(201);
    createdTemplateId = tplRes.body.data.id;

    // Holiday creation by Admin
    const holRes = await request(app)
      .post('/api/v1/calendar/holidays')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        date: '2026-12-25',
        name: 'Hari Raya Natal',
        type: 'NATIONAL',
        isGlobal: true
      });
    expect(holRes.status).toBe(201);

    const calMonth = await request(app)
      .get('/api/v1/calendar/month?year=2026&month=12')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(calMonth.status).toBe(200);
    const dec25 = calMonth.body.data.days.find((d: { date: string }) => d.date === '2026-12-25');
    expect(dec25.isHoliday).toBe(true);
    expect(dec25.isWorkday).toBe(false);
  });

  it('enforces DailyJournal duplicate date protection, rawNote preservation, completion, approval RBAC, and revision snapshots', async () => {
    // Creating a journal must NOT auto-mark attendance PRESENT
    const createRes = await request(app)
      .post('/api/v1/journals')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-07',
        status: JournalStatus.DRAFT,
        title: 'Membuat Navbar Responsif',
        workUnit: 'Pengembangan Antarmuka',
        activities: [
          {
            title: 'Membuat Navbar Responsif',
            rawNote: 'Hari ini bikin navbar React dan testing layout di browser.',
            workUnit: 'Pengembangan Antarmuka',
            projectId: createdProjectId,
            templateId: createdTemplateId
          }
        ]
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.status).toBe('DRAFT');
    createdJournalId = createRes.body.data.id;
    createdActivityId = createRes.body.data.activities[0].id;

    // Attendance for 2026-12-07 must still be unrecorded (null record)
    const attCheck = await request(app)
      .get('/api/v1/attendance/2026-12-07')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(attCheck.status).toBe(200);
    expect(attCheck.body.data.record).toBeNull();

    // Duplicate date MUST be rejected with 409
    const dupRes = await request(app)
      .post('/api/v1/journals')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-07',
        activities: [{ rawNote: 'Catatan duplikat' }]
      });
    expect(dupRes.status).toBe(409);
    expect(dupRes.body.error.code).toBe('DUPLICATE_JOURNAL_DATE');

    // Auto-save PATCH updates structured implementation while keeping rawNote intact
    const patchRes = await request(app)
      .patch(`/api/v1/journals/${createdJournalId}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        status: JournalStatus.AI_GENERATED,
        title: 'Pengembangan Komponen Navigasi Responsif',
        implementation:
          'Membuat komponen navigasi menggunakan React dan melakukan pengujian tampilan responsif di browser.',
        workResult: 'Komponen navigasi berhasil diuji pada desktop dan mobile.',
        activities: [
          {
            id: createdActivityId,
            title: 'Pengembangan Komponen Navigasi Responsif',
            rawNote: 'Hari ini bikin navbar React dan testing layout di browser.',
            structuredNote:
              'Membuat komponen navigasi menggunakan React dan melakukan pengujian tampilan responsif di browser.',
            workResult: 'Komponen navigasi berhasil diuji pada desktop dan mobile.',
            projectId: createdProjectId
          }
        ]
      });
    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.activities[0].rawNote).toBe(
      'Hari ini bikin navbar React dan testing layout di browser.'
    );

    // Complete journal -> syncs JournalEntry sequenceNumber = 1
    const completeRes = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/complete`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.data.status).toBe('COMPLETED');
    expect(completeRes.body.data.journalEntry.sequenceNumber).toBe(1);

    // Student CANNOT approve their own journal
    const selfApprove = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/approve`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ instructorNote: 'Saya setujui sendiri' });
    expect(selfApprove.status).toBe(403);

    // Assigned Instructor CAN approve
    const instrApprove = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/approve`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ instructorNote: 'Pekerjaan sesuai arahan dan rapi.' });
    expect(instrApprove.status).toBe(200);
    expect(instrApprove.body.data.status).toBe('APPROVED');

    // Revise creates JournalRevision snapshot and reopens journal
    const reviseRes = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/revise`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ reason: 'Menambahkan detail pengujian mobile' });
    expect(reviseRes.status).toBe(200);
    expect(reviseRes.body.data.status).toBe('REVIEW_REQUIRED');
    expect(reviseRes.body.data.revisionCount).toBe(1);
    expect(reviseRes.body.data.revisions.length).toBe(1);

    // Re-complete and re-approve for document export tests
    await request(app)
      .post(`/api/v1/journals/${createdJournalId}/complete`)
      .set('Authorization', `Bearer ${student1Token}`);
    await request(app)
      .post(`/api/v1/journals/${createdJournalId}/approve`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ instructorNote: 'Sudah lengkap.' });
  });

  it('handles explicit Attendance, monthly recap excluding holidays, and supervised correction workflow', async () => {
    const attCreate = await request(app)
      .post('/api/v1/attendance')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-07',
        status: 'ABSENT',
        notes: 'Salah pencet'
      });
    expect(attCreate.status).toBe(201);
    createdAttendanceId = attCreate.body.data.id;

    // Student CANNOT directly PATCH attendance status
    const directPatch = await request(app)
      .patch(`/api/v1/attendance/${createdAttendanceId}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ status: 'PRESENT' });
    expect(directPatch.status).toBe(403);

    // Student submits correction request
    const corrSubmit = await request(app)
      .post('/api/v1/attendance/corrections')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-07',
        requestedStatus: 'PRESENT',
        reason: 'Saya hadir penuh dan telah mengisi jurnal kerja hari tersebut.'
      });
    expect(corrSubmit.status).toBe(201);
    const correctionId = corrSubmit.body.data.id;

    // Assigned instructor approves correction -> updates Attendance and AuditLog
    const corrReview = await request(app)
      .patch(`/api/v1/attendance/corrections/${correctionId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'APPROVED', reviewNote: 'Terkonfirmasi hadir di kantor' });
    expect(corrReview.status).toBe(200);
    expect(corrReview.body.data.status).toBe('APPROVED');

    const summary = await request(app)
      .get('/api/v1/attendance/summary?year=2026&month=12')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(summary.status).toBe(200);
    expect(summary.body.data.present).toBe(1);
    expect(summary.body.data.absent).toBe(0);
    expect(summary.body.data.holiday).toBeGreaterThanOrEqual(1);
  });

  it('runs AI generation with deterministic fallback and mocked IAiProvider without hallucinating', async () => {
    // 1. Deterministic Indonesian NLP fallback
    const detRes = await request(app)
      .post('/api/v1/ai/generate-journal')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        rawNote: 'Hari ini bikin navbar React dan ngetes layout di browser'
      });
    expect(detRes.status).toBe(200);
    expect(detRes.body.data.original_raw_note).toBe(
      'Hari ini bikin navbar React dan ngetes layout di browser'
    );
    expect(detRes.body.data.activity_title).toBeTruthy();
    expect(detRes.body.data.agenda.length).toBeGreaterThanOrEqual(2);
    expect(detRes.body.data.clarification_questions.length).toBeGreaterThan(0);

    // 2. Mocked external IAiProvider via setAiProviderOverride
    const mockProvider: IAiProvider = {
      name: 'mocked-ai-provider',
      async generateJournal(input) {
        return {
          activity_title: 'Pengembangan Komponen Navigasi React',
          work_unit: 'Pengembangan Antarmuka Aplikasi',
          agenda: ['Membuat komponen navigasi React', 'Melakukan pengujian responsif'],
          implementation: `Menyusun implementasi berdasarkan catatan: ${input.rawNote}`,
          work_result: 'Komponen berhasil diuji sesuai catatan.',
          journal_notes: 'Komponen navigasi selesai dibuat dan diuji.',
          missing_information: [],
          clarification_questions: []
        };
      },
      async generateActivityNote() {
        return {
          activity_name: 'Catatan Mocked',
          agenda: '1. Agenda A',
          implementation: 'Pelaksanaan sesuai agenda A',
          work_process: 'Tahap 1: Implementasi fitur.',
          work_result: 'Fitur berjalan sesuai harapan.',
          missing_information: []
        };
      },
      async refineText(text) {
        return { refined_text: `Versi formal: ${text}` };
      }
    };

    setAiProviderOverride(mockProvider);
    const mockRes = await request(app)
      .post('/api/v1/ai/generate-journal')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ rawNote: 'Membuat navigasi web React' });
    expect(mockRes.status).toBe(200);
    expect(mockRes.body.data.provider).toBe('mocked-ai-provider');
    expect(mockRes.body.data.activity_title).toBe('Pengembangan Komponen Navigasi React');
    setAiProviderOverride(null);
  });

  it('validates Attachment upload magic bytes, signed URL access, and Form-5 ActivityNote instructor RBAC', async () => {
    // Spoofed PNG (plain text with .png extension) MUST fail 400
    const spoofRes = await request(app)
      .post('/api/v1/attachments')
      .set('Authorization', `Bearer ${student1Token}`)
      .attach('file', Buffer.from('not-actually-a-png'), {
        filename: 'fake.png',
        contentType: 'image/png'
      });
    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.error.code).toBe('INVALID_FILE_SIGNATURE');

    // Valid PNG upload
    const validRes = await request(app)
      .post('/api/v1/attachments')
      .set('Authorization', `Bearer ${student1Token}`)
      .attach('file', VALID_1X1_PNG, {
        filename: 'bukti-kegiatan.png',
        contentType: 'image/png'
      });
    expect(validRes.status).toBe(201);
    uploadedAttachmentId = validRes.body.data.id;
    uploadedSignedUrl = validRes.body.data.url;
    expect(uploadedSignedUrl).toContain('sig=');

    // Fetch via signed URL without Bearer header
    const fetchFile = await request(app).get(uploadedSignedUrl);
    expect(fetchFile.status).toBe(200);
    expect(fetchFile.headers['content-type']).toContain('image/png');

    // Student CANNOT write instructorNote on ActivityNote
    const forgedNote = await request(app)
      .post('/api/v1/activity-notes')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        activityIds: [createdActivityId],
        instructorNote: 'Disetujui instruktur palsu'
      });
    expect(forgedNote.status).toBe(403);
    expect(forgedNote.body.error.code).toBe('FORBIDDEN_INSTRUCTOR_NOTE');

    // Student creates ActivityNote linked to existing Activity + photo
    const noteRes = await request(app)
      .post('/api/v1/activity-notes')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        activityIds: [createdActivityId],
        attachmentIds: [uploadedAttachmentId]
      });
    expect(noteRes.status).toBe(201);
    createdActivityNoteId = noteRes.body.data.id;
    expect(noteRes.body.data.activityLinks.length).toBe(1);
    expect(noteRes.body.data.instructorNote).toBeNull();

    // Assigned Instructor adds official instructorNote
    const reviewNoteRes = await request(app)
      .patch(`/api/v1/activity-notes/${createdActivityNoteId}`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ instructorNote: 'Implementasi antarmuka sangat baik dan responsif.' });
    expect(reviewNoteRes.status).toBe(200);
    expect(reviewNoteRes.body.data.status).toBe('REVIEWED');
  });

  it('generates valid official DOCX & PDF files for Forms 1–5 (including multi-page >8 journals & photo embedding) without sample PII', async () => {
    // Seed 9 more completed journals so Form-4 spans > 8 rows (multi-page continuation!)
    for (let day = 9; day <= 18; day++) {
      const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
      const j = await request(app)
        .post('/api/v1/journals')
        .set('Authorization', `Bearer ${student1Token}`)
        .send({
          date: dateStr,
          title: `Tugas Harian Hari ke-${day}`,
          workUnit: 'Pengembangan Sistem',
          implementation: `Melaksanakan pekerjaan modul ke-${day} sesuai jadwal PKL.`,
          activities: [
            {
              title: `Tugas Harian Hari ke-${day}`,
              rawNote: `Mengerjakan modul ke-${day} di tempat PKL.`
            }
          ]
        });
      expect(j.status).toBe(201);
      await request(app)
        .post(`/api/v1/journals/${j.body.data.id}/complete`)
        .set('Authorization', `Bearer ${student1Token}`);
    }

    // Preview Form-4
    const previewRes = await request(app)
      .post('/api/v1/documents/preview')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        type: 'DAILY_JOURNAL',
        format: 'DOCX',
        year: 2026,
        month: 12
      });
    expect(previewRes.status).toBe(200);
    expect(previewRes.body.data.canGenerate).toBe(true);
    expect(previewRes.body.data.journalRows.length).toBe(11);

    // 1. Generate DAILY_JOURNAL DOCX (multi-page > 8 entries)
    const genJournalDocx = await request(app)
      .post('/api/v1/documents/generate')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        type: 'DAILY_JOURNAL',
        format: 'DOCX',
        year: 2026,
        month: 12
      });
    expect(genJournalDocx.status).toBe(201);

    const dlJournalDocx = await request(app)
      .get(genJournalDocx.body.data.downloadUrl)
      .set('Authorization', `Bearer ${student1Token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(dlJournalDocx.status).toBe(200);
    const docxBuf = dlJournalDocx.body as Buffer;
    expect(docxBuf.subarray(0, 2).toString()).toBe('PK');

    const zip = await JSZip.loadAsync(docxBuf);
    const docXml = await zip.file('word/document.xml')!.async('string');
    expect(docXml).toContain('Nadia Putri Tester');
    expect(docXml).toContain('Tugas Harian Hari ke-18');
    expect(docXml).toContain('Melaksanakan pekerjaan modul ke-18 sesuai jadwal PKL.');
    // Ensure no unreplaced template placeholders remain in generated XML
    expect(docXml).not.toContain('{{');
    expect(docXml).not.toContain('}}');

    // 2. Generate IDENTITY + ATTENDANCE_FORM + ATTENDANCE_RECAP + ACTIVITY_NOTE DOCX
    for (const docType of [
      'IDENTITY',
      'ATTENDANCE_FORM',
      'ATTENDANCE_RECAP',
      'ACTIVITY_NOTE',
      'COMPLETE_BUNDLE'
    ] as const) {
      const gen = await request(app)
        .post('/api/v1/documents/generate')
        .set('Authorization', `Bearer ${student1Token}`)
        .send({
          type: docType,
          format: 'DOCX',
          year: 2026,
          month: 12
        });
      expect(gen.status).toBe(201);

      const dl = await request(app)
        .get(gen.body.data.downloadUrl)
        .set('Authorization', `Bearer ${student1Token}`)
        .buffer(true)
        .parse((res, cb) => {
          const chunks: Buffer[] = [];
          res.on('data', (c: Buffer) => chunks.push(c));
          res.on('end', () => cb(null, Buffer.concat(chunks)));
        });
      expect(dl.status).toBe(200);
      const buf = dl.body as Buffer;
      expect(buf.subarray(0, 2).toString()).toBe('PK');

      if (docType === 'ACTIVITY_NOTE') {
        const noteZip = await JSZip.loadAsync(buf);
        const mediaFiles = Object.keys(noteZip.files).filter((k) => k.includes('pkl_photo_'));
        expect(mediaFiles.length).toBeGreaterThanOrEqual(1);
        const noteXml = await noteZip.file('word/document.xml')!.async('string');
        expect(noteXml).toContain('Implementasi antarmuka sangat baik dan responsif.');
      }
    }

    // 3. Generate DAILY_JOURNAL PDF via LibreOffice headless
    const genPdf = await request(app)
      .post('/api/v1/documents/generate')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        type: 'DAILY_JOURNAL',
        format: 'PDF',
        year: 2026,
        month: 12
      });
    expect(genPdf.status).toBe(201);

    const dlPdf = await request(app)
      .get(genPdf.body.data.downloadUrl)
      .set('Authorization', `Bearer ${student1Token}`)
      .buffer(true)
      .parse((res, cb) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => cb(null, Buffer.concat(chunks)));
      });
    expect(dlPdf.status).toBe(200);
    const pdfBuf = dlPdf.body as Buffer;
    expect(pdfBuf.subarray(0, 5).toString('ascii')).toBe('%PDF-');

    // Cross-student document download MUST return 403
    const crossDl = await request(app)
      .get(genPdf.body.data.downloadUrl)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(crossDl.status).toBe(403);

    // Dashboard summary check
    const dashRes = await request(app)
      .get('/api/v1/dashboard/summary')
      .set('Authorization', `Bearer ${student1Token}`);
    expect(dashRes.status).toBe(200);
    expect(dashRes.body.data.stats.journalsThisMonth).toBe(11);
  }, 60000);
});
