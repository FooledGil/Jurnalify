export type Role = 'STUDENT' | 'INSTRUCTOR' | 'TEACHER' | 'ADMIN';
export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'SUSPENDED';
export type HolidayType = 'NATIONAL' | 'SCHOOL' | 'COMPANY' | 'SPECIAL';
export type AttendanceStatus =
  | 'PRESENT'
  | 'SICK'
  | 'PERMITTED'
  | 'ABSENT'
  | 'HOLIDAY'
  | 'NON_WORKING_DAY';
export type CorrectionStatus = 'PENDING' | 'APPROVED' | 'REJECTED';
export type JournalStatus =
  | 'EMPTY'
  | 'DRAFT'
  | 'AI_GENERATED'
  | 'REVIEW_REQUIRED'
  | 'COMPLETED'
  | 'APPROVED';
export type ActivityStatus = 'IN_PROGRESS' | 'COMPLETED' | 'NEEDS_FOLLOWUP';
export type ProjectStatus = 'ACTIVE' | 'COMPLETED' | 'ON_HOLD' | 'ARCHIVED';
export type ActivityNoteStatus = 'DRAFT' | 'FINALIZED' | 'REVIEWED';
export type DocumentType =
  | 'IDENTITY'
  | 'ATTENDANCE_FORM'
  | 'ATTENDANCE_RECAP'
  | 'DAILY_JOURNAL'
  | 'ACTIVITY_NOTE'
  | 'COMPLETE_BUNDLE';
export type DocumentFormat = 'DOCX' | 'PDF';
export type DocumentJobStatus = 'PROCESSING' | 'COMPLETED' | 'FAILED';

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  message: string;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface WorkSchedule {
  id?: string;
  studentId?: string;
  activeWorkdays: number[];
  startTime: string | null;
  endTime: string | null;
  specialWorkDates: string[];
  customOffDates: string[];
}

export interface StudentProfile {
  id: string;
  userId: string;
  instructorUserId: string | null;
  teacherUserId: string | null;
  fullName: string;
  gender: 'L' | 'P' | null;
  nisn: string | null;
  className: string | null;
  expertiseProgram: string | null;
  birthPlaceDate: string | null;
  bloodType: string | null;
  schoolName: string | null;
  schoolAddress: string | null;
  studentPhone: string | null;
  parentName: string | null;
  parentAddress: string | null;
  parentPhone: string | null;
  companyName: string | null;
  businessField: string | null;
  companyAddress: string | null;
  companyPhone: string | null;
  companyLeaderName: string | null;
  instructorName: string | null;
  teacherName: string | null;
  city: string | null;
  pklStartDate: string | null;
  pklEndDate: string | null;
  timezone: string;
  workSchedule: WorkSchedule | null;
}

export interface ProfileCompleteness {
  filledCount: number;
  totalCount: number;
  percentage: number;
  isComplete: boolean;
  missingFields: Array<{ key: string; label: string }>;
}

export interface SupervisedStudentOption {
  id: string;
  fullName: string;
  className: string | null;
  schoolName: string | null;
  companyName: string | null;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  username: string | null;
  role: Role;
  status?: AccountStatus;
  avatarUrl?: string | null;
  studentProfile?: StudentProfile | null;
  supervisedStudents?: SupervisedStudentOption[];
}

export interface AttachmentItem {
  id: string;
  studentId: string;
  activityId: string | null;
  activityNoteId: string | null;
  originalName: string;
  sanitizedName: string;
  mimeType: string;
  size: number;
  storageKey: string;
  url: string;
  createdAt: string;
}

export interface ProjectItem {
  id: string;
  studentId: string;
  name: string;
  description: string | null;
  workUnit: string | null;
  startDate: string;
  endDate: string | null;
  status: ProjectStatus;
  formattedStartDate?: string;
  formattedEndDate?: string | null;
  _count?: { activities: number };
  activities?: Array<{
    id: string;
    date: string;
    title: string;
    rawNote: string;
    workResult: string | null;
    status: ActivityStatus;
  }>;
  latestActivity?: {
    id: string;
    date: string;
    formattedDate: string;
    title: string;
    rawNote: string;
    workResult: string | null;
    status: ActivityStatus;
  } | null;
}

export interface WorkTemplateItem {
  id: string;
  studentId: string | null;
  name: string;
  category: string;
  defaultWorkUnit: string | null;
  promptHint: string | null;
  structureHint: string | null;
  isSystem: boolean;
}

