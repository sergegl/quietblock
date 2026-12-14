// Loaded in both the isolated picker and the worker. Never send query values,
// page links, or arbitrary request filters from the page to the worker.
(() => {
  const types = { img: 'image', iframe: 'sub_frame', video: 'media', audio: 'media' };
  const resources = 'img, iframe, video, audio';

  function parse(type, raw) {
    if (!Object.values(types).includes(type) || typeof raw !== 'string' || raw.length > 320) return null;
    let url;
    try { url = new URL(raw); } catch { return null; }
    // Only an ordinary, specific path. Refuse credentials, opaque IDs, signed
    // URLs, filter metacharacters, and endpoints distinguished by query data.
    if (!/^https?:$/.test(url.protocol) || url.username || url.password || url.hash ||
        !/^[a-z0-9.-]+$/.test(url.hostname) || !/^\/[a-z0-9._~/-]*[a-z0-9_-]$/i.test(url.pathname) ||
        /[0-9]{8,}|[a-f0-9]{16,}|[a-z0-9_-]{40,}/i.test(url.pathname)) return null;
    const cacheKey = url.search.match(/^\?(cb|cachebuster|cacheBust|rnd|_)=\d{1,16}$/)?.[1];
    if (url.search && !cacheKey) return null;
    return { type, url: url.origin + url.pathname, cacheKey: cacheKey || '' };
  }

  function read(el) {
    if (el.hasAttribute('srcdoc')) return null;
    const raw = el.currentSrc || (el.getAttribute('src')?.trim() && el.src);
    return parse(types[el.localName], raw);
  }

  function find(target) {
    const nodes = target.matches(resources) ? [target] : target.querySelectorAll(resources);
    if (nodes.length !== 1) return null;
    const item = nodes[0];
    const source = read(item);
    if (!source) return null;
    // A request filter cannot tell two DOM nodes using the same URL apart.
    for (const other of document.querySelectorAll(resources)) {
      if (other === item || types[other.localName] !== source.type) continue;
      if (read(other)?.url === source.url) return null;
    }
    return source;
  }

  globalThis.__quietBlockSource = { parse, find };
})();
