import '../core/network/api_client.dart';
import '../models/models.dart';

class AuthResult {
  const AuthResult({required this.user, required this.accessToken});

  final AuthUser user;
  final String accessToken;
}

class AuthService {
  AuthService([ApiClient? client]) : _client = client ?? ApiClient.instance;

  final ApiClient _client;

  Future<AuthResult> login({
    required String identifier,
    required String password,
  }) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/auth/login',
      data: {'identifier': identifier.trim(), 'password': password},
    );
    final refreshFromHeader = extractRefreshCookieFromHeaders(resp.headers);
    final data = (resp.data?['data'] as Map<String, dynamic>?) ?? const {};
    final token = data['accessToken']?.toString() ?? '';
    final refreshToken = refreshFromHeader ?? data['refreshToken']?.toString();
    await _client.saveSession(accessToken: token, refreshToken: refreshToken);
    return AuthResult(
      user: AuthUser.fromJson(
        (data['user'] as Map<String, dynamic>?) ?? const {},
      ),
      accessToken: token,
    );
  }

  Future<AuthResult> register(Map<String, dynamic> payload) async {
    final resp = await _client.dio.post<Map<String, dynamic>>(
      '/auth/register',
      data: payload,
    );
    final refreshFromHeader = extractRefreshCookieFromHeaders(resp.headers);
    final data = (resp.data?['data'] as Map<String, dynamic>?) ?? const {};
    final token = data['accessToken']?.toString() ?? '';
    final refreshToken = refreshFromHeader ?? data['refreshToken']?.toString();
    await _client.saveSession(accessToken: token, refreshToken: refreshToken);
    return AuthResult(
      user: AuthUser.fromJson(
        (data['user'] as Map<String, dynamic>?) ?? const {},
      ),
      accessToken: token,
    );
  }

  Future<AuthUser> me() async {
    final resp = await _client.dio.get<Map<String, dynamic>>('/auth/me');
    return _client.unwrapData(
      resp,
      (raw) => AuthUser.fromJson((raw as Map<String, dynamic>?) ?? const {}),
    );
  }

  Future<void> logout() async {
    try {
      await _client.dio.post<dynamic>(
        '/auth/logout',
        data: _client.refreshToken != null
            ? {'refreshToken': _client.refreshToken}
            : <String, dynamic>{},
      );
    } catch (_) {
      // Tetap hapus sesi lokal meskipun server sedang offline
    } finally {
      await _client.clearSession();
    }
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _client.dio.post<dynamic>(
      '/auth/change-password',
      data: {
        'currentPassword': currentPassword,
        'newPassword': newPassword,
      },
    );
  }
}