export interface ActivityItem {
  id: string;
  studentId: string;
  dailyJournalId: string | null;
  projectId: string | null;
  templateId: string | null;
  date: string;
  formattedDate?: string;
  orderIndex: number;
  title: string;
  rawNote: string;
  workUnit: string | null;
  structuredNote: string | null;
  agenda: string[] | null;
  implementation: string | null;
  workResult: string | null;
  additionalNotes: string | null;
  status: ActivityStatus;
  attachments?: AttachmentItem[];
  project?: { id: string; name: string; status?: ProjectStatus; workUnit?: string | null } | null;
  template?: { id: string; name: string; category?: string } | null;
}

export interface JournalRevisionItem {
  id: string;
  previousStatus: JournalStatus;
  newStatus: JournalStatus;
  reason: string | null;
  createdAt: string;
  revisedBy: { id: string; name: string; role: Role };
}

export interface DailyJournalItem {
  id: string;
  studentId: string;
  date: string;
  formattedDate?: string;
  dayName?: string;
  status: JournalStatus;
  title: string | null;
  summary: string | null;
  workUnit: string | null;
  agenda: string[] | null;
  implementation: string | null;
  workResult: string | null;
  journalNotes: string | null;
  instructorNote: string | null;
  missingInformation: string[] | null;
  approvedBy?: { id: string; name: string; role: Role } | null;
  approvedAt: string | null;
  revisionCount: number;
  activities: ActivityItem[];
  revisions?: JournalRevisionItem[];
  createdAt: string;
  updatedAt: string;
}

export interface JournalByDateResponse {
  date: string;
  formattedDate: string;
  dayName: string;
  calendar: {
    isToday: boolean;
    isPast: boolean;
    isFuture: boolean;
    isWithinPklPeriod: boolean;
    isScheduledWorkday: boolean;
    isHoliday: boolean;
    holidayName: string | null;
    isEffectiveWorkday: boolean;
    scheduleLabel?: string;
  };
  journal: DailyJournalItem | null;
}

export interface AiJournalDraftResponse {
  activity_title: string;
  work_unit: string;
  agenda: string[];
  implementation: string;
  work_result: string;
  journal_notes: string;
  missing_information: string[];
  clarification_questions: string[];
  original_raw_note: string;
  provider: string;
  used_fallback: boolean;
  status_recommendation: JournalStatus;
  disclaimer: string;
}

export interface AiActivityNoteDraftResponse {
  activity_name: string;
  agenda: string;
  implementation: string;
  work_process: string;
  work_result: string;
  missing_information: string[];
  provider: string;
  used_fallback: boolean;
  disclaimer: string;
}

export interface EvaluatedDayStatus {
  date: string;
  formattedDate: string;
  dayName: string;
  isoWeekday: number;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
  isWithinPklPeriod: boolean;
  isHoliday: boolean;
  holiday: { id: string; name: string; type: HolidayType } | null;
  isWorkday: boolean;
  scheduleLabel: string;
  attendanceStatus: AttendanceStatus | null;
  attendanceId: string | null;
  journalStatus: JournalStatus;
  journalId: string | null;
  journalTitle: string | null;
  activityCount: number;
  visualIndicator: 'COMPLETED' | 'DRAFT' | 'MISSING' | 'NON_WORKDAY';
}

export interface CalendarMonthResponse {
  year: number;
  month: number;
  monthName: string;
  timezone: string;
  todayLocal: string;
  pklPeriod: { startDate: string | null; endDate: string | null };
  summary: {
    totalWorkdays: number;
    completedJournals: number;
    draftJournals: number;
    missingPastWorkdayJournals: number;
    incompleteWorkdays: number;
  };
  days: EvaluatedDayStatus[];
}

export interface HolidayItem {
  id: string;
  studentId: string | null;
  date: string;
  formattedDate?: string;
  name: string;
  type: HolidayType;
  description: string | null;
}

export interface AttendanceRecordItem {
  id: string;
  studentId: string;
  date: string;
  formattedDate?: string;
  status: AttendanceStatus;
  notes: string | null;
  recordedAt: string;
  recordedBy?: { id: string; name: string; role: Role };
}

