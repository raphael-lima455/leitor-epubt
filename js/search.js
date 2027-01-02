(function (global) {
  const norm = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  function search() {
    const app = global.App;
    const { $ } = app;
    const { t } = global.I18n;
    const q = norm($('q').value.trim().replace(/\s+/g, ' '));
    const box = $('hits');

    box.replaceChildren();
    $('count').textContent = '';

    if (!app.chapters.length) {
      $('count').textContent = t('searchFirst');
      return;
    }
    if (q.length < 2) return;

    let total = 0;
    let found = 0;

    app.chapters.forEach((chapter, chapterIndex) => {
      const textParts = chapter.parts.filter(p => p.type === 'text' && p.t);
      if (!textParts.length) return;
      const list = textParts.flatMap(p =>
        p.runs?.length
          ? p.runs.flatMap(r => r.text.split(/\s+/).filter(Boolean))
          : p.t.split(/\s+/).filter(Boolean)
      );
      const flat = list.map(norm);
      const text = flat.join(' ');

      let at = text.indexOf(q);
      let shown = 0;
      let here = 0;
      let word = 0;
      let from = 0;

      while (at >= 0) {
        here++;
        while (word < flat.length - 1 && from + flat[word].length < at) {
          from += flat[word].length + 1;
          word++;
        }
        if (shown < 20) {
          if (!shown) {
            const h = document.createElement('h3');
            h.textContent = chapterIndex + 1 + '. ' + chapter.title;
            box.append(h);
          }
          const btn = document.createElement('button');
          const targetWord = word;
          btn.textContent = '…' + list.slice(Math.max(0, targetWord - 4), targetWord + q.split(' ').length + 5).join(' ') + '…';
          btn.onclick = () => go(chapterIndex, targetWord);
          box.append(btn);
          shown++;
        }
        at = text.indexOf(q, at + q.length);
      }

      if (here) {
        total += here;
        found++;
      }
    });

    $('count').textContent = total ? t('searchCount')(total, found) : t('searchNone');
  }

  function go(chapterIndex, wordIndex) {
    const app = global.App;
    global.TTS.stop();
    app.show(chapterIndex);
    app.mark(wordIndex);
    app.words[wordIndex]?.el.scrollIntoView({ block: 'center' });
    if (innerWidth < 900) side(false);
  }

  function side(open) {
    const { $ } = global.App;
    if (open) {
      global.Settings?.side(false);
    }
    $('side').hidden = !open;
    document.body.classList.toggle('searching', open);
    if (open) $('q').focus();
  }

  function clear() {
    const { $ } = global.App;
    $('q').value = '';
    $('hits').replaceChildren();
    $('count').textContent = '';
  }

  global.BookSearch = {
    search,
    go,
    side,
    clear
  };
})(window);
