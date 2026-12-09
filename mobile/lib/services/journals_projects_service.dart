import '../core/network/api_client.dart';
import '../models/models.dart';

class JournalsService {
  JournalsService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<JournalByDateResponse> getByDate(
    String date, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/journals/by-date/$date',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => JournalByDateResponse.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<PaginatedList<DailyJournalItem>> list({
    String? search,
    String? status,
    int? month,
    int? year,
    int limit = 30,
    int page = 1,
    String? studentId,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/journals',
      queryParameters: {
        if (search != null && search.trim().isNotEmpty) 'search': search.trim(),
        if (status != null && status.isNotEmpty) 'status': status,
        if (month != null) 'month': month,
        if (year != null) 'year': year,
        'limit': limit,
        'page': page,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    final rawList = resp.data?['data'];
    final items = rawList is List
        ? rawList
            .whereType<Map<String, dynamic>>()
            .map(DailyJournalItem.fromJson)
            .toList()
        : <DailyJournalItem>[];
    final meta = PaginatedMeta.fromJson(
      resp.data?['meta'] as Map<String, dynamic>?,
    );
    return PaginatedList(items: items, meta: meta);
  }

  Future<DailyJournalItem> create(
    Map<String, dynamic> payload, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/journals',
      data: payload,
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => DailyJournalItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<DailyJournalItem> update(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final resp = await _client.dio.patch<Map<String, dynamic>>(
      '/journals/$id',
      data: payload,
    );
    return _client.unwrapData(
      resp,
      (raw) => DailyJournalItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<DailyJournalItem> complete(String id) async {
    final resp =
        await _client.dio.post<Map<String, dynamic>>('/journals/$id/complete');
    return _client.unwrapData(
      resp,
      (raw) => DailyJournalItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<DailyJournalItem> revise(String id, [String? reason]) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/journals/$id/revise',
      data: reason != null && reason.isNotEmpty ? {'reason': reason} : const {},
    );
    return _client.unwrapData(
      resp,
      (raw) => DailyJournalItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> remove(String id) async {
    await _client.dio.delete<dynamic>('/journals/$id');
  }
}

class ActivitiesService {
  ActivitiesService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<PaginatedList<ActivityItem>> list({
    int limit = 40,
    int page = 1,
    String? studentId,
  }) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/activities',
      queryParameters: {
        'limit': limit,
        'page': page,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    final rawList = resp.data?['data'];
    final items = rawList is List
        ? rawList
            .whereType<Map<String, dynamic>>()
            .map(ActivityItem.fromJson)
            .toList()
        : <ActivityItem>[];
    final meta = PaginatedMeta.fromJson(
      resp.data?['meta'] as Map<String, dynamic>?,
    );
    return PaginatedList(items: items, meta: meta);
  }
}

class ProjectsService {
  ProjectsService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<List<ProjectItem>> list({String? status, String? studentId}) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/projects',
      queryParameters: {
        if (status != null && status.isNotEmpty) 'status': status,
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(ProjectItem.fromJson)
            .toList();
      }
      return const [];
    });
  }

  Future<ProjectItem> create(
    Map<String, dynamic> payload, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/projects',
      data: payload,
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => ProjectItem.fromJson((raw as Map<String, dynamic>?) ?? const {}),
    );
  }

  Future<ProjectItem> update(String id, Map<String, dynamic> payload) async {
    final resp = await _client.dio.patch<Map<String, dynamic>>(
      '/projects/$id',
      data: payload,
    );
    return _client.unwrapData(
      resp,
      (raw) => ProjectItem.fromJson((raw as Map<String, dynamic>?) ?? const {}),
    );
  }

  Future<void> remove(String id) async {
    await _client.dio.delete<dynamic>('/projects/$id');
  }
}

class TemplatesService {
  TemplatesService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<List<WorkTemplateItem>> list([String? studentId]) async {
    final resp = await _client.dio.get<Map<String, dynamic>>(
      '/templates',
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(resp, (raw) {
      if (raw is List) {
        return raw
            .whereType<Map<String, dynamic>>()
            .map(WorkTemplateItem.fromJson)
            .toList();
      }
      return const [];
    });
  }

  Future<WorkTemplateItem> create(
    Map<String, dynamic> payload, [
    String? studentId,
  ]) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/templates',
      data: payload,
      queryParameters: {
        if (studentId != null && studentId.isNotEmpty) 'studentId': studentId,
      },
    );
    return _client.unwrapData(
      resp,
      (raw) => WorkTemplateItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<WorkTemplateItem> update(
    String id,
    Map<String, dynamic> payload,
  ) async {
    final resp = await _client.dio.patch<Map<String, dynamic>>(
      '/templates/$id',
      data: payload,
    );
    return _client.unwrapData(
      resp,
      (raw) => WorkTemplateItem.fromJson(
        (raw as Map<String, dynamic>?) ?? const {},
      ),
    );
  }

  Future<void> remove(String id) async {
    await _client.dio.delete<dynamic>('/templates/$id');
  }
}
