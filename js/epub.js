(function (global) {
  const tags = (doc, name) => [...doc.getElementsByTagNameNS('*', name)];

  async function readXml(zip, path, type = 'application/xml') {
    const entry = zip.file(path);
    if (!entry) throw new Error('Arquivo ausente: ' + path);
    return new DOMParser().parseFromString(await entry.async('string'), type);
  }

  async function parse(file) {
    const zip = await JSZip.loadAsync(file);
    const container = await readXml(zip, 'META-INF/container.xml');
    const root = tags(container, 'rootfile')[0].getAttribute('full-path');
    const opf = await readXml(zip, root);
    const items = Object.fromEntries(
      tags(opf, 'item').map(item => [item.getAttribute('id'), item.getAttribute('href')])
    );

    const chapters = [];
    const sel = 'h1,h2,h3,h4,h5,h6,p,li,blockquote,div,pre,td';

    for (const ref of tags(opf, 'itemref')) {
      const href = items[ref.getAttribute('idref')];
      if (!href) continue;

      const path = decodeURIComponent(new URL(href, 'http://x/' + root).pathname.slice(1));
      const doc = await readXml(zip, path, 'text/html');
      let blocks = [...doc.body.querySelectorAll(sel)].filter(el => !el.querySelector(sel));
      if (!blocks.length) blocks = [doc.body];

      const parts = blocks
        .map(el => ({
          h: /^H\d/.test(el.tagName),
          t: el.textContent.replace(/\s+/g, ' ').trim()
        }))
        .filter(b => b.t);

      if (parts.length) {
        chapters.push({
          title: (parts.find(b => b.h) || parts[0]).t.slice(0, 60),
          parts
        });
      }
    }

    return { zip, chapters };
  }

  global.EpubParser = {
    tags,
    readXml,
    parse
  };
})(window);
