const $ = (id) => document.getElementById(id);
const languageKey = '92gts.language';
const assemblyColors = {
  slide: '#4d7cc9',
  barrel: '#d4892a',
  recoil: '#3fa36b',
  frame: '#8b9097',
  ctrl: '#9b5fc0',
  fcg: '#e0533d',
  mag: '#1f9fae',
  ammo: '#c9a24b',
};
let T, INFO, ASM;
function localize(code) {
  if (!Object.hasOwn(locales, code)) code = 'en';
  T = locales[code];
  INFO = Object.fromEntries(Object.entries(catalog).map(([key, data]) => [key, { ...data, ...T.entries[key] }]));
  ASM = Object.fromEntries(Object.entries(assemblyColors).map(([key, color], i) => [key, [T.groups[i], color]]));
  $('lang').value = code;
  document.documentElement.lang = code;
  document.title = 'Beretta 92GTS · ' + T.model;
  for (const el of document.querySelectorAll('[data-i]')) el.textContent = T[el.dataset.i];
  for (const el of document.querySelectorAll('[data-label]')) {
    const label = T[el.dataset.label];
    el.setAttribute('aria-label', label);
    if (el.tagName === 'BUTTON') el.title = label;
  }
  $('q').placeholder = T.find;
  $('c').setAttribute('aria-label', document.title);
}
let initialLanguage = 'en';
try {
  initialLanguage = localStorage.getItem(languageKey) || 'en';
} catch {}
localize(initialLanguage);
$('lang').onchange = (event) => {
  const code = event.target.value;
  try {
    localStorage.setItem(languageKey, code);
  } catch {}
  localize(code);
  document.dispatchEvent(new Event('languagechange'));
};
function showError() {
  const el = $('load');
  if (el) {
    el.dataset.i = 'failed';
    el.textContent = T.failed;
  }
}
window.addEventListener('error', showError);
