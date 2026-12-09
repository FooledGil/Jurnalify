import 'package:dio/dio.dart';

import 'configure_dio_stub.dart'
    if (dart.library.js_interop) 'configure_dio_web.dart';

void configurePlatformDio(Dio dio) {
  configureDioPlatformImpl(dio);
}
