// The lessons live in the book, not in this demo: links that would leave this file open there, in the language you are reading
addEventListener('click', (e) => {
  const a = e.target.closest?.('a[href]'), to = a?.getAttribute('href'); if (!a || to.startsWith('#')) return;
  const book = 'https://arashabadi.github.io/patoq/', lang = document.documentElement.lang === 'fa' ? 'fa' : 'en';
  if (to.startsWith(book)) a.href = to.replace(/patoq\/(en|fa)\//, `patoq/${lang}/`); else if (!/^[a-z]+:/.test(to)) a.href = book + lang + '/' + to.replace(/^(\.\.?\/)+/, '');
}, true);
