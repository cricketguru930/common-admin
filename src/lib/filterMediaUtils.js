/**
 * Playable video URL for admin filter cards / previews.
 * Absolute URLs are returned as-is; relative paths use the same base as images.
 * @param {Record<string, unknown>} filter
 * @param {(path: string) => string} getImageUrlFn from useImageUrl()
 * @param {{ withSeekHint?: boolean }} [opts] when `withSeekHint` is false, omit `#t=0.001` (e.g. when a real poster image is used)
 */
export function resolveFilterVideoSrc(filter, getImageUrlFn, opts = {}) {
  const withSeekHint = opts.withSeekHint !== false;
  const raw = String(filter?.videoUrl ?? "").trim();
  if (!raw) return "";
  let url =
    raw.startsWith("http://") || raw.startsWith("https://") ? raw : getImageUrlFn(raw);
  if (
    withSeekHint &&
    url &&
    /\.mp4(\?|$)/i.test(url) &&
    !url.includes("#")
  ) {
    url = `${url}#t=0.001`;
  }
  return url;
}

/**
 * Poster / still for video tiles: `videoThumbnail`, then legacy `image`.
 * @param {Record<string, unknown>} filter
 * @param {(path: string) => string} getImageUrlFn
 */
export function resolveFilterPosterSrc(filter, getImageUrlFn) {
  const thumb = String(filter?.videoThumbnail ?? "").trim();
  if (thumb) {
    return thumb.startsWith("http://") || thumb.startsWith("https://")
      ? thumb
      : getImageUrlFn(thumb);
  }
  const img = String(filter?.image ?? "").trim();
  if (img) {
    return img.startsWith("http://") || img.startsWith("https://")
      ? img
      : getImageUrlFn(img);
  }
  return "";
}

export function escapeHtmlAttr(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

const DEBUG_FILTER_MEDIA =
  typeof process !== "undefined" && process.env.NODE_ENV === "development";

function dbgFilterMedia(...args) {
  if (DEBUG_FILTER_MEDIA) console.log("[FilterVideoMedia]", ...args);
}

/** Muted hover preview: satisfies browser autoplay rules (starts decode / playback). */
export function playVideoOnHover(e) {
  const el = e?.currentTarget;
  if (!el || el.tagName !== "VIDEO") return;
  dbgFilterMedia("hover play", { src: (el.currentSrc || el.src || "").slice(0, 120) });
  el.muted = true;
  const p = el.play();
  if (p && typeof p.catch === "function") {
    p.catch((err) => {
      const msg = String(err?.message || err || "");
      // Benign race: pointer left the tile before play() finished — pause() wins.
      if (msg.includes("interrupted by a call to pause")) return;
      dbgFilterMedia("play() rejected", msg);
    });
  }
}

export function pauseVideoOnHoverLeave(e) {
  const el = e?.currentTarget;
  if (!el || el.tagName !== "VIDEO") return;
  dbgFilterMedia("hover leave pause", { src: (el.currentSrc || el.src || "").slice(0, 120) });
  el.pause();
  try {
    el.currentTime = 0;
  } catch (_) {
    /* ignore */
  }
}
