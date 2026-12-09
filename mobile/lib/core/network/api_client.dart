import 'dart:async';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'configure_dio.dart';

const String kAccessTokenKey = 'jurnal_pkl_access_token';
const String kRefreshTokenKey = 'jurnal_pkl_refresh_token';
const String kApiBaseUrlKey = 'jurnal_pkl_api_base_url';
const String kRefreshCookieName = 'jurnal_pkl_refresh';
const String kDefaultAndroidApiBaseUrl = 'http://192.168.17.86:3000/api/v1';

/// Normalizes user-entered server URLs by adding scheme and `/api/v1` suffix when missing.
String normalizeApiBaseUrl(String rawUrl) {
  var url = rawUrl.trim().replaceAll(RegExp(r'/+$'), '');
  if (url.isEmpty) return '';

  if (!RegExp(r'^https?://', caseSensitive: false).hasMatch(url)) {
    final scheme =
        url.toLowerCase().contains('trycloudflare.com') ? 'https://' : 'http://';
    url = '$scheme$url';
  }
  url = url.replaceAll(RegExp(r'/+$'), '');

  final path = (Uri.tryParse(url)?.path ?? '').toLowerCase();
  if (path.endsWith('/api/v1')) {
    return url;
  }
  if (path.endsWith('/api')) {
    return '$url/v1';
  }
  return '$url/api/v1';
}

String getDefaultApiBaseUrl() {
  const fromEnv = String.fromEnvironment('API_BASE_URL');
  if (fromEnv.isNotEmpty) {
    return normalizeApiBaseUrl(fromEnv);
  }
  if (!kIsWeb && defaultTargetPlatform == TargetPlatform.android) {
    return kDefaultAndroidApiBaseUrl;
  }
  return 'http://localhost:3000/api/v1';
}

class ApiHealthCheckResult {
  const ApiHealthCheckResult({
    required this.ok,
    required this.normalizedUrl,
    required this.message,
    this.latencyMs,
  });

  final bool ok;
  final String normalizedUrl;
  final String message;
  final int? latencyMs;
}

/// Extracts `jurnal_pkl_refresh=<val>` from HTTP `set-cookie` header list.
String? extractRefreshCookieFromHeaders(Headers headers) {
  final cookies = headers['set-cookie'];
  if (cookies == null || cookies.isEmpty) return null;
  for (final rawCookie in cookies) {
    final segments = rawCookie.split(';');
    for (final seg in segments) {
      final trimmed = seg.trim();
      if (trimmed.startsWith('$kRefreshCookieName=')) {
        final value = trimmed.substring(kRefreshCookieName.length + 1).trim();
        if (value.isNotEmpty) {
          return value;
        }
      }
    }
  }
  return null;
}

String getApiErrorMessage(
  Object error, [
  String fallback = 'Terjadi kesalahan. Silakan coba lagi.',
]) {
  if (error is DioException) {
    final data = error.response?.data;
    if (data is Map<String, dynamic>) {
      final errObj = data['error'];
      if (errObj is Map<String, dynamic>) {
        final details = errObj['details'];
        if (details is List && details.isNotEmpty) {
          final first = details.first;
          if (first is Map<String, dynamic> && first['message'] != null) {
            return first['message'].toString();
          }
        }
        if (errObj['message'] != null &&
            errObj['message'].toString().isNotEmpty) {
          return errObj['message'].toString();
        }
      }
      if (data['message'] != null && data['message'].toString().isNotEmpty) {
        return data['message'].toString();
      }
    }
    if (error.type == DioExceptionType.connectionTimeout ||
        error.type == DioExceptionType.receiveTimeout ||
        error.type == DioExceptionType.connectionError) {
      return 'Tidak dapat terhubung ke server backend. Periksa koneksi atau URL server.';
    }
    if (error.message != null && error.message!.isNotEmpty) {
      return error.message!;
    }
  }
  return fallback;
}

