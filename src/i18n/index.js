import en from './en.json' with { type: 'json' };
import zh from './zh-CN.json' with { type: 'json' };

export const messages = { en, 'zh-CN': zh };
export const languageKey = 'your-game-room:language';
const valid = value => Object.hasOwn(messages, value);

export function readLocale() {
  try {
    const stored = globalThis.window?.localStorage.getItem(languageKey);
    if (valid(stored)) return stored;
  } catch {
    // File previews, blocked site storage and Node tests can still use English.
  }
  return 'en';
}

export let locale = readLocale();

export function setLocale(value) {
  locale = valid(value) ? value : 'en';
  try {
    window.localStorage.setItem(languageKey, locale);
    return true;
  } catch {
    return false;
  }
}

export function t(key, ...values) {
  const pattern = messages[locale][key] ?? en[key] ?? key;
  return values.length ? pattern.replace(/\{(\d+)\}/g, (_, index) => String(values[index])) : pattern;
}

// Labels may contain controls or shortcut hints. Only replace the leading text node.
export function localizePage() {
  document.documentElement.lang = locale;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    const label = t(element.dataset.i18n);
    const first = element.firstChild;
    if (first?.nodeType === Node.TEXT_NODE) first.data = label + (first.nextSibling ? ' ' : '');
    else element.prepend(document.createTextNode(label));
  }
  for (const name of ['aria-label', 'placeholder', 'content']) {
    const attr = 'data-i18n-' + name;
    for (const element of document.querySelectorAll('[' + attr + ']'))
      element.setAttribute(name, t(element.getAttribute(attr)));
  }
  document.getElementById('language').value = locale;
}
