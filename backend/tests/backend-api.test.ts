import fs from 'fs';
import path from 'path';
import { JournalStatus } from '@prisma/client';
import { DOMParser } from '@xmldom/xmldom';
import JSZip from 'jszip';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { closeDatabase, initDatabase } from '../src/config/database';
import { env, resolveBackendPath } from '../src/config/env';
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

let createdJournalId = '';
let createdAttendanceId = '';
let createdProjectId = '';
let createdTemplateId = '';
let uploadedAttachmentId = '';
let uploadedSignedUrl = '';
let createdActivityId = '';

describe('Jurnal PKL Smart Backend — Student Self-Service & DOCX Integration Suite', () => {
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    await initDatabase({ inMemory: true });
    await ensureSystemTemplatesExist();
    app = createApp();
  });

  afterAll(async () => {
    setAiProviderOverride(null);
    await closeDatabase();
    if (student1Id) {
      const storageRoot = resolveBackendPath(env.STORAGE_ROOT_DIR);
      fs.rmSync(path.join(storageRoot, 'attachments', student1Id), { recursive: true, force: true });
      fs.rmSync(path.join(storageRoot, 'documents', student1Id), { recursive: true, force: true });
    }
  });

  it('registers students (forcing STUDENT role), rotates HttpOnly refresh cookies, and revokes reused tokens', async () => {
    // Reject unauthenticated access
    const unauth = await request(app).get('/api/v1/profile');
    expect(unauth.status).toBe(401);

    // Even if client attempts to pass ADMIN/INSTRUCTOR role, self-registration enforces STUDENT
    const reg1 = await request(app).post('/api/v1/auth/register').send({
      name: 'Nadia Tester',
      email: 'nadia.test@pklsmart.id',
      username: 'nadia.test',
      password: 'Password123!',
      role: 'ADMIN'
    });
    expect(reg1.status).toBe(201);
    expect(reg1.body.success).toBe(true);
    expect(reg1.body.data.user.role).toBe('STUDENT');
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

    // Register Student 2 (only used to verify cross-student isolation)
    const reg2 = await request(app).post('/api/v1/auth/register').send({
      name: 'Bima Tester',
      email: 'bima.test@pklsmart.id',
      password: 'Password123!'
    });
    expect(reg2.status).toBe(201);
    expect(reg2.body.data.user.role).toBe('STUDENT');
    student2Token = reg2.body.data.accessToken;
  });

  it('updates StudentProfile and enforces strict isolation across student accounts', async () => {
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
        instructorName: 'Hendra Saputra, S.Kom.',
        teacherName: 'Dra. Ratna Sari, M.Pd.',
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

    const crossJournal = await request(app)
      .get(`/api/v1/journals?studentId=${student1Id}`)
      .set('Authorization', `Bearer ${student2Token}`);
    expect(crossJournal.status).toBe(403);
  });

  it('manages Projects, custom WorkTemplates, student-defined Holidays, and Calendar evaluation', async () => {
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

    // Student adds holiday directly to their own PKL calendar
    const holRes = await request(app)
      .post('/api/v1/calendar/holidays')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-25',
        name: 'Hari Raya Natal',
        type: 'NATIONAL'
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

  it('enforces DailyJournal duplicate date protection, rawNote preservation, completion, and revision snapshots', async () => {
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

    // Student CANNOT approve their own journal via supervisor endpoint
    const selfApprove = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/approve`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ instructorNote: 'Saya setujui sendiri' });
    expect(selfApprove.status).toBe(403);

    // Revise creates JournalRevision snapshot and reopens journal for student edits
    const reviseRes = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/revise`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ reason: 'Menambahkan detail pengujian mobile' });
    expect(reviseRes.status).toBe(200);
    expect(reviseRes.body.data.status).toBe('REVIEW_REQUIRED');
    expect(reviseRes.body.data.revisionCount).toBe(1);
    expect(reviseRes.body.data.revisions.length).toBe(1);

    // Re-complete for document export tests
    const recompleteRes = await request(app)
      .post(`/api/v1/journals/${createdJournalId}/complete`)
      .set('Authorization', `Bearer ${student1Token}`);
    expect(recompleteRes.status).toBe(200);
    expect(recompleteRes.body.data.status).toBe('COMPLETED');
  });

  it('handles direct student Attendance CRUD, upsert, future-date guard, cross-student isolation, and monthly recap', async () => {
    const futureRes = await request(app)
      .post('/api/v1/attendance')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2099-01-01',
        status: 'PRESENT'
      });
    expect(futureRes.status).toBe(400);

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

    // Student can directly PATCH their own attendance status
    const directPatch = await request(app)
      .patch(`/api/v1/attendance/${createdAttendanceId}`)
      .set('Authorization', `Bearer ${student1Token}`)
      .send({ status: 'PRESENT', notes: 'Hadir penuh' });
    expect(directPatch.status).toBe(200);
    expect(directPatch.body.data.status).toBe('PRESENT');

    // Cross-student PATCH MUST fail 403
    const crossPatch = await request(app)
      .patch(`/api/v1/attendance/${createdAttendanceId}`)
      .set('Authorization', `Bearer ${student2Token}`)
      .send({ status: 'ABSENT' });
    expect(crossPatch.status).toBe(403);

    // Direct POST upsert on same date updates existing record cleanly
    const attUpsert = await request(app)
      .post('/api/v1/attendance')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        date: '2026-12-07',
        status: 'PRESENT',
        notes: 'Terkonfirmasi hadir'
      });
    expect(attUpsert.status).toBe(201);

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

    // Student creates ActivityNote linked to existing Activity + photo (instructorNote stays null/blank)
    const noteRes = await request(app)
      .post('/api/v1/activity-notes')
      .set('Authorization', `Bearer ${student1Token}`)
      .send({
        activityIds: [createdActivityId],
        attachmentIds: [uploadedAttachmentId]
      });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.data.activityLinks.length).toBe(1);
    expect(noteRes.body.data.instructorNote).toBeNull();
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

    // Verify Form-4 puts student description in Col 2 (Unit Kerja/Pekerjaan) and leaves Col 3 (Catatan*) strictly blank,
    // and ensure no <w:sdt> remains inside any <w:p> containing <w:sectPr> (which leaks signatures onto a blank page)
    const parsedJournalDoc = new DOMParser().parseFromString(docXml, 'application/xml');
    const jTables = Array.from(parsedJournalDoc.getElementsByTagName('w:tbl'));
    expect(jTables.length).toBeGreaterThanOrEqual(2);
    let checkedDataRows = 0;
    for (const tbl of jTables) {
      const trs = Array.from(tbl.childNodes).filter((n) => n.nodeType === 1 && n.nodeName === 'w:tr');
      for (const tr of trs.slice(1)) {
        const tcs = Array.from(tr.childNodes).filter((n) => n.nodeType === 1 && n.nodeName === 'w:tc');
        if (tcs.length < 4) continue;
        const seqTxt = (tcs[0].textContent || '').trim();
        if (seqTxt.length > 0) {
          checkedDataRows++;
          expect((tcs[2].textContent || '').trim().length).toBeGreaterThan(0);
          expect((tcs[3].textContent || '').trim()).toBe('');
        }
      }
    }
    expect(checkedDataRows).toBe(11);

    const journalParagraphs = Array.from(parsedJournalDoc.getElementsByTagName('w:p'));
    for (const p of journalParagraphs) {
      if (p.getElementsByTagName('w:sectPr').length > 0) {
        expect(p.getElementsByTagName('w:sdt').length).toBe(0);
      }
    }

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

      if (docType === 'ATTENDANCE_RECAP') {
        const recapZip = await JSZip.loadAsync(buf);
        const recapXml = await recapZip.file('word/document.xml')!.async('string');
        expect(recapXml).toContain('Keterangan');
        expect(recapXml).not.toContain('Keterngan');
        expect(recapXml).not.toContain('hari kerja hari kerja');
        expect(recapXml).not.toContain('Klik untuk mengisi');
        const parsedRecap = new DOMParser().parseFromString(recapXml, 'application/xml');
        for (const p of Array.from(parsedRecap.getElementsByTagName('w:p'))) {
          if (p.getElementsByTagName('w:sectPr').length > 0) {
            expect(p.getElementsByTagName('w:sdt').length).toBe(0);
          }
        }
      }

      if (docType === 'ACTIVITY_NOTE') {
        const noteZip = await JSZip.loadAsync(buf);
        const mediaFiles = Object.keys(noteZip.files).filter((k) => k.includes('pkl_photo_'));
        expect(mediaFiles.length).toBeGreaterThanOrEqual(1);
        const noteXml = await noteZip.file('word/document.xml')!.async('string');
        expect(noteXml).not.toContain('(Diisi oleh instruktur dunia kerja)');
        expect(noteXml).not.toContain('Jika ada');
        expect(noteXml).toContain('Pelaksanaan Kegiatan');
        expect(noteXml).not.toContain('Pelakasanan');
        expect(noteXml).not.toContain('Keraja');

        // Verify the uploaded image lives specifically inside Form-5 Section C (Pelaksanaan Kegiatan) box,
        // NOT inside Agenda Kegiatan box or FORM-5 badge box, and Box D (Catatan Instruktur) is strictly empty!
        const parsedNoteDoc = new DOMParser().parseFromString(noteXml, 'application/xml');
        const noteBody = parsedNoteDoc.getElementsByTagName('w:body')[0];
        const children = Array.from(noteBody.childNodes).filter(
          (
            n
          ): n is typeof n & {
            getElementsByTagName: (name: string) => ArrayLike<{ textContent: string | null }>;
          } => n.nodeType === 1
        );
        const pelaksanaanHeadingIdx = children.findIndex((c) =>
          (c.textContent || '').includes('Pelaksanaan Kegiatan')
        );
        expect(pelaksanaanHeadingIdx).toBeGreaterThan(-1);
        const pelaksanaanBoxNode = children[pelaksanaanHeadingIdx + 1];
        expect(pelaksanaanBoxNode.getElementsByTagName('a:blip').length).toBeGreaterThanOrEqual(1);

        const agendaHeadingIdx = children.findIndex((c) =>
          (c.textContent || '').includes('Agenda Kegiatan')
        );
        const agendaBoxNode = children[agendaHeadingIdx + 1];
        expect(agendaBoxNode.getElementsByTagName('a:blip').length).toBe(0);

        const catatanHeadingIdx = children.findIndex((c) =>
          (c.textContent || '').includes('Catatan Instruktur')
        );
        expect(catatanHeadingIdx).toBeGreaterThan(-1);
        const catatanBoxNode = children[catatanHeadingIdx + 1];
        // Check visible <w:t> text inside Box D (ignoring <wp:posOffset> coordinate text nodes)
        const catatanWtText = Array.from(catatanBoxNode.getElementsByTagName('w:t'))
          .map((t) => (t.textContent || '').trim())
          .join('');
        expect(catatanWtText).toBe('');

        // Final body child should be w:sectPr (or no dangling blank w:p after last w:sectPr)
        expect(children[children.length - 1].nodeName).toBe('w:sectPr');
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

  it('supports complete Form-1 profile + custom mid-month pklStartDate & custom workdays at registration', async () => {
    const fullReg = await request(app).post('/api/v1/auth/register').send({
      name: 'Rani Maulana',
      email: 'rani.full@pklsmart.id',
      password: 'Password123!',
      gender: 'P',
      nisn: '0089555666',
      className: 'XII RPL 2',
      expertiseProgram: 'Rekayasa Perangkat Lunak',
      birthPlaceDate: 'Bandung, 10 Mei 2009',
      bloodType: 'A',
      schoolName: 'SMK Merdeka Karya',
      schoolAddress: 'Jl. Merdeka No. 10, Bandung',
      studentPhone: '+62 812-0000-1111',
      parentName: 'Heri Maulana',
      parentAddress: 'Jl. Mawar No. 5, Bandung',
      parentPhone: '+62 813-0000-2222',
      companyName: 'CV Kreatif Digital',
      businessField: 'Pengembangan Web & Mobile',
      companyAddress: 'Jl. Dago No. 25, Bandung',
      companyPhone: '+62 22-555-7788',
      companyLeaderName: 'Dian Pramana',
      instructorName: 'Rizky Pratama, S.T.',
      teacherName: 'Siti Aminah, S.Pd.',
      city: 'Bandung',
      pklStartDate: '2026-12-10',
      pklEndDate: '2027-03-31',
      activeWorkdays: [2, 3, 4, 5, 6], // Tue-Sat schedule!
      startTime: '08:30',
      endTime: '17:00',
      timezone: 'Asia/Jakarta'
    });
    expect(fullReg.status).toBe(201);
    const tok = fullReg.body.data.accessToken as string;

    // Immediately 100% complete profile without visiting /profil first
    const profRes = await request(app)
      .get('/api/v1/profile')
      .set('Authorization', `Bearer ${tok}`);
    expect(profRes.status).toBe(200);
    expect(profRes.body.data.completeness.percentage).toBe(100);
    expect(profRes.body.data.completeness.isComplete).toBe(true);
    expect(profRes.body.data.profile.pklStartDate).toBe('2026-12-10');
    expect(profRes.body.data.profile.workSchedule.activeWorkdays).toEqual([2, 3, 4, 5, 6]);

    // Preview Form-2 Attendance: starts at 2026-12-10 (NOT Dec 1!) and skips Mondays
    const attPreview = await request(app)
      .post('/api/v1/documents/preview')
      .set('Authorization', `Bearer ${tok}`)
      .send({
        type: 'ATTENDANCE_FORM',
        format: 'DOCX',
        year: 2026,
        month: 12
      });
    expect(attPreview.status).toBe(200);
    const days: Array<{ date: string; shortDate: string }> = attPreview.body.data.attendanceDays;
    expect(days.length).toBeGreaterThan(0);
    expect(days[0].date).toBe('2026-12-10'); // First PKL day chosen during registration!
    expect(days.some((d) => d.date < '2026-12-10')).toBe(false);
    expect(days.some((d) => d.date === '2026-12-14')).toBe(false); // Monday is off in Tue-Sat schedule!
    expect(days.some((d) => d.date === '2026-12-12')).toBe(true); // Saturday IS active in Tue-Sat schedule!
  });
});
