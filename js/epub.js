(function (global) {
  const tags = (doc, name) => [...doc.getElementsByTagNameNS('*', name)];

  const MIME_BY_EXT = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    avif: 'image/avif',
    bmp: 'image/bmp'
  };

  const BLOCK_TAGS = new Set([
    'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
    'P', 'LI', 'BLOCKQUOTE', 'DIV', 'PRE',
    'TD', 'TH', 'DT', 'DD', 'FIGCAPTION',
    'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'MAIN', 'ASIDE', 'NAV', 'UL', 'OL', 'TABLE', 'TR'
  ]);

  const INLINE_CODE_TAGS = new Set(['CODE', 'KBD', 'SAMP', 'TT']);
  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);
  const CODE_BLOCK_CLASS_RE =
    /(?:^|\s)(codeblock|code-block|code_block|code-sample|code-snippet|sourcecode|source-code|programlisting|listing|hljs|prism|preformatted|computeroutput|kindle-code|code)(?:\s|$)/i;
  const LANG_CLASS_RE =
    /(?:^|\s)(?:language|lang)-([a-z0-9_+#.-]+)|(?:^|\s)brush:\s*([a-z0-9_+#.-]+)/i;
  const KNOWN_LANGS = new Set([
    'js', 'javascript', 'ts', 'typescript', 'py', 'python', 'java', 'c', 'cpp', 'csharp', 'cs',
    'go', 'rust', 'rb', 'ruby', 'php', 'swift', 'kotlin', 'scala', 'sql', 'html', 'xml', 'css',
    'scss', 'sass', 'json', 'yaml', 'yml', 'toml', 'bash', 'sh', 'shell', 'zsh', 'powershell',
    'dockerfile', 'makefile', 'markdown', 'md', 'graphql', 'r', 'dart', 'elixir', 'lua', 'perl'
  ]);

  let objectUrls = [];

  function revokeAssets() {
    for (const url of objectUrls) {
      URL.revokeObjectURL(url);
    }
    objectUrls = [];
  }

  function resolvePath(basePath, relativeHref) {
    if (!relativeHref) return '';
    const clean = relativeHref.split('#')[0].split('?')[0].trim();
    if (!clean) return '';
    try {
      const resolved = new URL(clean, 'http://x/' + basePath).pathname.slice(1);
      return decodeURIComponent(resolved);
    } catch {
      return clean.replace(/^\/+/, '');
    }
  }

  function guessMime(path, manifestTypes) {
    if (manifestTypes[path]) return manifestTypes[path];
    const ext = path.split('.').pop()?.toLowerCase() || '';
    return MIME_BY_EXT[ext] || 'application/octet-stream';
  }

  function findZipEntry(zip, targetPath) {
    if (!targetPath) return null;
    const direct = zip.file(targetPath);
    if (direct) return direct;

    const lower = targetPath.toLowerCase();
    const match = Object.keys(zip.files).find(name => {
      if (zip.files[name].dir) return false;
      return name.toLowerCase() === lower || decodeURIComponent(name).toLowerCase() === lower;
    });
    return match ? zip.file(match) : null;
  }

  async function resolveImageUrl(zip, chapterPath, rawSrc, manifestTypes, cache) {
    if (!rawSrc) return null;
    const src = rawSrc.trim();
    if (/^data:image\//i.test(src)) return src;
    if (/^https?:\/\//i.test(src)) return null;

    const zipPath = resolvePath(chapterPath, src);
    if (!zipPath) return null;
    if (cache.has(zipPath)) return cache.get(zipPath);

    const entry = findZipEntry(zip, zipPath);
    if (!entry) return null;

    const rawBlob = await entry.async('blob');
    const mime = guessMime(entry.name, manifestTypes);
    const typedBlob = rawBlob.type === mime ? rawBlob : new Blob([rawBlob], { type: mime });
    const url = URL.createObjectURL(typedBlob);
    objectUrls.push(url);
    cache.set(zipPath, url);
    return url;
  }

  function getSvgImageHref(svgEl) {
    const imgEl = svgEl.getElementsByTagNameNS('*', 'image')[0];
    if (!imgEl) return '';
    return (
      imgEl.getAttribute('href') ||
      imgEl.getAttribute('xlink:href') ||
      imgEl.getAttributeNS('http://www.w3.org/1999/xlink', 'href') ||
      ''
    );
  }

  function detectCodeLang(el) {
    const candidates = [el, el.querySelector('code'), el.querySelector('pre')].filter(Boolean);
    for (const node of candidates) {
      const dataLang =
        node.getAttribute('data-language') ||
        node.getAttribute('data-lang') ||
        node.getAttribute('data-code-language');
      if (dataLang) return dataLang.trim();

      const cls = node.getAttribute('class') || '';
      const match = cls.match(LANG_CLASS_RE);
      if (match) return (match[1] || match[2]).trim();

      for (const token of cls.split(/\s+/)) {
        if (KNOWN_LANGS.has(token.toLowerCase())) return token.toLowerCase();
      }
    }
    return '';
  }

  function readCodeText(el) {
    const clone = el.cloneNode(true);
    for (const br of clone.querySelectorAll('br')) {
      br.replaceWith('\n');
    }
    for (const skip of clone.querySelectorAll('script,style')) {
      skip.remove();
    }
    const raw = (clone.textContent || '').replace(/\r\n?/g, '\n');
    return raw.replace(/^\n+/, '').replace(/\s+$/, '');
  }

  function isCodeBlockElement(el) {
    const tag = el.tagName.toUpperCase();
    if (tag === 'PRE') return true;
    if (tag !== 'DIV' && tag !== 'P') return false;

    const cls = el.getAttribute('class') || '';
    if (!CODE_BLOCK_CLASS_RE.test(cls)) return false;

    if (tag === 'DIV' && el.querySelector('p,h1,h2,h3,h4,h5,h6,figure,ul,ol,table')) {
      return false;
    }
    return true;
  }

  async function readXml(zip, path, type = 'application/xml') {
    const entry = findZipEntry(zip, path);
    if (!entry) throw new Error(global.I18n.t('missingFile')(path));
    return new DOMParser().parseFromString(await entry.async('string'), type);
  }

  function normalizeRuns(rawRuns) {
    const runs = [];
    for (const seg of rawRuns) {
      const cleaned = seg.text.replace(/\s+/g, ' ');
      if (!cleaned) continue;
      if (cleaned === ' ' && !runs.length) continue;
      if (cleaned === ' ' && runs[runs.length - 1].text.endsWith(' ')) continue;

      if (runs.length && runs[runs.length - 1].code === seg.code) {
        runs[runs.length - 1].text += cleaned;
      } else {
        runs.push({ text: cleaned, code: seg.code });
      }
    }
    if (runs.length) {
      runs[0].text = runs[0].text.replace(/^\s+/, '');
      runs[runs.length - 1].text = runs[runs.length - 1].text.replace(/\s+$/, '');
    }
    return runs.filter(r => r.text.length);
  }

  async function extractParts(rootNode, ctx) {
    const parts = [];
    let rawRuns = [];
    let bufferHeading = false;

    const flush = () => {
      const runs = normalizeRuns(rawRuns);
      const text = runs.map(r => r.text).join('').replace(/\s+/g, ' ').trim();
      if (text) {
        parts.push({ type: 'text', h: bufferHeading, t: text, runs });
      }
      rawRuns = [];
      bufferHeading = false;
    };

    const appendText = (value, isCode, inHeading) => {
      if (!value) return;
      rawRuns.push({ text: value, code: isCode });
      if (inHeading) bufferHeading = true;
    };

    function pushCode(el, caption) {
      const code = readCodeText(el);
      if (!code) return false;
      flush();
      parts.push({
        type: 'code',
        code,
        lang: detectCodeLang(el),
        caption: (caption || '').replace(/\s+/g, ' ').trim()
      });
      return true;
    }

    async function pushImage(rawSrc, alt, caption) {
      const url = await resolveImageUrl(ctx.zip, ctx.chapterPath, rawSrc, ctx.manifestTypes, ctx.imgCache);
      if (!url) return false;
      flush();
      parts.push({
        type: 'image',
        src: url,
        alt: (alt || '').trim(),
        caption: (caption || '').replace(/\s+/g, ' ').trim()
      });
      return true;
    }

    async function walk(node, inHeading, inInlineCode) {
      if (node.nodeType === Node.TEXT_NODE) {
        appendText(node.nodeValue || '', inInlineCode, inHeading);
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.tagName.toUpperCase();
      if (SKIP_TAGS.has(tag)) return;

      if (tag === 'BR') {
        appendText(' ', inInlineCode, inHeading);
        return;
      }

      if (tag === 'IMG') {
        await pushImage(node.getAttribute('src') || node.getAttribute('data-src'), node.getAttribute('alt'), '');
        return;
      }

      if (tag === 'SVG') {
        const href = getSvgImageHref(node);
        if (href) {
          const titleEl = node.getElementsByTagNameNS('*', 'title')[0];
          await pushImage(href, titleEl?.textContent || node.getAttribute('aria-label') || '', '');
        }
        return;
      }

      if (tag === 'FIGURE') {
        const capEl = node.querySelector('figcaption');
        const caption = capEl ? capEl.textContent : '';
        const imgs = [...node.querySelectorAll('img')];
        const svgs = [...node.querySelectorAll('svg')].filter(s => getSvgImageHref(s));
        const mediaCount = imgs.length + svgs.length;

        if (mediaCount) {
          let emitted = 0;
          let addedAny = false;
          for (const img of imgs) {
            emitted++;
            const ok = await pushImage(
              img.getAttribute('src') || img.getAttribute('data-src'),
              img.getAttribute('alt'),
              emitted === mediaCount ? caption : ''
            );
            if (ok) addedAny = true;
          }
          for (const svg of svgs) {
            emitted++;
            const titleEl = svg.getElementsByTagNameNS('*', 'title')[0];
            const ok = await pushImage(
              getSvgImageHref(svg),
              titleEl?.textContent || '',
              emitted === mediaCount ? caption : ''
            );
            if (ok) addedAny = true;
          }
          if (addedAny) return;
        }

        const preEl = node.querySelector('pre');
        if (preEl && pushCode(preEl, caption)) {
          return;
        }
      }

      if (isCodeBlockElement(node)) {
        if (pushCode(node, '')) return;
      }

      const isBlock = BLOCK_TAGS.has(tag);
      const heading = inHeading || /^H[1-6]$/.test(tag);
      const inlineCode = inInlineCode || INLINE_CODE_TAGS.has(tag);

      if (isBlock) flush();

      for (const child of node.childNodes) {
        await walk(child, heading, inlineCode);
      }

      if (isBlock) flush();
    }

    await walk(rootNode, false, false);
    flush();
    return parts;
  }

  async function parse(file) {
    revokeAssets();
    const zip = await JSZip.loadAsync(file);
    const container = await readXml(zip, 'META-INF/container.xml');
    const root = tags(container, 'rootfile')[0].getAttribute('full-path');
    const opf = await readXml(zip, root);

    const items = {};
    const manifestTypes = {};
    for (const item of tags(opf, 'item')) {
      const id = item.getAttribute('id');
      const href = item.getAttribute('href');
      const mediaType = item.getAttribute('media-type');
      if (id && href) {
        items[id] = href;
        const resolved = resolvePath(root, href);
        if (resolved && mediaType) manifestTypes[resolved] = mediaType;
      }
    }

    const chapters = [];
    const imgCache = new Map();

    for (const ref of tags(opf, 'itemref')) {
      const href = items[ref.getAttribute('idref')];
      if (!href) continue;

      const chapterPath = resolvePath(root, href);
      const doc = await readXml(zip, chapterPath, 'text/html');
      const parts = await extractParts(doc.body, { zip, chapterPath, manifestTypes, imgCache });

      if (parts.length) {
        const heading = parts.find(b => b.type === 'text' && b.h);
        const firstText = parts.find(b => b.type === 'text');
        const fallback = parts.find(b => b.caption || b.alt);
        const rawTitle = heading?.t || firstText?.t || fallback?.caption || fallback?.alt || chapterPath.split('/').pop();
        chapters.push({
          title: rawTitle.slice(0, 60),
          parts
        });
      }
    }

    return { zip, chapters };
  }

  global.EpubParser = {
    tags,
    readXml,
    parse,
    revokeAssets
  };
})(window);
