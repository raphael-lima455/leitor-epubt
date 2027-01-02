(function (global) {
  const STORAGE_KEY = 'reader-settings';
  const VALID_MODES = new Set(['off', 'soft', 'continuous']);
  const DEFAULTS = {
    chunkSize: 1,
    sentencePause: 0,
    pauseMode: 'off'
  };

  function clamp(val, min, max, fallback) {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      let pauseMode = DEFAULTS.pauseMode;
      if (VALID_MODES.has(raw.pauseMode)) {
        pauseMode = raw.pauseMode;
      } else if (raw.trimPeriod === true) {
        /* migra configuração anterior de quem já tentou reduzir pausas */
        pauseMode = 'continuous';
      }
      return {
        chunkSize: Math.round(clamp(raw.chunkSize, 1, 6, DEFAULTS.chunkSize)),
        sentencePause: Math.round(clamp(raw.sentencePause, 0, 1500, DEFAULTS.sentencePause) / 50) * 50,
        pauseMode
      };
    } catch {
      return { ...DEFAULTS };
    }
  }

  let state = load();

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      /* ignora falha de armazenamento em modo restrito */
    }
  }

  function renderValues() {
    const { $ } = global.App;
    const { t } = global.I18n;
    $('set-chunk').value = state.chunkSize;
    $('set-chunk-val').textContent = t('setChunkVal')(state.chunkSize);
    $('set-pause').value = state.sentencePause;
    $('set-pause-val').textContent = state.sentencePause + ' ms';
    const modeSel = $('set-pause-mode');
    modeSel.replaceChildren(
      new Option(t('setPauseModeOff'), 'off'),
      new Option(t('setPauseModeSoft'), 'soft'),
      new Option(t('setPauseModeContinuous'), 'continuous')
    );
    modeSel.value = state.pauseMode;
  }

  function side(open) {
    const { $ } = global.App;
    if (open) {
      global.BookSearch?.side(false);
    }
    $('settings-side').hidden = !open;
    document.body.classList.toggle('settings-open', open);
    if (open) $('set-chunk').focus();
  }

  function restartIfPlaying() {
    const app = global.App;
    if (app.playing) {
      global.TTS.start(app.pos);
    }
  }

  let applyTimer;
  function scheduleRestart() {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(restartIfPlaying, 250);
  }

  function init() {
    const { $ } = global.App;
    renderValues();

    $('set-chunk').oninput = () => {
      state.chunkSize = Math.round(clamp($('set-chunk').value, 1, 6, DEFAULTS.chunkSize));
      $('set-chunk-val').textContent = global.I18n.t('setChunkVal')(state.chunkSize);
      save();
    };
    $('set-chunk').onchange = scheduleRestart;

    $('set-pause').oninput = () => {
      state.sentencePause = Math.round(clamp($('set-pause').value, 0, 1500, DEFAULTS.sentencePause));
      $('set-pause-val').textContent = state.sentencePause + ' ms';
      save();
    };

    $('set-pause-mode').onchange = () => {
      const val = $('set-pause-mode').value;
      state.pauseMode = VALID_MODES.has(val) ? val : DEFAULTS.pauseMode;
      save();
      scheduleRestart();
    };

    $('set-reset').onclick = () => {
      state = { ...DEFAULTS };
      save();
      renderValues();
      scheduleRestart();
    };
  }

  global.Settings = {
    DEFAULTS,
    get: () => ({ ...state }),
    side,
    renderValues,
    init
  };
})(window);
