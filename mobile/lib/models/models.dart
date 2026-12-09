class PaginatedMeta {
  const PaginatedMeta({
    required this.page,
    required this.limit,
    required this.total,
    required this.totalPages,
  });

  final int page;
  final int limit;
  final int total;
  final int totalPages;

  factory PaginatedMeta.fromJson(Map<String, dynamic>? json) {
    final map = json ?? const <String, dynamic>{};
    return PaginatedMeta(
      page: (map['page'] as num?)?.toInt() ?? 1,
      limit: (map['limit'] as num?)?.toInt() ?? 20,
      total: (map['total'] as num?)?.toInt() ?? 0,
      totalPages: (map['totalPages'] as num?)?.toInt() ?? 1,
    );
  }
}

class PaginatedList<T> {
  const PaginatedList({required this.items, required this.meta});

  final List<T> items;
  final PaginatedMeta meta;
}

class WorkSchedule {
  const WorkSchedule({
    this.id,
    this.studentProfileId,
    required this.activeWorkdays,
    this.startTime,
    this.endTime,
    this.specialWorkDates = const [],
    this.customOffDates = const [],
  });

  final String? id;
  final String? studentProfileId;
  final List<int> activeWorkdays;
  final String? startTime;
  final String? endTime;
  final List<String> specialWorkDates;
  final List<String> customOffDates;

  factory WorkSchedule.fromJson(Map<String, dynamic> json) {
    final daysRaw = json['activeWorkdays'];
    final workdays = daysRaw is List
        ? daysRaw.map((e) => (e as num).toInt()).toList()
        : <int>[1, 2, 3, 4, 5];

    return WorkSchedule(
      id: json['id']?.toString(),
      studentProfileId: json['studentProfileId']?.toString(),
      activeWorkdays: workdays.isEmpty ? [1, 2, 3, 4, 5] : workdays,
      startTime: json['startTime']?.toString(),
      endTime: json['endTime']?.toString(),
      specialWorkDates: _asStringList(json['specialWorkDates']),
      customOffDates: _asStringList(json['customOffDates']),
    );
  }
}

class StudentProfile {
  const StudentProfile({
    required this.id,
    this.userId,
    required this.fullName,
    this.gender,
    this.nisn,
    this.className,
    this.expertiseProgram,
    this.birthPlaceDate,
    this.bloodType,
    this.schoolName,
    this.schoolAddress,
    this.studentPhone,
    this.parentName,
    this.parentAddress,
    this.parentPhone,
    this.companyName,
    this.businessField,
    this.companyAddress,
    this.companyPhone,
    this.companyLeaderName,
    this.instructorName,
    this.teacherName,
    this.city,
    this.pklStartDate,
    this.pklEndDate,
    this.timezone = 'Asia/Jakarta',
    this.workSchedule,
  });

  final String id;
  final String? userId;
  final String fullName;
  final String? gender;
  final String? nisn;
  final String? className;
  final String? expertiseProgram;
  final String? birthPlaceDate;
  final String? bloodType;
  final String? schoolName;
  final String? schoolAddress;
  final String? studentPhone;
  final String? parentName;
  final String? parentAddress;
  final String? parentPhone;
  final String? companyName;
  final String? businessField;
  final String? companyAddress;
  final String? companyPhone;
  final String? companyLeaderName;
  final String? instructorName;
  final String? teacherName;
  final String? city;
  final String? pklStartDate;
  final String? pklEndDate;
  final String timezone;
  final WorkSchedule? workSchedule;

  factory StudentProfile.fromJson(Map<String, dynamic> json) {
    final sched = json['workSchedule'];
    return StudentProfile(
      id: json['id']?.toString() ?? '',
      userId: json['userId']?.toString(),
      fullName: json['fullName']?.toString() ?? '',
      gender: json['gender']?.toString(),
      nisn: json['nisn']?.toString(),
      className: json['className']?.toString(),
      expertiseProgram: json['expertiseProgram']?.toString(),
      birthPlaceDate: json['birthPlaceDate']?.toString(),
      bloodType: json['bloodType']?.toString(),
      schoolName: json['schoolName']?.toString(),
      schoolAddress: json['schoolAddress']?.toString(),
      studentPhone: json['studentPhone']?.toString(),
      parentName: json['parentName']?.toString(),
      parentAddress: json['parentAddress']?.toString(),
      parentPhone: json['parentPhone']?.toString(),
      companyName: json['companyName']?.toString(),
      businessField: json['businessField']?.toString(),
      companyAddress: json['companyAddress']?.toString(),
      companyPhone: json['companyPhone']?.toString(),
      companyLeaderName: json['companyLeaderName']?.toString(),
      instructorName: json['instructorName']?.toString(),
      teacherName: json['teacherName']?.toString(),
      city: json['city']?.toString(),
      pklStartDate: json['pklStartDate']?.toString(),
      pklEndDate: json['pklEndDate']?.toString(),
      timezone: json['timezone']?.toString() ?? 'Asia/Jakarta',
      workSchedule: sched is Map<String, dynamic>
          ? WorkSchedule.fromJson(sched)
          : null,
    );
  }
}

