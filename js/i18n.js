// Idioma del sitio (ES por defecto, EN opcional).
// El HTML y los JSON siguen en español; en inglés, este módulo traduce el DOM con el diccionario de i18n-en.js
// y vigila los cambios (carrito, tienda, ficha, errores) para traducir también lo que pinta JavaScript.
// Selector ES | EN en la cabecera de todas las páginas. Se recuerda en localStorage ('orq-lang') y acepta ?lang=en|es.
const KEY = 'orq-lang';
const LANGS = ['es', 'en'];

function readLang() {
  const q = new URLSearchParams(location.search).get('lang');
  let stored = null;
  try { if (LANGS.includes(q)) localStorage.setItem(KEY, q); stored = localStorage.getItem(KEY); } catch { /* sin almacenamiento */ }
  return LANGS.includes(q) ? q : LANGS.includes(stored) ? stored : 'es';
}

export const lang = readLang();
document.documentElement.lang = lang === 'en' ? 'en' : 'es-PE';

// --- Selector -------------------------------------------------------------------------------------------
function hrefFor(l) {
  const u = new URL(location.href);
  u.searchParams.set('lang', l);
  return u.pathname.split('/').pop() + u.search + u.hash;
}
function mountSwitch() {
  const inner = document.querySelector('.orq-header__inner');
  if (!inner || inner.querySelector('.orq-lang')) return;
  const box = document.createElement('div');
  box.className = 'orq-lang';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Idioma / Language');
  box.setAttribute('data-orq-i18n-skip', '');
  box.innerHTML = LANGS.map((l) => `<a class="orq-lang__opt" href="${hrefFor(l)}" hreflang="${l}" lang="${l}"${l === lang ? ' aria-current="true"' : ''} aria-label="${l === 'es' ? 'Español' : 'English'}">${l.toUpperCase()}</a>`).join('');
  box.addEventListener('click', (e) => {
    const a = e.target.closest('a[hreflang]'); if (!a) return;
    try { localStorage.setItem(KEY, a.hreflang); } catch { /* el parámetro ?lang basta */ }
  });
  const before = inner.querySelector('.orq-nav__toggle') || inner.querySelector('.orq-plate');
  if (before) inner.insertBefore(box, before); else inner.append(box);
}
mountSwitch();

// --- Traducción del DOM (solo en inglés) ------------------------------------------------------------------
const ATTRS = ['aria-label', 'title', 'alt', 'placeholder'];
const SKIP = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEXTAREA', 'CODE']);

function done() { document.documentElement.classList.remove('orq-translating'); }

if (lang !== 'en') done();
else {
  import('./i18n-en.js').then(({ translate }) => {
    const fix = (raw) => {
      const core = raw.replace(/\s+/g, ' ').trim();
      if (!core) return null;
      const t = translate(core);
      if (t == null || t === core) return null;
      return raw.match(/^\s*/)[0] + t + raw.match(/\s*$/)[0];
    };
    const skipped = (el) => !el || SKIP.has(el.tagName) || el.closest('[data-orq-i18n-skip]');
    const text = (n) => { if (skipped(n.parentElement)) return; const t = fix(n.nodeValue); if (t != null) n.nodeValue = t; };
    const attrs = (el) => {
      if (skipped(el)) return;
      ATTRS.forEach((a) => { const v = el.getAttribute(a); if (v) { const t = fix(v); if (t != null) el.setAttribute(a, t); } });
      if (el.tagName === 'META' && /^(description|og:title|og:description)$/.test(el.getAttribute('name') || el.getAttribute('property') || '')) {
        const t = fix(el.content); if (t != null) el.content = t;
      }
    };
    const walk = (root) => {
      if (root.nodeType === 3) { text(root); return; }
      if (root.nodeType !== 1) return;
      attrs(root);
      root.querySelectorAll('*').forEach(attrs);
      const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
      let n; while ((n = w.nextNode())) text(n);
    };
    walk(document.documentElement);
    const og = document.querySelector('meta[property="og:locale"]'); if (og) og.content = 'en_US';
    done();
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === 'characterData') text(m.target);
        else if (m.type === 'attributes') attrs(m.target);
        else m.addedNodes.forEach(walk);
      }
    }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS, 'content'] });
  }).catch(done);
}
