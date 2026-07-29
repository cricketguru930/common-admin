/** 1×1 transparent PNG — no network request; avoids onError loops */
const TRANSPARENT_PIXEL =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";

export function handleBrokenImage(e) {
  const el = e.currentTarget;
  el.onerror = null;
  el.src = TRANSPARENT_PIXEL;
}