class ApiClient {
  ApiClient._internal();

  static final ApiClient instance = ApiClient._internal();

  late final Dio dio = _buildDio();
  String _baseUrl = getDefaultApiBaseUrl();
  String? _accessToken;
  String? _refreshToken;
  Future<bool>? _refreshFuture;
  VoidCallback? onSessionExpired;

  String get baseUrl => _baseUrl;
  String? get accessToken => _accessToken;
  String? get refreshToken => _refreshToken;

  Map<String, String> get authHeaders {
    final token = _accessToken;
    if (token == null || token.isEmpty) return const {};
    return {'Authorization': 'Bearer $token'};
  }

  String resolveAssetUrl(String? rawUrl) {
    if (rawUrl == null || rawUrl.isEmpty) return '';
    if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
      return rawUrl;
    }
    final uri = Uri.parse(_baseUrl);
    final origin =
        '${uri.scheme}://${uri.host}${uri.hasPort ? ':${uri.port}' : ''}';
    if (rawUrl.startsWith('/')) {
      return '$origin$rawUrl';
    }
    return '$_baseUrl/$rawUrl';
  }

  Future<void> init() async {
    final prefs = await SharedPreferences.getInstance();
    final savedUrl = prefs.getString(kApiBaseUrlKey);
    if (savedUrl != null) {
      final normalized = normalizeApiBaseUrl(savedUrl);
      if (normalized.isNotEmpty) {
        _baseUrl = normalized;
        dio.options.baseUrl = _baseUrl;
      }
    }
    _accessToken = prefs.getString(kAccessTokenKey);
    _refreshToken = prefs.getString(kRefreshTokenKey);
  }

  Future<void> setBaseUrl(String nextUrl) async {
    final cleaned = normalizeApiBaseUrl(nextUrl);
    if (cleaned.isEmpty) return;
    _baseUrl = cleaned;
    dio.options.baseUrl = cleaned;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(kApiBaseUrlKey, cleaned);
  }

  /// Checks `/health` against the normalized server URL without affecting the active session.
  Future<ApiHealthCheckResult> testConnection(String rawUrl) async {
    final normalized = normalizeApiBaseUrl(rawUrl);
    if (normalized.isEmpty) {
      return const ApiHealthCheckResult(
        ok: false,
        normalizedUrl: '',
        message: 'Masukkan alamat server backend terlebih dahulu.',
      );
    }

    final probe = Dio(
      BaseOptions(
        baseUrl: normalized,
        connectTimeout: const Duration(seconds: 8),
        receiveTimeout: const Duration(seconds: 8),
      ),
    );
    configurePlatformDio(probe);

    final sw = Stopwatch()..start();
    try {
      final resp = await probe.get<dynamic>('/health');
      sw.stop();
      final body = resp.data;
      final data = body is Map<String, dynamic> ? body['data'] : null;
      final okBody = body is Map<String, dynamic> &&
          (body['success'] == true ||
              (data is Map<String, dynamic> && data['status'] == 'OK'));
      if (resp.statusCode == 200 && okBody) {
        return ApiHealthCheckResult(
          ok: true,
          normalizedUrl: normalized,
          latencyMs: sw.elapsedMilliseconds,
          message: 'Terhubung ke server (${sw.elapsedMilliseconds} ms)',
        );
      }
      return ApiHealthCheckResult(
        ok: false,
        normalizedUrl: normalized,
        message:
            'Server merespons HTTP ${resp.statusCode ?? '-'} tetapi format /health tidak sesuai.',
      );
    } catch (e) {
      sw.stop();
      return ApiHealthCheckResult(
        ok: false,
        normalizedUrl: normalized,
        message: getApiErrorMessage(
          e,
          'Tidak dapat terhubung ke server backend.',
        ),
      );
    }
  }

  Future<void> saveSession({
    required String accessToken,
    String? refreshToken,
  }) async {
    _accessToken = accessToken;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      _refreshToken = refreshToken;
    }
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(kAccessTokenKey, accessToken);
    if (refreshToken != null && refreshToken.isNotEmpty) {
      await prefs.setString(kRefreshTokenKey, refreshToken);
    }
  }

  Future<void> clearSession() async {
    _accessToken = null;
    _refreshToken = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(kAccessTokenKey);
    await prefs.remove(kRefreshTokenKey);
  }

  Dio _buildDio() {
    final client = Dio(
      BaseOptions(
        baseUrl: _baseUrl,
        connectTimeout: const Duration(seconds: 25),
        receiveTimeout: const Duration(seconds: 40),
        headers: const {'Content-Type': 'application/json'},
      ),
    );
    configurePlatformDio(client);

    client.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final token = _accessToken;
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onResponse: (response, handler) {
          final extractedRefresh =
              extractRefreshCookieFromHeaders(response.headers);
          if (extractedRefresh != null && extractedRefresh.isNotEmpty) {
            _refreshToken = extractedRefresh;
            SharedPreferences.getInstance().then((prefs) {
              prefs.setString(kRefreshTokenKey, extractedRefresh);
            });
          }
          handler.next(response);
        },
        onError: (error, handler) async {
          final status = error.response?.statusCode;
          final path = error.requestOptions.path;
          final alreadyRetried = error.requestOptions.extra['_retry'] == true;
          final isAuthEndpoint = path.contains('/auth/login') ||
              path.contains('/auth/register') ||
              path.contains('/auth/refresh');

          if (status == 401 && !alreadyRetried && !isAuthEndpoint) {
            final refreshed = await _refreshAccessToken();
            if (refreshed && _accessToken != null) {
              final opts = error.requestOptions;
              opts.extra['_retry'] = true;
              opts.headers['Authorization'] = 'Bearer $_accessToken';
              try {
                final retryResponse = await client.fetch<dynamic>(opts);
                return handler.resolve(retryResponse);
              } on DioException catch (retryError) {
                return handler.next(retryError);
              }
            }
          }
          handler.next(error);
        },
      ),
    );

    return client;
  }

  Future<bool> _refreshAccessToken() {
    if (_refreshFuture != null) {
      return _refreshFuture!;
    }
    _refreshFuture = _executeRefresh().whenComplete(() {
      _refreshFuture = null;
    });
    return _refreshFuture!;
  }

  Future<bool> _executeRefresh() async {
    final rt = _refreshToken;
    if (!kIsWeb && (rt == null || rt.isEmpty)) {
      await clearSession();
      onSessionExpired?.call();
      return false;
    }

    try {
      final rawDio = Dio(
        BaseOptions(
          baseUrl: _baseUrl,
          connectTimeout: const Duration(seconds: 20),
          headers: const {'Content-Type': 'application/json'},
        ),
      );
      configurePlatformDio(rawDio);
      final resp = await rawDio.post<Map<String, dynamic>>(
        '/auth/refresh',
        data: rt != null && rt.isNotEmpty
            ? {'refreshToken': rt}
            : <String, dynamic>{},
      );
      final body = resp.data;
      final data = body?['data'];
      if (data is Map<String, dynamic> && data['accessToken'] != null) {
        final nextAccess = data['accessToken'].toString();
        final nextCookieRt =
            extractRefreshCookieFromHeaders(resp.headers) ??
                data['refreshToken']?.toString();
        await saveSession(accessToken: nextAccess, refreshToken: nextCookieRt);
        return true;
      }
    } catch (_) {
      // Fall through to clear session
    }

    await clearSession();
    onSessionExpired?.call();
    return false;
  }

  T unwrapData<T>(
    Response<dynamic> response,
    T Function(dynamic rawData) mapper,
  ) {
    final body = response.data;
    if (body is Map<String, dynamic>) {
      return mapper(body['data']);
    }
    return mapper(body);
  }
}
