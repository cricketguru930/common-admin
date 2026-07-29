"use client";

/**
 * Get full image URL by combining image base URL with backend path.
 * Use stable paths (no per-request tokens or timestamps) so the browser can cache by URL.
 * @param {string} imagePath - The image path from backend (e.g., "/v123/ai-faceswap/filter/image.jpg")
 * @param {string} imageBaseUrl - Optional image base URL (if not provided, will use env variable)
 * @returns {string} Full image URL
 */
export const getImageUrl = (imagePath, imageBaseUrl = null) => {
  if (!imagePath) return "";

  if (imagePath.startsWith("http://") || imagePath.startsWith("https://")) {
    return imagePath;
  }

  const cleanPath = imagePath.startsWith("/") ? imagePath.slice(1) : imagePath;
  const baseUrl = imageBaseUrl || process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "";

  if (!baseUrl) return cleanPath;

  return `${baseUrl}/${cleanPath}`;
};

/**
 * Hook to get image URL using environment variable
 * This should be used in components that need to display images
 * Returns a function that can be called with imagePath
 */
export const useImageUrl = () => {
  const imageBaseUrl = process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "";
  
  return (imagePath) => getImageUrl(imagePath, imageBaseUrl);
};

/**
 * App / workspace icon URL: absolute `http(s)` unchanged; relative paths use CDN base (`getImageUrl`).
 * @param {string|null|undefined} image
 * @param {(path: string) => string} getImageUrlFn from `useImageUrl()`
 */
export function resolveAppIconSrc(image, getImageUrlFn) {
  const raw = String(image ?? "").trim();
  if (!raw) return "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) return raw;
  if (typeof getImageUrlFn === "function") {
    const u = getImageUrlFn(raw);
    return u || "";
  }
  return raw;
}

/**
 * Google Play (`play-lh.googleusercontent.com`) and similar CDNs often reject requests with a
 * foreign `Referer`. Use on `<img>` for app icons loaded from arbitrary URLs.
 */
export const appIconImgProps = { referrerPolicy: "no-referrer" };