class AuthUser {
  const AuthUser({
    required this.id,
    required this.name,
    required this.email,
    this.username,
    required this.role,
    this.avatarUrl,
    this.studentProfile,
  });

  final String id;
  final String name;
  final String email;
  final String? username;
  final String role;
  final String? avatarUrl;
  final StudentProfile? studentProfile;

  factory AuthUser.fromJson(Map<String, dynamic> json) {
    final profileJson = json['studentProfile'];
    return AuthUser(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      username: json['username']?.toString(),
      role: json['role']?.toString() ?? 'STUDENT',
      avatarUrl: json['avatarUrl']?.toString(),
      studentProfile: profileJson is Map<String, dynamic>
          ? StudentProfile.fromJson(profileJson)
          : null,
    );
  }
}

class MissingFieldItem {
  const MissingFieldItem({required this.key, required this.label});

  final String key;
  final String label;

  factory MissingFieldItem.fromJson(Map<String, dynamic> json) {
    return MissingFieldItem(
      key: json['key']?.toString() ?? '',
      label: json['label']?.toString() ?? '',
    );
  }
}

class ProfileCompleteness {
  const ProfileCompleteness({
    required this.filledCount,
    required this.totalCount,
    required this.percentage,
    required this.isComplete,
    this.missingFields = const [],
  });

  final int filledCount;
  final int totalCount;
  final int percentage;
  final bool isComplete;
  final List<MissingFieldItem> missingFields;

  factory ProfileCompleteness.fromJson(Map<String, dynamic> json) {
    final missing = json['missingFields'];
    return ProfileCompleteness(
      filledCount: (json['filledCount'] as num?)?.toInt() ?? 0,
      totalCount: (json['totalCount'] as num?)?.toInt() ?? 14,
      percentage: (json['percentage'] as num?)?.toInt() ?? 0,
      isComplete: json['isComplete'] == true,
      missingFields: missing is List
          ? missing
              .whereType<Map<String, dynamic>>()
              .map(MissingFieldItem.fromJson)
              .toList()
          : const [],
    );
  }
}

class ProfileResponse {
  const ProfileResponse({required this.profile, required this.completeness});

  final StudentProfile profile;
  final ProfileCompleteness completeness;