export interface AttendanceSummaryResponse {
  year: number;
  month: number;
  startDate: string;
  endDate: string;
  present: number;
  sick: number;
  permitted: number;
  absent: number;
  holiday: number;
  nonWorkingDay: number;
  unrecordedElapsedWorkdays: number;
  recordedTotalWorkdays: number;
  elapsedWorkdays: number;
  totalWorkdays: number;
  attendancePercentage: number;
  dailyBreakdown: Array<{
    date: string;
    formattedDate: string;
    dayName: string;
    isEffectiveWorkday: boolean;
    isHoliday: boolean;
    holidayName: string | null;
    recorded: boolean;
    attendanceId: string | null;
    status: AttendanceStatus | null;
    notes: string | null;
  }>;
}

export interface AttendanceCorrectionItem {
  id: string;
  studentId: string;
  date: string;
  requestedStatus: AttendanceStatus;
  reason: string;
  status: CorrectionStatus;
  reviewNote: string | null;
  createdAt: string;
  reviewedBy?: { id: string; name: string; role: Role } | null;
  student?: { id: string; fullName: string; className: string | null };
}

export interface ActivityNoteItem {
  id: string;
  studentId: string;
  date: string;
  formattedDate?: string;
  activityName: string;
  agenda: string;
  implementation: string;
  workProcess: string;
  workResult: string | null;
  instructorNote: string | null;
  instructor?: { id: string; name: string; role: Role } | null;
  status: ActivityNoteStatus;
  attachments: AttachmentItem[];
  linkedActivities: ActivityItem[];
}

export interface DocumentTemplateMeta {
  type: DocumentType;
  code: string;
  name: string;
  description: string;
  formats: DocumentFormat[];
}

export interface DocumentPreviewResponse {
  template: DocumentTemplateMeta;
  period: {
    startDate: string;
    endDate: string;
    yearLabel: string;
    periodLabel: string;
  };
  warnings: string[];
  readinessErrors: string[];
  canGenerate: boolean;
  identity: Record<string, string | null | undefined>;
  attendanceDays: Array<{ date: string; shortDate: string }>;
  attendanceRecap: {
    present: number;
    sick: number;
    permitted: number;
    absent: number;
    totalWorkdays: number;
    attendancePercentage: number;
    instructorRecapNote: string | null;
  };
  journalRows: Array<{
    sequenceNumber: number;
    dayName: string;
    date: string;
    formattedDate: string;
    workUnit: string;
    activityNote: string;
    instructorComment?: string | null;
  }>;
  activityNotes: Array<{
    date: string;
    formattedDate: string;
    activityName: string;
    agenda: string;
    implementation: string;
    workProcess: string;
    workResult: string | null;
    instructorNote: string | null;
    photoCount: number;
  }>;
}

export interface GeneratedDocumentItem {
  id: string;
  type: DocumentType;
  format: DocumentFormat;
  status: DocumentJobStatus;
  title: string;
  fileName: string | null;
  fileSize: number | null;
  errorMessage: string | null;
  downloadUrl: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface DashboardSummaryResponse {
  studentId: string;
  studentName: string;
  greeting: string;
  todayLocal: string;
  formattedToday: string;
  dayName: string;
  timezone: string;
  scheduleStatus: {
    isWorkday: boolean;
    isHoliday: boolean;
    holidayName: string | null;
    isWithinPklPeriod: boolean;
    scheduleLabel: string;
    workHours: { startTime: string; endTime: string };
  };
  notifications: {
    pendingCount: number;
    missingWorkdayCount: number;
    draftCount: number;
    todayNeedsJournal: boolean;
    missingDates: Array<{ date: string; formattedDate: string }>;
    draftDates: Array<{ date: string; formattedDate: string; status: JournalStatus }>;
    hasTodayJournalCompleted: boolean;
  };
  stats: {
    journalsThisMonth: number;
    pendingJournals: number;
    attendancePercentage: number;
    totalActivitiesRecorded: number;
  };
  todayJournal: DailyJournalItem | null;
  profileCompleteness: ProfileCompleteness;
  supervisionOverview: {
    totalAssignedStudents: number;
    pendingJournalApprovals: number;
    pendingAttendanceCorrections: number;
  } | null;
}

export interface RecentActivityCardItem {
  id: string;
  date: string;
  formattedDate: string;
  dayName: string;
  title: string;
  summary: string;
  workUnit: string | null;
  status: JournalStatus;
  activityCount: number;
}
