(function (global) {
  const synth = global.speechSynthesis;
  let voices = [];
  let voicePicked = false;
  let run = 0;
  let timer;
  let resumePump;

  /* Luciana/Google funcionam no Chrome; Eddy/Flo/etc. aparecem no macOS mas muitas vezes não falam no navegador */
  function score(v) {
    let n = /^pt[-_]BR/i.test(v.lang) ? 8 : /^pt/i.test(v.lang) ? 5 : 0;
    if (/luciana/i.test(v.name)) n += 20;
    else if (/joana|google/i.test(v.name)) n += 6;
    if (/natural|neural|premium|enhanced/i.test(v.name)) n += 2;
    if (v.localService) n += 1;
    if (
      /\((português|portuguese)/i.test(v.name) ||
      /eddy|flo|reed|rocko|sandy|shelley|grandma|grandpa/i.test(v.name)
    ) {
      n -= 10;
    }
    return n;
  }

  function loadVoices() {
    if (!synth) return;
    const { $, log } = global.App;
    const keep = $('voice').value;
    voices = synth.getVoices().slice().sort((a, b) => score(b) - score(a));
    log(
      'vozes encontradas:',
      voices.length,
      voices
        .filter(v => /^pt/i.test(v.lang))
        .map(v => v.name + (v.localService ? ' (local)' : ' (online)'))
        .join(', ') || 'nenhuma em português'
    );
    $('voice').replaceChildren(...voices.map(v => new Option(v.name + ' (' + v.lang + ')', v.voiceURI)));
    const luciana = voices.find(v => /luciana/i.test(v.name));
    if (voicePicked && voices.some(v => v.voiceURI === keep)) {
      $('voice').value = keep;
    } else if (luciana) {
      $('voice').value = luciana.voiceURI;
    }
  }

  function start(i) {
    const app = global.App;
    const { $, log } = app;
    const { t } = global.I18n;
    log(
      'start: palavra',
      i,
      app.words[i]?.t,
      '| total',
      app.words.length,
      '| speaking',
      synth?.speaking,
      'pending',
      synth?.pending,
      'paused',
      synth?.paused
    );
    if (!synth || !app.words[i]) return;

    const busy = synth.speaking || synth.pending || synth.paused;
    run++;
    clearTimeout(timer);
    if (busy) synth.cancel();

    app.playing = true;
    $('play').textContent = t('pause');
    if (!resumePump) {
      resumePump = setInterval(() => {
        if (app.playing && synth) synth.resume();
      }, 8000);
    }

    const id = run;
    /* O Chrome pessoal descarta speak() fora do clique. Só atrasamos se havia fala para cancelar. */
    if (busy) {
      setTimeout(() => {
        if (id === run) speak(i, id);
      }, 120);
    } else {
      speak(i, id);
    }
  }

  /* fala uma frase por vez: evita que o navegador corte textos longos */
  function speak(i, id, retry) {
    const app = global.App;
    const { $, log } = app;
    const { t } = global.I18n;

    let end = i;
    const offs = [];
    let text = '';
    while (end < app.words.length && app.words[end].s === app.words[i].s) {
      offs.push(text.length);
      text += app.words[end].t + ' ';
      end++;
    }

    const u = new SpeechSynthesisUtterance(text);
    const v = voices.find(item => item.voiceURI === $('voice').value);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else {
      u.lang = 'pt-BR';
    }
    u.rate = +$('rate').value;
    u.volume = +$('vol').value;
    u.pitch = +$('pitch').value;

    let real = false;
    let started = false;

    const fail = why => {
      if (id === run) log('FALHA:', why, '| segunda tentativa?', !!retry);
      if (id !== run) return;

      const tried = [...(retry || []), u.voice?.voiceURI];
      /* tenta outra voz em português, nunca uma que já falhou (Google primeiro) */
      const other = voices
        .filter(item => /^pt/i.test(item.lang) && !tried.includes(item.voiceURI))
        .sort((a, b) => /google/i.test(b.name) - /google/i.test(a.name))[0];

      if (!other || tried.length >= 3) {
        stop();
        $('msg').textContent = t('voiceFail')(why);
        return;
      }

      $('voice').value = other.voiceURI;
      log('tentando outra voz:', other.name);
      run++;
      clearTimeout(timer);
      synth.cancel();
      const next = run;
      $('msg').textContent = t('voiceRetry');
      setTimeout(() => {
        if (next === run) speak(i, next, tried);
      }, 150);
    };

    setTimeout(() => {
      if (id !== run || started) return;
      if (synth.speaking || synth.pending) {
        started = true;
        return;
      }
      if (synth.paused) {
        synth.resume();
        return;
      }
      fail(t('noResponse'));
    }, 4000);

    /* vozes sem marcação de palavra: estima o tempo pelo tamanho */
    const guess = k => {
      if (id !== run || real || k >= end) return;
      app.mark(k);
      timer = setTimeout(() => guess(k + 1), (app.words[k].t.length * 65 + 90) / u.rate);
    };

    u.onstart = () => {
      if (id !== run) return;
      started = true;
      $('msg').textContent = '';
      log('onstart: a voz começou');
      app.mark(i);
      timer = setTimeout(() => guess(i), 600);
    };

    u.onboundary = e => {
      if (id !== run || (e.name && e.name !== 'word')) return;
      real = started = true;
      clearTimeout(timer);
      let k = offs.length - 1;
      while (k > 0 && offs[k] > e.charIndex) k--;
      app.mark(i + k);
    };

    u.onend = () => {
      log('onend', '| id atual?', id === run);
      if (id !== run) return;
      clearTimeout(timer);
      if (end < app.words.length) return speak(end, id);
      let next = +$('chap').value + 1;
      while (next < app.chapters.length) {
        app.show(next);
        if (app.words.length) return speak(0, id);
        next++;
      }
      stop();
      app.pos = 0;
    };

    u.onerror = e => {
      log('onerror:', e.error, '| id atual?', id === run);
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      fail(e.error);
    };

    log(
      'speak: voz',
      u.voice?.name || 'padrão',
      u.lang,
      '| volume',
      u.volume,
      'velocidade',
      u.rate,
      '| texto:',
      text.slice(0, 60)
    );
    global.utterance = u;
    if (synth.paused) synth.resume();
    synth.speak(u);

    setTimeout(() => {
      log(
        '500ms depois: speaking',
        synth.speaking,
        'pending',
        synth.pending,
        'paused',
        synth.paused,
        'começou?',
        started
      );
      if (id !== run || started || synth.speaking || synth.pending) return;
      log('ainda mudo, tentando speak de novo');
      synth.resume();
      synth.speak(u);
    }, 500);
  }

  function stop() {
    const app = global.App;
    run++;
    clearTimeout(timer);
    synth?.cancel();
    app.playing = false;
    app.$('play').textContent = global.I18n.t('play');
    if (resumePump) {
      clearInterval(resumePump);
      resumePump = null;
    }
  }

  function init() {
    if (synth) {
      loadVoices();
      synth.onvoiceschanged = loadVoices;
    }
  }

  global.TTS = {
    synth,
    init,
    loadVoices,
    start,
    speak,
    stop,
    markVoicePicked: () => {
      voicePicked = true;
    }
  };
})(window);