  factory ProfileResponse.fromJson(Map<String, dynamic> json) {
    return ProfileResponse(
      profile: StudentProfile.fromJson(
        (json['profile'] as Map<String, dynamic>?) ?? const {},
      ),
      completeness: ProfileCompleteness.fromJson(
        (json['completeness'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}

class AttachmentItem {
  const AttachmentItem({
    required this.id,
    required this.originalName,
    this.sanitizedName,
    required this.mimeType,
    this.sizeBytes = 0,
    this.fileUrl,
    this.createdAt,
  });

  final String id;
  final String originalName;
  final String? sanitizedName;
  final String mimeType;
  final int sizeBytes;
  final String? fileUrl;
  final String? createdAt;

  bool get isImage => mimeType.startsWith('image/');

  factory AttachmentItem.fromJson(Map<String, dynamic> json) {
    return AttachmentItem(
      id: json['id']?.toString() ?? '',
      originalName: json['originalName']?.toString() ?? 'lampiran',
      sanitizedName: json['sanitizedName']?.toString(),
      mimeType: json['mimeType']?.toString() ?? 'application/octet-stream',
      sizeBytes: (json['sizeBytes'] as num?)?.toInt() ?? 0,
      fileUrl: json['fileUrl']?.toString(),
      createdAt: json['createdAt']?.toString(),
    );
  }
}

class ProjectSummaryRef {
  const ProjectSummaryRef({required this.id, required this.name, this.workUnit});

  final String id;
  final String name;
  final String? workUnit;

  factory ProjectSummaryRef.fromJson(Map<String, dynamic> json) {
    return ProjectSummaryRef(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      workUnit: json['workUnit']?.toString(),
    );
  }
}

class LatestActivityRef {
  const LatestActivityRef({
    required this.id,
    required this.date,
    this.formattedDate,
    required this.title,
    required this.rawNote,
    this.workResult,
  });

  final String id;
  final String date;
  final String? formattedDate;
  final String title;
  final String rawNote;
  final String? workResult;

  factory LatestActivityRef.fromJson(Map<String, dynamic> json) {
    return LatestActivityRef(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString(),
      title: json['title']?.toString() ?? '',
      rawNote: json['rawNote']?.toString() ?? '',
      workResult: json['workResult']?.toString(),
    );
  }
}

class ProjectItem {
  const ProjectItem({
    required this.id,
    required this.name,
    this.description,
    this.workUnit,
    required this.startDate,
    this.formattedStartDate,
    this.endDate,
    this.formattedEndDate,
    required this.status,
    this.activityCount = 0,
    this.latestActivity,
  });

  final String id;
  final String name;
  final String? description;
  final String? workUnit;
  final String startDate;
  final String? formattedStartDate;
  final String? endDate;
  final String? formattedEndDate;
  final String status; // ACTIVE, COMPLETED, ARCHIVED
  final int activityCount;
  final LatestActivityRef? latestActivity;

  factory ProjectItem.fromJson(Map<String, dynamic> json) {
    final countMap = json['_count'];
    final latest = json['latestActivity'];
    return ProjectItem(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString(),
      workUnit: json['workUnit']?.toString(),
      startDate: json['startDate']?.toString() ?? '',
      formattedStartDate: json['formattedStartDate']?.toString(),
      endDate: json['endDate']?.toString(),
      formattedEndDate: json['formattedEndDate']?.toString(),
      status: json['status']?.toString() ?? 'ACTIVE',
      activityCount: countMap is Map<String, dynamic>
          ? (countMap['activities'] as num?)?.toInt() ?? 0
          : 0,
      latestActivity: latest is Map<String, dynamic>
          ? LatestActivityRef.fromJson(latest)
          : null,
    );
  }
}

class WorkTemplateItem {
  const WorkTemplateItem({
    required this.id,
    required this.name,
    required this.category,
    this.defaultWorkUnit,
    this.promptHint,
    this.structureHint,
    this.isSystem = false,
  });

  final String id;
  final String name;
  final String category;
  final String? defaultWorkUnit;
  final String? promptHint;
  final String? structureHint;
  final bool isSystem;

  factory WorkTemplateItem.fromJson(Map<String, dynamic> json) {
    return WorkTemplateItem(
      id: json['id']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      category: json['category']?.toString() ?? 'Lainnya',
      defaultWorkUnit: json['defaultWorkUnit']?.toString(),
      promptHint: json['promptHint']?.toString(),
      structureHint: json['structureHint']?.toString(),
      isSystem: json['isSystem'] == true,
    );
  }
}

class ActivityItem {
  const ActivityItem({
    required this.id,
    this.studentId,
    this.dailyJournalId,
    required this.date,
    required this.title,
    required this.rawNote,
    this.workUnit,
    this.structuredNote,
    this.agenda = const [],
    this.implementation,
    this.workResult,
    this.additionalNotes,
    this.projectId,
    this.templateId,
    this.project,
    this.attachments = const [],
  });

  final String id;
  final String? studentId;
  final String? dailyJournalId;
  final String date;
  final String title;
  final String rawNote;
  final String? workUnit;
  final String? structuredNote;
  final List<String> agenda;
  final String? implementation;
  final String? workResult;
  final String? additionalNotes;
  final String? projectId;
  final String? templateId;
  final ProjectSummaryRef? project;
  final List<AttachmentItem> attachments;

  factory ActivityItem.fromJson(Map<String, dynamic> json) {
    final atts = json['attachments'];
    final proj = json['project'];
    return ActivityItem(
      id: json['id']?.toString() ?? '',
      studentId: json['studentId']?.toString(),
      dailyJournalId: json['dailyJournalId']?.toString(),
      date: json['date']?.toString() ?? '',
      title: json['title']?.toString() ?? '',
      rawNote: json['rawNote']?.toString() ?? '',
      workUnit: json['workUnit']?.toString(),
      structuredNote: json['structuredNote']?.toString(),
      agenda: _asStringList(json['agenda']),
      implementation: json['implementation']?.toString(),
      workResult: json['workResult']?.toString(),
      additionalNotes: json['additionalNotes']?.toString(),
      projectId: json['projectId']?.toString(),
      templateId: json['templateId']?.toString(),
      project: proj is Map<String, dynamic>
          ? ProjectSummaryRef.fromJson(proj)
          : null,
      attachments: atts is List
          ? atts
              .whereType<Map<String, dynamic>>()
              .map(AttachmentItem.fromJson)
              .toList()
          : const [],
    );
  }
}

class DailyJournalItem {
  const DailyJournalItem({
    required this.id,
    required this.date,
    this.formattedDate,
    this.title,
    this.workUnit,
    this.agenda = const [],
    this.implementation,
    this.workResult,
    this.journalNotes,
    this.summary,
    required this.status,
    this.activities = const [],
    this.updatedAt,
  });

  final String id;
  final String date;
  final String? formattedDate;
  final String? title;
  final String? workUnit;
  final List<String> agenda;
  final String? implementation;
  final String? workResult;
  final String? journalNotes;
  final String? summary;
  final String status; // EMPTY, DRAFT, AI_GENERATED, REVIEW_REQUIRED, COMPLETED, APPROVED
  final List<ActivityItem> activities;
  final String? updatedAt;

  factory DailyJournalItem.fromJson(Map<String, dynamic> json) {
    final acts = json['activities'];
    return DailyJournalItem(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString(),
      title: json['title']?.toString(),
      workUnit: json['workUnit']?.toString(),
      agenda: _asStringList(json['agenda']),
      implementation: json['implementation']?.toString(),
      workResult: json['workResult']?.toString(),
      journalNotes: json['journalNotes']?.toString(),
      summary: json['summary']?.toString(),
      status: json['status']?.toString() ?? 'EMPTY',
      activities: acts is List
          ? acts
              .whereType<Map<String, dynamic>>()
              .map(ActivityItem.fromJson)
              .toList()
          : const [],
      updatedAt: json['updatedAt']?.toString(),
    );
  }
}

class JournalByDateResponse {
  const JournalByDateResponse({
    required this.date,
    required this.formattedDate,
    required this.isWorkday,
    required this.isHoliday,
    required this.isWithinPklPeriod,
    required this.scheduleLabel,
    this.holidayName,
    this.journal,
  });

  final String date;
  final String formattedDate;
  final bool isWorkday;
  final bool isHoliday;
  final bool isWithinPklPeriod;
  final String scheduleLabel;
  final String? holidayName;
  final DailyJournalItem? journal;

  factory JournalByDateResponse.fromJson(Map<String, dynamic> json) {
    final holiday = json['holiday'];
    final journalJson = json['journal'];
    return JournalByDateResponse(
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
      isWorkday: json['isWorkday'] == true,
      isHoliday: json['isHoliday'] == true,
      isWithinPklPeriod: json['isWithinPklPeriod'] != false,
      scheduleLabel: json['scheduleLabel']?.toString() ?? 'Hari Kerja PKL',
      holidayName: holiday is Map<String, dynamic>
          ? holiday['name']?.toString()
          : json['holidayName']?.toString(),
      journal: journalJson is Map<String, dynamic>
          ? DailyJournalItem.fromJson(journalJson)
          : null,
    );
  }
}

class HolidayItem {
  const HolidayItem({
    required this.id,
    required this.date,
    this.formattedDate,
    required this.name,
    required this.type,
    this.isGlobal = false,
  });

  final String id;
  final String date;
  final String? formattedDate;
  final String name;
  final String type; // NATIONAL, SCHOOL, COMPANY
  final bool isGlobal;

  factory HolidayItem.fromJson(Map<String, dynamic> json) {
    return HolidayItem(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString(),
      name: json['name']?.toString() ?? '',
      type: json['type']?.toString() ?? 'COMPANY',
      isGlobal: json['isGlobal'] == true,
    );
  }
}

class EvaluatedDayStatus {
  const EvaluatedDayStatus({
    required this.date,
    required this.formattedDate,
    required this.dayName,
    required this.isoWeekday,
    required this.isToday,
    required this.isPast,
    required this.isFuture,
    required this.isWithinPklPeriod,
    required this.isHoliday,
    this.holiday,
    required this.isWorkday,
    required this.scheduleLabel,
    this.attendanceStatus,
    this.attendanceId,
    required this.journalStatus,
    this.journalId,
    this.journalTitle,
    this.activityCount = 0,
    required this.visualIndicator,
  });

  final String date;
  final String formattedDate;
  final String dayName;
  final int isoWeekday;
  final bool isToday;
  final bool isPast;
  final bool isFuture;
  final bool isWithinPklPeriod;
  final bool isHoliday;
  final HolidayItem? holiday;
  final bool isWorkday;
  final String scheduleLabel;
  final String? attendanceStatus;
  final String? attendanceId;
  final String journalStatus;
  final String? journalId;
  final String? journalTitle;
  final int activityCount;
  final String visualIndicator; // COMPLETED, DRAFT, MISSING, NON_WORKDAY

  factory EvaluatedDayStatus.fromJson(Map<String, dynamic> json) {
    final hol = json['holiday'];
    return EvaluatedDayStatus(
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
      dayName: json['dayName']?.toString() ?? '',
      isoWeekday: (json['isoWeekday'] as num?)?.toInt() ?? 1,
      isToday: json['isToday'] == true,
      isPast: json['isPast'] == true,
      isFuture: json['isFuture'] == true,
      isWithinPklPeriod: json['isWithinPklPeriod'] != false,
      isHoliday: json['isHoliday'] == true,
      holiday: hol is Map<String, dynamic>
          ? HolidayItem(
              id: hol['id']?.toString() ?? '',
              date: json['date']?.toString() ?? '',
              name: hol['name']?.toString() ?? '',
              type: hol['type']?.toString() ?? 'COMPANY',
            )
          : null,
      isWorkday: json['isWorkday'] == true,
      scheduleLabel: json['scheduleLabel']?.toString() ?? '',
      attendanceStatus: json['attendanceStatus']?.toString(),
      attendanceId: json['attendanceId']?.toString(),
      journalStatus: json['journalStatus']?.toString() ?? 'EMPTY',
      journalId: json['journalId']?.toString(),
      journalTitle: json['journalTitle']?.toString(),
      activityCount: (json['activityCount'] as num?)?.toInt() ?? 0,
      visualIndicator: json['visualIndicator']?.toString() ?? 'NON_WORKDAY',
    );
  }
}

class CalendarMonthSummary {
  const CalendarMonthSummary({
    required this.totalWorkdays,
    required this.completedJournals,
    required this.draftJournals,
    required this.missingPastWorkdayJournals,
    required this.incompleteWorkdays,
  });

  final int totalWorkdays;
  final int completedJournals;
  final int draftJournals;
  final int missingPastWorkdayJournals;
  final int incompleteWorkdays;

  factory CalendarMonthSummary.fromJson(Map<String, dynamic> json) {
    return CalendarMonthSummary(
      totalWorkdays: (json['totalWorkdays'] as num?)?.toInt() ?? 0,
      completedJournals: (json['completedJournals'] as num?)?.toInt() ?? 0,
      draftJournals: (json['draftJournals'] as num?)?.toInt() ?? 0,
      missingPastWorkdayJournals:
          (json['missingPastWorkdayJournals'] as num?)?.toInt() ?? 0,
      incompleteWorkdays: (json['incompleteWorkdays'] as num?)?.toInt() ?? 0,
    );
  }
}

class CalendarMonthResponse {
  const CalendarMonthResponse({
    required this.year,
    required this.month,
    required this.monthName,
    required this.timezone,
    required this.todayLocal,
    required this.summary,
    required this.days,
  });

  final int year;
  final int month;
  final String monthName;
  final String timezone;
  final String todayLocal;
  final CalendarMonthSummary summary;
  final List<EvaluatedDayStatus> days;

  factory CalendarMonthResponse.fromJson(Map<String, dynamic> json) {
    final rawDays = json['days'];
    return CalendarMonthResponse(
      year: (json['year'] as num?)?.toInt() ?? DateTime.now().year,
      month: (json['month'] as num?)?.toInt() ?? DateTime.now().month,
      monthName: json['monthName']?.toString() ?? '',
      timezone: json['timezone']?.toString() ?? 'Asia/Jakarta',
      todayLocal: json['todayLocal']?.toString() ?? '',
      summary: CalendarMonthSummary.fromJson(
        (json['summary'] as Map<String, dynamic>?) ?? const {},
      ),
      days: rawDays is List
          ? rawDays
              .whereType<Map<String, dynamic>>()
              .map(EvaluatedDayStatus.fromJson)
              .toList()
          : const [],
    );
  }
}

class AttendanceBreakdownDay {
  const AttendanceBreakdownDay({
    required this.date,
    required this.formattedDate,
    required this.dayName,
    required this.isEffectiveWorkday,
    required this.isHoliday,
    this.holidayName,
    required this.recorded,
    this.attendanceId,
    this.status,
    this.notes,
  });

  final String date;
  final String formattedDate;
  final String dayName;
  final bool isEffectiveWorkday;
  final bool isHoliday;
  final String? holidayName;
  final bool recorded;
  final String? attendanceId;
  final String? status;
  final String? notes;

  factory AttendanceBreakdownDay.fromJson(Map<String, dynamic> json) {
    return AttendanceBreakdownDay(
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
      dayName: json['dayName']?.toString() ?? '',
      isEffectiveWorkday: json['isEffectiveWorkday'] == true,
      isHoliday: json['isHoliday'] == true,
      holidayName: json['holidayName']?.toString(),
      recorded: json['recorded'] == true,
      attendanceId: json['attendanceId']?.toString(),
      status: json['status']?.toString(),
      notes: json['notes']?.toString(),
    );
  }
}

class AttendanceSummaryResponse {
  const AttendanceSummaryResponse({
    required this.year,
    required this.month,
    required this.startDate,
    required this.endDate,
    required this.present,
    required this.sick,
    required this.permitted,
    required this.absent,
    required this.holiday,
    required this.nonWorkingDay,
    required this.unrecordedElapsedWorkdays,
    required this.recordedTotalWorkdays,
    required this.elapsedWorkdays,
    required this.totalWorkdays,
    required this.attendancePercentage,
    this.dailyBreakdown = const [],
  });

  final int year;
  final int month;
  final String startDate;
  final String endDate;
  final int present;
  final int sick;
  final int permitted;
  final int absent;
  final int holiday;
  final int nonWorkingDay;
  final int unrecordedElapsedWorkdays;
  final int recordedTotalWorkdays;
  final int elapsedWorkdays;
  final int totalWorkdays;
  final int attendancePercentage;
  final List<AttendanceBreakdownDay> dailyBreakdown;

  factory AttendanceSummaryResponse.fromJson(Map<String, dynamic> json) {
    final breakdown = json['dailyBreakdown'];
    return AttendanceSummaryResponse(
      year: (json['year'] as num?)?.toInt() ?? DateTime.now().year,
      month: (json['month'] as num?)?.toInt() ?? DateTime.now().month,
      startDate: json['startDate']?.toString() ?? '',
      endDate: json['endDate']?.toString() ?? '',
      present: (json['present'] as num?)?.toInt() ?? 0,
      sick: (json['sick'] as num?)?.toInt() ?? 0,
      permitted: (json['permitted'] as num?)?.toInt() ?? 0,
      absent: (json['absent'] as num?)?.toInt() ?? 0,
      holiday: (json['holiday'] as num?)?.toInt() ?? 0,
      nonWorkingDay: (json['nonWorkingDay'] as num?)?.toInt() ?? 0,
      unrecordedElapsedWorkdays:
          (json['unrecordedElapsedWorkdays'] as num?)?.toInt() ?? 0,
      recordedTotalWorkdays:
          (json['recordedTotalWorkdays'] as num?)?.toInt() ?? 0,
      elapsedWorkdays: (json['elapsedWorkdays'] as num?)?.toInt() ?? 0,
      totalWorkdays: (json['totalWorkdays'] as num?)?.toInt() ?? 0,
      attendancePercentage:
          (json['attendancePercentage'] as num?)?.toInt() ?? 0,
      dailyBreakdown: breakdown is List
          ? breakdown
              .whereType<Map<String, dynamic>>()
              .map(AttendanceBreakdownDay.fromJson)
              .toList()
          : const [],
    );
  }
}

class ActivityNoteItem {
  const ActivityNoteItem({
    required this.id,
    required this.date,
    this.formattedDate,
    required this.activityName,
    required this.agenda,
    required this.implementation,
    required this.workProcess,
    this.workResult,
    this.instructorNote,
    this.attachments = const [],
    this.linkedActivities = const [],
    required this.status,
  });

  final String id;
  final String date;
  final String? formattedDate;
  final String activityName;
  final String agenda;
  final String implementation;
  final String workProcess;
  final String? workResult;
  final String? instructorNote;
  final List<AttachmentItem> attachments;
  final List<ActivityItem> linkedActivities;
  final String status;

  factory ActivityNoteItem.fromJson(Map<String, dynamic> json) {
    final atts = json['attachments'];
    final linked = json['linkedActivities'];
    return ActivityNoteItem(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString(),
      activityName: json['activityName']?.toString() ?? '',
      agenda: json['agenda']?.toString() ?? '',
      implementation: json['implementation']?.toString() ?? '',
      workProcess: json['workProcess']?.toString() ?? '',
      workResult: json['workResult']?.toString(),
      instructorNote: json['instructorNote']?.toString(),
      attachments: atts is List
          ? atts
              .whereType<Map<String, dynamic>>()
              .map(AttachmentItem.fromJson)
              .toList()
          : const [],
      linkedActivities: linked is List
          ? linked
              .whereType<Map<String, dynamic>>()
              .map(ActivityItem.fromJson)
              .toList()
          : const [],
      status: json['status']?.toString() ?? 'DRAFT',
    );
  }
}

class DocumentTemplateMeta {
  const DocumentTemplateMeta({
    required this.type,
    required this.code,
    required this.name,
    required this.description,
    this.formats = const ['DOCX', 'PDF'],
  });

  final String type;
  final String code;
  final String name;
  final String description;
  final List<String> formats;

  factory DocumentTemplateMeta.fromJson(Map<String, dynamic> json) {
    return DocumentTemplateMeta(
      type: json['type']?.toString() ?? 'COMPLETE_BUNDLE',
      code: json['code']?.toString() ?? 'DOKUMEN',
      name: json['name']?.toString() ?? '',
      description: json['description']?.toString() ?? '',
      formats: _asStringList(json['formats']),
    );
  }
}

class DocumentPeriodMeta {
  const DocumentPeriodMeta({
    required this.startDate,
    required this.endDate,
    required this.periodLabel,
  });

  final String startDate;
  final String endDate;
  final String periodLabel;

  factory DocumentPeriodMeta.fromJson(Map<String, dynamic> json) {
    return DocumentPeriodMeta(
      startDate: json['startDate']?.toString() ?? '',
      endDate: json['endDate']?.toString() ?? '',
      periodLabel: json['periodLabel']?.toString() ?? '-',
    );
  }
}

class DocumentPreviewJournalRow {
  const DocumentPreviewJournalRow({
    required this.sequenceNumber,
    required this.formattedDate,
    required this.workUnit,
    required this.activityNote,
  });

  final int sequenceNumber;
  final String formattedDate;
  final String workUnit;
  final String activityNote;

  factory DocumentPreviewJournalRow.fromJson(Map<String, dynamic> json) {
    return DocumentPreviewJournalRow(
      sequenceNumber: (json['sequenceNumber'] as num?)?.toInt() ?? 1,
      formattedDate: json['formattedDate']?.toString() ?? '',
      workUnit: json['workUnit']?.toString() ?? '',
      activityNote: json['activityNote']?.toString() ?? '',
    );
  }
}

class DocumentPreviewActivityNote {
  const DocumentPreviewActivityNote({
    required this.activityName,
    required this.formattedDate,
    required this.implementation,
    this.photoCount = 0,
    this.instructorNote,
  });

  final String activityName;
  final String formattedDate;
  final String implementation;
  final int photoCount;
  final String? instructorNote;

  factory DocumentPreviewActivityNote.fromJson(Map<String, dynamic> json) {
    return DocumentPreviewActivityNote(
      activityName: json['activityName']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
      implementation: json['implementation']?.toString() ?? '',
      photoCount: (json['photoCount'] as num?)?.toInt() ?? 0,
      instructorNote: json['instructorNote']?.toString(),
    );
  }
}

class DocumentPreviewResponse {
  const DocumentPreviewResponse({
    this.template,
    required this.period,
    this.warnings = const [],
    this.readinessErrors = const [],
    required this.canGenerate,
    required this.identity,
    this.attendanceDays = const [],
    required this.attendanceRecap,
    this.journalRows = const [],
    this.activityNotes = const [],
  });

  final DocumentTemplateMeta? template;
  final DocumentPeriodMeta period;
  final List<String> warnings;
  final List<String> readinessErrors;
  final bool canGenerate;
  final StudentProfile identity;
  final List<Map<String, dynamic>> attendanceDays;
  final Map<String, dynamic> attendanceRecap;
  final List<DocumentPreviewJournalRow> journalRows;
  final List<DocumentPreviewActivityNote> activityNotes;

  factory DocumentPreviewResponse.fromJson(Map<String, dynamic> json) {
    final tpl = json['template'];
    final attDays = json['attendanceDays'];
    final rows = json['journalRows'];
    final notes = json['activityNotes'];

    return DocumentPreviewResponse(
      template: tpl is Map<String, dynamic>
          ? DocumentTemplateMeta.fromJson(tpl)
          : null,
      period: DocumentPeriodMeta.fromJson(
        (json['period'] as Map<String, dynamic>?) ?? const {},
      ),
      warnings: _asStringList(json['warnings']),
      readinessErrors: _asStringList(json['readinessErrors']),
      canGenerate: json['canGenerate'] == true,
      identity: StudentProfile.fromJson(
        (json['identity'] as Map<String, dynamic>?) ?? const {},
      ),
      attendanceDays: attDays is List
          ? attDays.whereType<Map<String, dynamic>>().toList()
          : const [],
      attendanceRecap:
          (json['attendanceRecap'] as Map<String, dynamic>?) ?? const {},
      journalRows: rows is List
          ? rows
              .whereType<Map<String, dynamic>>()
              .map(DocumentPreviewJournalRow.fromJson)
              .toList()
          : const [],
      activityNotes: notes is List
          ? notes
              .whereType<Map<String, dynamic>>()
              .map(DocumentPreviewActivityNote.fromJson)
              .toList()
          : const [],
    );
  }
}

class GeneratedDocumentItem {
  const GeneratedDocumentItem({
    required this.id,
    required this.type,
    required this.format,
    required this.status,
    required this.title,
    this.fileName,
    this.mimeType,
    this.fileSize,
    this.createdAt,
  });

  final String id;
  final String type;
  final String format;
  final String status;
  final String title;
  final String? fileName;
  final String? mimeType;
  final int? fileSize;
  final String? createdAt;

  factory GeneratedDocumentItem.fromJson(Map<String, dynamic> json) {
    return GeneratedDocumentItem(
      id: json['id']?.toString() ?? '',
      type: json['type']?.toString() ?? 'COMPLETE_BUNDLE',
      format: json['format']?.toString() ?? 'DOCX',
      status: json['status']?.toString() ?? 'COMPLETED',
      title: json['title']?.toString() ?? '',
      fileName: json['fileName']?.toString(),
      mimeType: json['mimeType']?.toString(),
      fileSize: (json['fileSize'] as num?)?.toInt(),
      createdAt: json['createdAt']?.toString(),
    );
  }
}

class MissingDateRef {
  const MissingDateRef({required this.date, required this.formattedDate});

  final String date;
  final String formattedDate;

  factory MissingDateRef.fromJson(Map<String, dynamic> json) {
    return MissingDateRef(
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
    );
  }
}

class DashboardSummaryResponse {
  const DashboardSummaryResponse({
    required this.studentId,
    required this.studentName,
    required this.greeting,
    required this.todayLocal,
    required this.formattedToday,
    required this.dayName,
    required this.timezone,
    required this.isWorkday,
    required this.isHoliday,
    this.holidayName,
    required this.isWithinPklPeriod,
    required this.scheduleLabel,
    required this.startTime,
    required this.endTime,
    required this.pendingCount,
    required this.missingWorkdayCount,
    this.missingDates = const [],
    required this.journalsThisMonth,
    required this.pendingJournals,
    required this.attendancePercentage,
    required this.totalActivitiesRecorded,
    this.todayJournal,
    required this.profileCompleteness,
  });

  final String studentId;
  final String studentName;
  final String greeting;
  final String todayLocal;
  final String formattedToday;
  final String dayName;
  final String timezone;
  final bool isWorkday;
  final bool isHoliday;
  final String? holidayName;
  final bool isWithinPklPeriod;
  final String scheduleLabel;
  final String startTime;
  final String endTime;
  final int pendingCount;
  final int missingWorkdayCount;
  final List<MissingDateRef> missingDates;
  final int journalsThisMonth;
  final int pendingJournals;
  final int attendancePercentage;
  final int totalActivitiesRecorded;
  final DailyJournalItem? todayJournal;
  final ProfileCompleteness profileCompleteness;

  factory DashboardSummaryResponse.fromJson(Map<String, dynamic> json) {
    final sched = (json['scheduleStatus'] as Map<String, dynamic>?) ?? const {};
    final hours = (sched['workHours'] as Map<String, dynamic>?) ?? const {};
    final notif = (json['notifications'] as Map<String, dynamic>?) ?? const {};
    final stats = (json['stats'] as Map<String, dynamic>?) ?? const {};
    final todayJ = json['todayJournal'];
    final missing = notif['missingDates'];

    return DashboardSummaryResponse(
      studentId: json['studentId']?.toString() ?? '',
      studentName: json['studentName']?.toString() ?? '',
      greeting: json['greeting']?.toString() ?? 'Selamat datang',
      todayLocal: json['todayLocal']?.toString() ?? '',
      formattedToday: json['formattedToday']?.toString() ?? '',
      dayName: json['dayName']?.toString() ?? '',
      timezone: json['timezone']?.toString() ?? 'Asia/Jakarta',
      isWorkday: sched['isWorkday'] == true,
      isHoliday: sched['isHoliday'] == true,
      holidayName: sched['holidayName']?.toString(),
      isWithinPklPeriod: sched['isWithinPklPeriod'] != false,
      scheduleLabel: sched['scheduleLabel']?.toString() ?? 'Hari Kerja PKL',
      startTime: hours['startTime']?.toString() ?? '08:00',
      endTime: hours['endTime']?.toString() ?? '16:00',
      pendingCount: (notif['pendingCount'] as num?)?.toInt() ?? 0,
      missingWorkdayCount: (notif['missingWorkdayCount'] as num?)?.toInt() ?? 0,
      missingDates: missing is List
          ? missing
              .whereType<Map<String, dynamic>>()
              .map(MissingDateRef.fromJson)
              .toList()
          : const [],
      journalsThisMonth: (stats['journalsThisMonth'] as num?)?.toInt() ?? 0,
      pendingJournals: (stats['pendingJournals'] as num?)?.toInt() ?? 0,
      attendancePercentage: (stats['attendancePercentage'] as num?)?.toInt() ?? 0,
      totalActivitiesRecorded:
          (stats['totalActivitiesRecorded'] as num?)?.toInt() ?? 0,
      todayJournal: todayJ is Map<String, dynamic>
          ? DailyJournalItem.fromJson(todayJ)
          : null,
      profileCompleteness: ProfileCompleteness.fromJson(
        (json['profileCompleteness'] as Map<String, dynamic>?) ?? const {},
      ),
    );
  }
}

class RecentActivityCardItem {
  const RecentActivityCardItem({
    required this.id,
    required this.date,
    required this.formattedDate,
    required this.dayName,
    required this.title,
    required this.summary,
    this.workUnit,
    required this.status,
    this.activityCount = 0,
  });

  final String id;
  final String date;
  final String formattedDate;
  final String dayName;
  final String title;
  final String summary;
  final String? workUnit;
  final String status;
  final int activityCount;

  factory RecentActivityCardItem.fromJson(Map<String, dynamic> json) {
    return RecentActivityCardItem(
      id: json['id']?.toString() ?? '',
      date: json['date']?.toString() ?? '',
      formattedDate: json['formattedDate']?.toString() ?? '',
      dayName: json['dayName']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Kegiatan PKL Harian',
      summary: json['summary']?.toString() ?? '',
      workUnit: json['workUnit']?.toString(),
      status: json['status']?.toString() ?? 'DRAFT',
      activityCount: (json['activityCount'] as num?)?.toInt() ?? 0,
    );
  }
}

List<String> _asStringList(dynamic value) {
  if (value is List) {
    return value.map((e) => e.toString()).toList();
  }
  return const [];
}
