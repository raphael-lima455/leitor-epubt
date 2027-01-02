(function (global) {
  const synth = global.speechSynthesis;
  let voices = [];
  const pickedByLang = { pt: null, en: null };
  let run = 0;
  let timer;
  let resumePump;

  const langRegex = lang => (lang === 'en' ? /^en(?:[-_]|$)/i : /^pt(?:[-_]|$)/i);
  const isGoogleVoice = v =>
    /google|chrome os/i.test(v.name) ||
    /google|android/i.test(v.voiceURI) ||
    (!v.localService && !/microsoft/i.test(v.name));

  /* Substituições 1-para-1 (mesmo tamanho de string) para preservar os índices charIndex de destaque */
  function smoothText(text, mode) {
    if (mode === 'off') return text;

    const base = text
      .replace(/[•◦▪▸▹●○‣⁃■□◆◇·–—]/g, ' ')
      .replace(/(?<!\w)-(?!\w)/g, ' ')
      .replace(/\.{2,}/g, m => ' '.repeat(m.length))
      .replace(/[:;…]/g, ' ');

    if (mode === 'continuous') {
      return base
        .replace(/,/g, ' ')
        .replace(/(?<!\d)\.(?!\d)/g, ' ');
    }

    /* soft: troca pontos internos por vírgula e remove o ponto final do bloco */
    return base
      .replace(/(?<!\d)\.(?!\d)/g, ',')
      .replace(/,(\s*)$/, ' $1');
  }

  /* Luciana/Google funcionam no Chrome; Eddy/Flo/etc. aparecem no macOS mas muitas vezes não falam no navegador */
  function score(v, lang) {
    let n = 0;
    if (lang === 'en') {
      n = /^en[-_]US(?:[-_]|$)/i.test(v.lang)
        ? 8
        : /^en[-_]GB(?:[-_]|$)/i.test(v.lang)
          ? 7
          : /^en(?:[-_]|$)/i.test(v.lang)
            ? 5
            : 0;
      if (/google us english/i.test(v.name)) n += 12;
      else if (/google/i.test(v.name)) n += 6;
    } else {
      n = /^pt[-_]BR(?:[-_]|$)/i.test(v.lang) ? 8 : /^pt(?:[-_]|$)/i.test(v.lang) ? 5 : 0;
      if (/luciana/i.test(v.name)) n += 20;
      else if (/joana|google/i.test(v.name)) n += 6;
    }
    if (/natural|neural|premium|enhanced/i.test(v.name)) n += 2;
    if (v.localService) n += 1;
    if (
      /\((português|portuguese|english|inglês)/i.test(v.name) ||
      /eddy|flo|reed|rocko|sandy|shelley|grandma|grandpa/i.test(v.name)
    ) {
      n -= 10;
    }
    return n;
  }

  function loadVoices(opts = {}) {
    if (!synth) return;
    const { $, log } = global.App;
    const lang = global.I18n?.getLang() || 'pt';
    const re = langRegex(lang);
    const allVoices = synth.getVoices().slice();

    /* No inglês, mantém apenas as vozes do Google (incluindo variantes cloud/ChromeOS/Android) */
    voices = allVoices
      .filter(v => re.test(v.lang) && (lang === 'en' ? isGoogleVoice(v) : true))
      .sort((a, b) => score(b, lang) - score(a, lang));

    if (lang === 'en') {
      const skippedEn = allVoices.filter(v => re.test(v.lang) && !isGoogleVoice(v));
      if (skippedEn.length) {
        log(
          'vozes EN ignoradas (não Google):',
          skippedEn.map(v => v.name + ' [' + v.voiceURI + ']').join(', ')
        );
      }
    }

    log(
      'vozes encontradas (' + lang + '):',
      voices.length + '/' + allVoices.length,
      voices.map(v => v.name + (v.localService ? ' (local)' : ' (online)')).join(', ') ||
        'nenhuma para ' + lang
    );

    const select = $('voice');
    if (opts.forceFirst) {
      pickedByLang[lang] = null;
    }

    if (!voices.length) {
      const opt = new Option(global.I18n.t(lang === 'en' ? 'noVoiceEn' : 'noVoicePt'), '');
      opt.disabled = true;
      select.replaceChildren(opt);
      select.value = '';
      select.selectedIndex = 0;
      return;
    }

    select.replaceChildren(...voices.map(v => new Option(v.name + ' (' + v.lang + ')', v.voiceURI)));

    const saved = opts.forceFirst ? null : pickedByLang[lang];
    const luciana = lang === 'pt' ? voices.find(v => /luciana/i.test(v.name)) : null;
    if (saved && voices.some(v => v.voiceURI === saved)) {
      select.value = saved;
    } else if (!opts.forceFirst && luciana) {
      select.value = luciana.voiceURI;
    } else {
      select.selectedIndex = 0;
      select.value = voices[0].voiceURI;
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

  /* fala uma ou mais frases por vez conforme configuração (ajuda nas pausas do Google TTS) */
  function speak(i, id, retry) {
    const app = global.App;
    const { $, log } = app;
    const { t } = global.I18n;
    const cfg = global.Settings?.get() || { chunkSize: 1, sentencePause: 0, pauseMode: 'off' };
    const maxChars = Math.min(900, Math.max(260, cfg.chunkSize * 200));

    let end = i;
    const offs = [];
    let text = '';
    let sentencesSeen = 1;
    let currentSentence = app.words[i].s;
    while (end < app.words.length) {
      const w = app.words[end];
      if (w.s !== currentSentence) {
        if (sentencesSeen >= cfg.chunkSize || text.length >= maxChars) break;
        currentSentence = w.s;
        sentencesSeen++;
      }
      offs.push(text.length);
      text += w.t + ' ';
      end++;
    }

    const spokenText = smoothText(text, cfg.pauseMode || 'off');
    const u = new SpeechSynthesisUtterance(spokenText);
    const v = voices.find(item => item.voiceURI === $('voice').value);
    if (v) {
      u.voice = v;
      u.lang = v.lang;
    } else {
      u.lang = global.I18n.getLang() === 'en' ? 'en-US' : 'pt-BR';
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
      /* tenta outra voz do idioma selecionado, nunca uma que já falhou (Google primeiro) */
      const other = voices
        .filter(item => !tried.includes(item.voiceURI))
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
      const pauseMs = global.Settings?.get().sentencePause || 0;
      const advance = () => {
        if (id !== run) return;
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
      if (pauseMs > 0 && end < app.words.length) {
        timer = setTimeout(advance, pauseMs);
      } else {
        advance();
      }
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
      synth.onvoiceschanged = () => loadVoices();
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
      const lang = global.I18n?.getLang() || 'pt';
      const val = global.App.$('voice').value;
      if (val) pickedByLang[lang] = val;
    }
  };
})(window);
