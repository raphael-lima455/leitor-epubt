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

  const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE']);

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

  async function readXml(zip, path, type = 'application/xml') {
    const entry = findZipEntry(zip, path);
    if (!entry) throw new Error('Arquivo ausente: ' + path);
    return new DOMParser().parseFromString(await entry.async('string'), type);
  }

  async function extractParts(rootNode, ctx) {
    const parts = [];
    let buffer = '';
    let bufferHeading = false;

    const flush = () => {
      const text = buffer.replace(/\s+/g, ' ').trim();
      if (text) {
        parts.push({ type: 'text', h: bufferHeading, t: text });
      }
      buffer = '';
      bufferHeading = false;
    };

    async function pushImage(rawSrc, alt, caption) {
      const url = await resolveImageUrl(ctx.zip, ctx.chapterPath, rawSrc, ctx.manifestTypes, ctx.imgCache);
      if (!url) return;
      flush();
      parts.push({
        type: 'image',
        src: url,
        alt: (alt || '').trim(),
        caption: (caption || '').replace(/\s+/g, ' ').trim()
      });
    }

    async function walk(node, inHeading) {
      if (node.nodeType === Node.TEXT_NODE) {
        buffer += node.nodeValue || '';
        if (inHeading) bufferHeading = true;
        return;
      }

      if (node.nodeType !== Node.ELEMENT_NODE) return;

      const tag = node.tagName.toUpperCase();
      if (SKIP_TAGS.has(tag)) return;

      if (tag === 'BR') {
        buffer += ' ';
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
            const before = parts.length;
            await pushImage(
              img.getAttribute('src') || img.getAttribute('data-src'),
              img.getAttribute('alt'),
              emitted === mediaCount ? caption : ''
            );
            if (parts.length > before) addedAny = true;
          }
          for (const svg of svgs) {
            emitted++;
            const before = parts.length;
            const titleEl = svg.getElementsByTagNameNS('*', 'title')[0];
            await pushImage(
              getSvgImageHref(svg),
              titleEl?.textContent || '',
              emitted === mediaCount ? caption : ''
            );
            if (parts.length > before) addedAny = true;
          }
          if (addedAny) return;
        }
      }

      const isBlock = BLOCK_TAGS.has(tag);
      const heading = inHeading || /^H[1-6]$/.test(tag);

      if (isBlock) flush();

      for (const child of node.childNodes) {
        await walk(child, heading);
      }

      if (isBlock) flush();
    }

    await walk(rootNode, false);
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
