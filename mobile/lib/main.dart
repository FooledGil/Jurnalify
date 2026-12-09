import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import 'app_router.dart';
import 'core/theme/obsidian_theme.dart';
import 'providers/app_providers.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();
  runApp(const ProviderScope(child: JurnalPklSmartApp()));
}

class JurnalPklSmartApp extends ConsumerStatefulWidget {
  const JurnalPklSmartApp({super.key});

  @override
  ConsumerState<JurnalPklSmartApp> createState() => _JurnalPklSmartAppState();
}

class _JurnalPklSmartAppState extends ConsumerState<JurnalPklSmartApp> {
  @override
  void initState() {
    super.initState();
    Future.microtask(() => ref.read(appSessionProvider.notifier).bootstrap());
  }

  @override
  Widget build(BuildContext context) {
    final router = ref.watch(appRouterProvider);
    return MaterialApp.router(
      title: 'Jurnal PKL Smart',
      debugShowCheckedModeBanner: false,
      theme: buildObsidianTheme(),
      routerConfig: router,
    );
  }
}
