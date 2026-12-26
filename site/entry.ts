// SPDX-License-Identifier: MPL-2.0
try {
  const saved = localStorage.getItem('aw:public-language:v1');
  location.replace(
    saved === 'he' || saved === 'en'
      ? `/${saved}/`
      : navigator.language.toLowerCase().startsWith('he')
        ? '/he/'
        : '/en/',
  );
} catch {
  location.replace(navigator.language.toLowerCase().startsWith('he') ? '/he/' : '/en/');
}
