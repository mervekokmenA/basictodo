import 'dart:ui';

String lang = 'en';

void initLang(String saved) {
  lang = saved.isNotEmpty
      ? saved
      : (PlatformDispatcher.instance.locale.languageCode == 'tr' ? 'tr' : 'en');
}

String t(String tr, String en) => lang == 'tr' ? tr : en;
