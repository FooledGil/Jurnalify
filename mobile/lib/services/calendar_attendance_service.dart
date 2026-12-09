import '../core/network/api_client.dart';
import '../models/models.dart';

class CalendarService {
  CalendarService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<CalendarMonthResponse> getMonth({
    int? year,
    int? month,
    String? studentId,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/calendar/month',
      queryParameters: {
        if (year != null) 'year': year,
        if (month != null) 'month': month,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => CalendarMonthResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<List<HolidayItem>> listHolidays({int? year, String? studentId}) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/calendar/holidays',
      queryParameters: {
        if (year != null) 'year': year,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(HolidayItem.fromJson)
            .toList();
      }
      return const [];
    });
  }

  Future<HolidayItem> createHoliday({
    required String date,
    required String name,
    required String type,
    bool isGlobal = false,
    String? studentId,
  }) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/calendar/holidays',
      data: {
        'date': date,
        'name': name,
        'type': type,
        'isGlobal': isGlobal,
      },
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => HolidayItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> deleteHoliday(String id) async {
    await _client.dio.delete<dynamic>('/calendar/holidays/$id');
  }
}

class AttendanceService {
  AttendanceService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<AttendanceSummaryResponse> getSummary({
    int? year,
    int? month,
    String? studentId,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/attendance/summary',
      queryParameters: {
        if (year != null) 'year': year,
        if (month != null) 'month': month,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => AttendanceSummaryResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> record({
    required String date,
    required String status,
    String? notes,
    String? studentId,
  }) async {
    await _client.dio.post<dynamic>(
      '/attendance',
      data: {
        'date': date,
        'status': status,
        'notes': notes,
      },
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
  }

  Future<void> updateStatus(
    String attendanceId, {
    required String status,
    String? notes,
  }) async {
    await _client.dio.patch<dynamic>(
      '/attendance/$attendanceId',
      data: {
        'status': status,
        'notes': notes,
      },
    );
  }
}
