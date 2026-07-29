"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import axiosInstance from "@/axiosInstance/axiosInstance";
import { Icon } from "@iconify/react";
import toast from "react-hot-toast";
import { useApp } from "@/context/AppContext";
import { useImageUrl } from "@/lib/imageUtils";

const PREVIEW_APPLY_KEY = "shuffleImportPreviewApply";
const PREVIEW_STORAGE_KEY = "shuffleImportPreview";
const SHUFFLE_DRAFT_KEY = "shuffleImportDraft";
const SHUFFLE_DELETED_BIN_KEY = "shuffleImportDeletedBin";

function parseUrlsFromText(text) {
  if (!text || !text.trim()) return [];
  const trimmed = text.trim();

  if (trimmed.startsWith("[")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed
          .map((item) => (typeof item === "string" ? item.trim() : String(item ?? "").trim()))
          .filter((s) => s.length > 0);
      }
    } catch {
      /* fall through */
    }
    const inner = trimmed.replace(/^\[/, "").replace(/\]$/, "").trim();
    if (inner) {
      return inner
        .split(",")
        .map((s) => s.trim().replace(/^["']|["']$/g, ""))
        .filter((s) => s.length > 0);
    }
    return [];
  }

  return trimmed
    .split(/[\n,]+/)
    .map((s) => s.trim().replace(/^["']|["']$/g, ""))
    .filter((s) => s.length > 0);
}

function uniqueUrls(urls) {
  const seen = new Set();
  const out = [];
  for (const u of urls) {
    const k = u.trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(k);
  }
  return out;
}

function shuffleInPlace(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function divideIntoParts(arr, parts) {
  const n = Math.max(1, Math.floor(Number(parts)) || 1);
  if (arr.length === 0) return Array.from({ length: n }, () => []);
  const len = arr.length;
  const base = Math.floor(len / n);
  const rem = len % n;
  const chunks = [];
  let start = 0;
  for (let i = 0; i < n; i++) {
    const size = base + (i < rem ? 1 : 0);
    chunks.push(arr.slice(start, start + size));
    start += size;
  }
  return chunks;
}

function getImagePayloadValue(fullUrl) {
  if (!fullUrl) return "";
  if (!fullUrl.startsWith("http://") && !fullUrl.startsWith("https://")) {
    return fullUrl.startsWith("/") ? fullUrl.slice(1) : fullUrl;
  }
  const imageBaseUrl = (process.env.NEXT_PUBLIC_IMAGE_BASE_URL || "").trim();
  if (imageBaseUrl) {
    const baseUrls = [`${imageBaseUrl}/`, imageBaseUrl];
    for (const baseUrl of baseUrls) {
      if (fullUrl.startsWith(baseUrl)) {
        return fullUrl.replace(baseUrl, "");
      }
    }
  }
  return fullUrl;
}

function isValidUrlCandidate(s) {
  const t = s.trim();
  if (!t) return false;
  if (/^https?:\/\//i.test(t)) return true;
  if (/^[\w\-./]+\.(jpg|jpeg|png|gif|webp|avif)(\?.*)?$/i.test(t)) return true;
  if (t.length > 2 && !/\s/.test(t)) return true;
  return false;
}

async function copyTextToClipboard(text) {
  const value = String(text ?? "");
  if (!value) return false;

  // Prefer modern Clipboard API when available.
  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return true;
    } catch {
      // fall back below
    }
  }

  // Fallback for environments where Clipboard API is blocked/unavailable.
  if (typeof document === "undefined") return false;
  try {
    const ta = document.createElement("textarea");
    ta.value = value;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.top = "-9999px";
    ta.style.left = "-9999px";
    document.body.appendChild(ta);
    ta.select();
    ta.setSelectionRange(0, ta.value.length);
    const ok = document.execCommand("copy");
    document.body.removeChild(ta);
    return Boolean(ok);
  } catch {
    return false;
  }
}

export default function ShuffleImportLayer() {
  const router = useRouter();
  const getImageUrl = useImageUrl();
  const { apps = [], selectedApp } = useApp();
  const [urlText, setUrlText] = useState("");
  const [divisions, setDivisions] = useState(3);
  const [shuffling, setShuffling] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sections, setSections] = useState(null);
  const [shuffledPreview, setShuffledPreview] = useState(null);
  const [showPreview, setShowPreview] = useState(false);
  const [categoriesByPackage, setCategoriesByPackage] = useState({});
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  /** URLs moved to bin (from preview or section list); session-persisted */
  const [deletedBin, setDeletedBin] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const binRaw = sessionStorage.getItem(SHUFFLE_DELETED_BIN_KEY);
      if (!binRaw) return [];
      const parsedBin = JSON.parse(binRaw);
      if (!Array.isArray(parsedBin)) return [];
      return uniqueUrls(parsedBin.map((x) => String(x ?? "").trim()).filter(Boolean));
    } catch {
      return [];
    }
  });
  const [importCategoryId, setImportCategoryId] = useState("");
  const [importingCategoryUrls, setImportingCategoryUrls] = useState(false);

  const parsed = useMemo(() => parseUrlsFromText(urlText), [urlText]);
  const unique = useMemo(() => uniqueUrls(parsed), [parsed]);
  const invalidEntries = useMemo(() => {
    return parsed.filter((u) => !isValidUrlCandidate(u));
  }, [parsed]);

  const defaultPackage = selectedApp?.packageName || (apps[0]?.packageName ?? "");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await axiosInstance.get("admin/category/grouped-by-app");
        const by = res?.data?.data?.byPackage;
        if (!cancelled && by && typeof by === "object") {
          setCategoriesByPackage(by);
        }
      } catch {
        if (!cancelled) toast.error("Could not load categories (app-wise). You can still type a category name.");
      } finally {
        if (!cancelled) setCategoriesLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    try {
      sessionStorage.setItem(SHUFFLE_DELETED_BIN_KEY, JSON.stringify(deletedBin));
    } catch {
      /* ignore */
    }
  }, [deletedBin]);

  useEffect(() => {
    try {
      const draftRaw = sessionStorage.getItem(SHUFFLE_DRAFT_KEY);
      if (draftRaw) {
        const draft = JSON.parse(draftRaw);
        sessionStorage.removeItem(SHUFFLE_DRAFT_KEY);
        if (draft.urlText != null) setUrlText(String(draft.urlText));
        if (draft.divisions != null) setDivisions(draft.divisions);
        if (draft.sections !== undefined) setSections(draft.sections);
        if (draft.shuffledPreview !== undefined) setShuffledPreview(draft.shuffledPreview);
        if (draft.showPreview !== undefined) setShowPreview(draft.showPreview);
        if (Array.isArray(draft.deletedBin)) {
          setDeletedBin((prev) => uniqueUrls([...prev, ...draft.deletedBin.map((x) => String(x ?? "").trim())]));
        }
      }
    } catch {
      /* ignore */
    }

    try {
      const raw = sessionStorage.getItem(PREVIEW_APPLY_KEY);
      if (!raw) return;
      sessionStorage.removeItem(PREVIEW_APPLY_KEY);
      const data = JSON.parse(raw);
      if (data.mode === "deletedBin" && Array.isArray(data.urls)) {
        setDeletedBin(uniqueUrls(data.urls.map((x) => String(x ?? "").trim()).filter(Boolean)));
        toast.success("Removed URLs list updated.");
      } else {
        if (Array.isArray(data.deletedUrls) && data.deletedUrls.length) {
          setDeletedBin((prev) => uniqueUrls([...prev, ...data.deletedUrls.map((x) => String(x ?? "").trim())]));
        }
        if (data.mode === "input" && Array.isArray(data.urls)) {
          const nextText = data.urls.length ? data.urls.join("\n") : "";
          setUrlText(nextText);
          setSections(null);
          setShuffledPreview(null);
          setShowPreview(false);
          toast("URL list updated — shuffle again to rebuild sections.", { icon: "ℹ️" });
        } else if (data.mode === "section" && data.sectionId && Array.isArray(data.urls)) {
          setSections((prev) =>
            prev ? prev.map((s) => (s.id === data.sectionId ? { ...s, imageUrls: data.urls } : s)) : prev
          );
          toast.success("Section images updated.");
        }
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- restore draft + apply preview once on mount
  }, []);

  const categoriesForPackage = useCallback(
    (packageName) => {
      const key = String(packageName || "").trim();
      const list = categoriesByPackage[key];
      return Array.isArray(list) ? list : [];
    },
    [categoriesByPackage]
  );

  const categoriesForSelectedApp = useMemo(
    () => categoriesForPackage(defaultPackage),
    [categoriesForPackage, defaultPackage]
  );

  const handleCategoryImportSelect = async (categoryId) => {
    if (!categoryId) return;
    setImportCategoryId(categoryId);
    setImportingCategoryUrls(true);
    try {
      const res = await axiosInstance.get(`admin/category/${categoryId}/filter-image-urls`);
      const raw = Array.isArray(res?.data?.data?.imageUrls) ? res.data.data.imageUrls : [];
      const normalized = raw
        .map((u) => {
          const s = String(u ?? "").trim();
          if (!s) return "";
          return getImagePayloadValue(s) || s;
        })
        .filter(Boolean);
      const existing = uniqueUrls(parseUrlsFromText(urlText));
      const merged = uniqueUrls([...existing, ...normalized]);
      const added = merged.length - existing.length;
      setUrlText(merged.join("\n"));
      if (sections || shuffledPreview) {
        setSections(null);
        setShuffledPreview(null);
        setShowPreview(false);
        toast("Shuffled groups were cleared — run Shuffle again after importing URLs.", { icon: "ℹ️" });
      }
      if (added > 0) {
        toast.success(`Added ${added} URL${added === 1 ? "" : "s"} from category`);
      } else if (normalized.length > 0) {
        toast("All filter URLs from this category were already in the list", { icon: "ℹ️" });
      } else {
        toast("This category has no filter images yet", { icon: "ℹ️" });
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.message || "Could not load filter URLs");
    } finally {
      setImportingCategoryUrls(false);
      setImportCategoryId("");
    }
  };

  const persistDraftAndGoPreview = (previewPayload) => {
    try {
      sessionStorage.setItem(
        SHUFFLE_DRAFT_KEY,
        JSON.stringify({
          urlText,
          divisions,
          sections,
          shuffledPreview,
          showPreview,
          deletedBin,
        })
      );
      sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(previewPayload));
    } catch {
      toast.error("Could not open preview.");
      return;
    }
    router.push("/shuffle-import/preview");
  };

  const openInputImagePreview = () => {
    if (unique.length === 0) {
      toast.error("Add at least one URL to preview.");
      return;
    }
    persistDraftAndGoPreview({
      mode: "input",
      urls: [...unique],
      title: "Input URLs",
      packageName: "",
    });
  };

  const openSectionImagePreview = (sec, partIndex) => {
    if (!sec?.imageUrls?.length) {
      toast.error("This section has no URLs.");
      return;
    }
    persistDraftAndGoPreview({
      mode: "section",
      sectionId: sec.id,
      urls: [...sec.imageUrls],
      title: `Part ${partIndex + 1}`,
      packageName: sec.packageName || "",
    });
  };

  const openDeletedBinPreview = () => {
    if (deletedBin.length === 0) {
      toast.error("No removed URLs to preview.");
      return;
    }
    persistDraftAndGoPreview({
      mode: "deletedBin",
      urls: [...deletedBin],
      title: "Removed URLs",
      packageName: "",
    });
  };

  const runShuffle = useCallback(async () => {
    if (unique.length === 0) {
      toast.error("Add at least one URL (comma, newline, or JSON array).");
      return;
    }
    const n = Math.min(50, Math.max(1, Math.floor(Number(divisions)) || 1));
    if (n > unique.length) {
      toast.error(`Number of divisions (${n}) cannot exceed URL count (${unique.length}).`);
      return;
    }

    setShuffling(true);
    setShuffledPreview(null);
    setSections(null);
    setShowPreview(false);

    await new Promise((r) => setTimeout(r, 380));

    const shuffled = shuffleInPlace(unique);
    setShuffledPreview(shuffled);
    setShowPreview(true);

    const chunks = divideIntoParts(shuffled, n);
    const next = chunks.map((urls, idx) => ({
      id: `sec-${Date.now()}-${idx}`,
      packageName: defaultPackage,
      categoryName: `Shuffle batch · Part ${idx + 1}`,
      categoryPickId: "",
      imageUrls: urls.map((u) => getImagePayloadValue(u) || u.trim()),
    }));

    setSections(next);
    setShuffling(false);
    toast.success(`Shuffled ${unique.length} URLs into ${n} groups.`);
  }, [unique, divisions, defaultPackage]);

  const updateSection = (id, patch) => {
    setSections((prev) =>
      prev ? prev.map((s) => (s.id === id ? { ...s, ...patch } : s)) : prev
    );
  };

  const moveSectionUrlToBin = (secId, urlIndex) => {
    setSections((prev) =>
      (prev || []).map((s) => {
        if (s.id !== secId) return s;
        const next = [...(s.imageUrls || [])];
        const removed = next[urlIndex];
        if (removed == null) return s;
        next.splice(urlIndex, 1);
        setDeletedBin((d) => uniqueUrls([...d, removed]));
        return { ...s, imageUrls: next };
      })
    );
    toast.success("Moved to removed list");
  };

  const copyAllDeletedBin = useCallback(async () => {
    if (!deletedBin.length) return;
    const lines = deletedBin.map((u) => (getImageUrl(u) || String(u).trim()).trim()).filter(Boolean);
    const uniqueLines = uniqueUrls(lines);
    if (!uniqueLines.length) {
      toast.error("No URLs to copy");
      return;
    }
    // Copy as JSON array format for direct reuse.
    const text = JSON.stringify(uniqueLines, null, 2);
    const ok = await copyTextToClipboard(text);
    if (ok) toast.success(`Copied ${uniqueLines.length} URL(s) as array`);
    else toast.error("Could not copy");
  }, [deletedBin, getImageUrl]);

  const clearDeletedBin = useCallback(() => {
    if (!deletedBin.length) return;
    if (!window.confirm("Delete all URLs from Removed URLs list?")) return;
    setDeletedBin([]);
    toast.success("Removed URLs list cleared");
  }, [deletedBin.length]);

  const finalSubmit = async () => {
    if (!sections?.length) {
      toast.error("Shuffle first to create sections.");
      return;
    }
    for (let i = 0; i < sections.length; i++) {
      const s = sections[i];
      if (!String(s.packageName || "").trim()) {
        toast.error(`Section ${i + 1}: select an app.`);
        return;
      }
      if (!String(s.categoryName || "").trim()) {
        toast.error(`Section ${i + 1}: enter a category name.`);
        return;
      }
      if (!s.imageUrls?.length) {
        toast.error(`Section ${i + 1}: has no URLs.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const payload = {
        sections: sections.map((s) => ({
          packageName: String(s.packageName).trim(),
          categoryName: String(s.categoryName).trim(),
          imageUrls: s.imageUrls.map((u) => getImagePayloadValue(u) || String(u).trim()),
        })),
      };

      const res = await axiosInstance.post("admin/filter/shuffle-import", payload, { timeout: 120000 });
      const d = res?.data?.data ?? {};
      const cc = d.categoriesCreated ?? 0;
      const fc = d.filtersCreated ?? 0;
      const errs = d.sectionErrors || [];

      if (errs.length && cc === 0) {
        toast.error(errs[0] || res?.data?.message || "Import failed");
        return;
      }

      let msg = `Created ${cc} categor${cc === 1 ? "y" : "ies"} and ${fc} filter${fc === 1 ? "" : "s"}.`;
      if (errs.length) msg += ` ${errs.length} section note(s) — check response.`;
      toast.success(msg);

      setSections(null);
      setShuffledPreview(null);
      setShowPreview(false);
      setUrlText("");
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <style>{`
        /* ── Layout ── */
        .si-wrap {
          max-width: 1140px;
          margin: 0 auto;
          position: relative;
          isolation: isolate;
          padding-bottom: 6px;
        }
        .si-wrap::before {
          content: "";
          position: absolute;
          inset: -6px -12px auto;
          height: 340px;
          background:
            radial-gradient(circle at 8% 10%, rgba(56, 189, 248, 0.22), transparent 52%),
            radial-gradient(circle at 92% 8%, rgba(110, 231, 183, 0.2), transparent 44%),
            radial-gradient(circle at 50% -30%, rgba(96, 165, 250, 0.22), transparent 48%);
          pointer-events: none;
          z-index: -1;
          filter: blur(2px);
        }

        /* ── Shared card ── */
        .si-card {
          background:
            linear-gradient(150deg, rgba(255,255,255,0.98) 0%, rgba(248,252,255,0.97) 100%);
          border: 1px solid #dbe8ff;
          border-radius: 18px;
          padding: 1.2rem;
          box-shadow:
            0 12px 36px rgba(23, 37, 84, 0.08),
            inset 0 1px 0 rgba(255,255,255,0.9);
          backdrop-filter: blur(8px);
          position: relative;
          overflow: hidden;
        }
        .si-card::after {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(120deg, rgba(59,130,246,0.06), transparent 42%);
          pointer-events: none;
          opacity: 0.65;
        }
        .si-card > * { position: relative; z-index: 1; }
        .si-card--command {
          border-color: #c4dcff;
          background:
            linear-gradient(150deg, rgba(245,250,255,0.98) 0%, rgba(235,245,255,0.95) 100%);
          box-shadow:
            0 16px 34px rgba(15, 23, 42, 0.1),
            inset 0 1px 0 rgba(255,255,255,0.92);
        }

        /* ── Step indicators ── */
        .si-step-num {
          width: 30px; height: 30px; border-radius: 10px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 0.78rem; font-weight: 700; color: #fff; flex-shrink: 0;
          box-shadow: 0 8px 18px rgba(59,130,246,0.28);
        }
        .si-step-title {
          font-size: 0.88rem; font-weight: 700; color: #0f172a;
          line-height: 1.3; letter-spacing: -0.01em;
        }
        .si-step-desc  { font-size: 0.78rem; color: #5b6981; line-height: 1.4; margin: 0; }

        /* ── Animations ── */
        .si-enter { animation: siFadeUp 0.45s cubic-bezier(.22,1,.36,1) both; }
        @keyframes siFadeUp { from { opacity: 0; transform: translateY(12px); } to { opacity: 1; transform: translateY(0); } }

        /* ── Shuffle button ── */
        .si-shuffle-btn {
          min-width: 156px;
          position: relative;
          overflow: hidden;
          border-radius: 12px;
          font-weight: 700;
          border: none;
          background: linear-gradient(135deg, #2563eb 0%, #06b6d4 100%);
          box-shadow: 0 12px 24px rgba(37,99,235,0.24);
        }
        .si-shuffle-btn:hover:not(:disabled) { transform: translateY(-1px); }
        .si-shuffle-btn.is-busy::after {
          content: ""; position: absolute; inset: 0;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,0.35), transparent);
          animation: siShine 1s ease infinite;
        }
        .si-shuffle-layout {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
          width: 100%;
        }
        .si-shuffle-controls {
          display: flex;
          align-items: flex-end;
          gap: 0.7rem;
          flex-wrap: wrap;
        }
        .si-shuffle-groups {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
        }
        .si-shuffle-groups .si-input {
          width: 84px;
          height: 40px;
        }
        .si-shuffle-trigger {
          height: 40px;
          min-width: 152px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
        }
        .si-preview-panel {
          background: linear-gradient(160deg, #f4f9ff 0%, #ecf4ff 100%);
          border: 1px solid #d5e5ff;
          border-radius: 12px;
        }
        @media (min-width: 768px) {
          .si-shuffle-layout {
            grid-template-columns: minmax(220px, 1fr) auto;
            align-items: center;
          }
          .si-shuffle-controls {
            flex-wrap: nowrap;
          }
        }
        @keyframes siShine { from { transform: translateX(-100%); } to { transform: translateX(100%); } }

        /* ── Stat chips ── */
        .si-chip {
          display: inline-flex; align-items: center; gap: 0.3rem;
          font-size: 0.75rem; font-weight: 700; padding: 0.28rem 0.68rem;
          border-radius: 999px; font-variant-numeric: tabular-nums;
          border: 1px solid transparent;
          backdrop-filter: blur(4px);
        }
        .si-chip--ok   { background: #e8fff4; color: #0f8a4a; border-color: #b6f0d1; }
        .si-chip--warn { background: #fff8e6; color: #a16207; border-color: #fde7b0; }
        .si-chip--err  { background: #ffedf2; color: #c02449; border-color: #ffc8d4; }
        .si-chip--mute { background: #f3f7ff; color: #64748b; border-color: #dbe7ff; }

        /* ── URL pills in groups ── */
        .si-url-pill {
          font-size: 0.72rem; word-break: break-all;
          background: linear-gradient(140deg, #f7fbff 0%, #edf5ff 100%);
          border: 1px solid #dce9ff;
          border-radius: 10px;
          padding: 0.4rem 0.58rem; margin-bottom: 0.35rem;
          transition: all 0.18s ease;
        }
        .si-url-pill:hover { border-color: #bfd5ff; background: #f0f6ff; }

        /* ── Textarea ── */
        .si-textarea {
          font-family: 'SF Mono', 'Cascadia Code', 'Fira Code', monospace;
          font-size: 0.79rem; line-height: 1.55;
          border: 1.5px solid #cfe0ff; border-radius: 12px;
          padding: 0.88rem 1rem;
          background: rgba(250, 253, 255, 0.98);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.88);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
          resize: vertical;
        }
        .si-textarea:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59,130,246,0.14);
          outline: none;
        }

        /* ── Preview / action buttons ── */
        .si-action-btn {
          border-radius: 10px; font-weight: 700; font-size: 0.8rem;
          padding: 0.48rem 0.95rem;
          transition: transform 0.16s ease, box-shadow 0.22s ease, border-color 0.16s ease;
        }
        .si-action-btn:hover:not(:disabled) { transform: translateY(-1px); box-shadow: 0 8px 20px rgba(59,130,246,0.18); }
        .si-action-btn:disabled { opacity: 0.52; cursor: not-allowed; }
        .si-action-btn.btn-outline-primary {
          border-color: #8fbcff;
          color: #2563eb;
          background: linear-gradient(180deg, #ffffff, #f6faff);
        }
        .si-action-btn.btn-outline-secondary {
          border-color: #d8e4ff;
          color: #51607a;
          background: linear-gradient(180deg, #ffffff, #f8faff);
        }

        /* ── Groups horizontal scroller ── */
        .si-groups-scroller {
          overflow-x: auto; overflow-y: visible;
          padding: 4px 2px 14px; margin: 0 -2px;
          -webkit-overflow-scrolling: touch;
          scroll-snap-type: x proximity; scrollbar-width: thin;
        }
        .si-groups-scroller::-webkit-scrollbar { height: 7px; }
        .si-groups-scroller::-webkit-scrollbar-thumb {
          background: linear-gradient(90deg, rgba(37,99,235,0.45), rgba(6,182,212,0.45));
          border-radius: 999px;
        }
        .si-groups-track { display: flex; flex-wrap: nowrap; gap: 1rem; align-items: stretch; }
        .si-group-slide { flex: 0 0 auto; width: min(380px, calc(100vw - 2rem)); scroll-snap-align: start; }
        @media (min-width: 768px)  { .si-group-slide { width: 360px; } }
        @media (min-width: 1200px) { .si-group-slide { width: 400px; } }

        /* ── Group card ── */
        .si-group-card {
          background: linear-gradient(160deg, #ffffff 0%, #f7fbff 100%);
          border: 1.5px solid #d5e4ff; border-radius: 14px;
          padding: 1.15rem; height: 100%;
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.95);
          transition: border-color 0.2s ease, box-shadow 0.25s ease, transform 0.18s ease;
        }
        .si-group-card:hover {
          transform: translateY(-1px);
          border-color: #9cc4ff;
          box-shadow: 0 12px 28px rgba(37,99,235,0.11);
        }

        /* ── Divider ── */
        .si-divider {
          height: 1px;
          background: linear-gradient(90deg, rgba(59,130,246,0.18), rgba(59,130,246,0.04));
          margin: 0;
          border: none;
        }

        /* ── Select/Input override ── */
        .si-select,
        .si-input {
          border: 1.5px solid #cfdef8; border-radius: 10px; font-size: 0.82rem;
          padding: 0.45rem 0.75rem;
          background: rgba(252, 254, 255, 0.98);
          box-shadow: inset 0 1px 0 rgba(255,255,255,0.9);
          transition: border-color 0.2s ease, box-shadow 0.2s ease;
        }
        .si-select:focus,
        .si-input:focus {
          border-color: #3b82f6;
          box-shadow: 0 0 0 4px rgba(59,130,246,0.14);
          outline: none;
        }

        /* ── Hero header ── */
        .si-hero {
          position: relative;
          border-radius: 18px;
          padding: 0.95rem 1.2rem;
          background:
            linear-gradient(130deg, #03132f 0%, #0d2a5f 34%, #074d62 66%, #0a6d7a 100%);
          color: #eaf4ff;
          overflow: hidden;
          border: 1px solid rgba(120, 200, 255, 0.35);
          box-shadow:
            0 24px 46px rgba(3, 19, 47, 0.38),
            inset 0 1px 0 rgba(190, 230, 255, 0.25);
        }
        .si-hero::before {
          content: "";
          position: absolute; inset: 0;
          background:
            radial-gradient(circle at 7% 18%, rgba(119, 215, 255, 0.24), transparent 35%),
            radial-gradient(circle at 84% 22%, rgba(34, 211, 238, 0.24), transparent 42%),
            linear-gradient(180deg, rgba(255,255,255,0.02), rgba(255,255,255,0));
          pointer-events: none;
        }
        .si-hero::after {
          content: "";
          position: absolute;
          inset: 0;
          pointer-events: none;
          opacity: 0.16;
          background-image:
            linear-gradient(rgba(148, 197, 255, 0.2) 1px, transparent 1px),
            linear-gradient(90deg, rgba(148, 197, 255, 0.14) 1px, transparent 1px);
          background-size: 24px 24px;
          mask-image: linear-gradient(to bottom, rgba(255,255,255,0.85), transparent 85%);
        }
        .si-hero-title {
          font-size: 0.9rem; font-weight: 700; letter-spacing: 0.02em;
          line-height: 1.2; margin: 0; position: relative; text-transform: uppercase;
          color: #dff6ff;
        }
        .si-hero-desc {
          font-size: 0.74rem; color: #b9dcf2; line-height: 1.4;
          margin: 0.18rem 0 0; max-width: 34rem; position: relative;
        }
        .si-hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 0.4rem;
          margin-bottom: 0.18rem;
          padding: 0.2rem 0.5rem;
          font-size: 0.61rem;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #b6ecff;
          background: rgba(110, 231, 255, 0.12);
          border: 1px solid rgba(110, 231, 255, 0.3);
          border-radius: 999px;
        }
        .si-hero-steps {
          display: flex; gap: 0.35rem; flex-wrap: wrap;
          margin-top: 0.5rem; position: relative;
        }
        .si-hero-step-pill {
          display: inline-flex; align-items: center; gap: 0.3rem;
          background: rgba(6, 182, 212, 0.14);
          border: 1px solid rgba(125, 211, 252, 0.35);
          border-radius: 999px;
          padding: 0.18rem 0.56rem;
          font-size: 0.66rem; font-weight: 700; color: #e4f7ff;
        }
        .si-hero-step-pill .si-step-dot {
          width: 16px; height: 16px; border-radius: 5px;
          display: inline-flex; align-items: center; justify-content: center;
          font-size: 0.58rem; font-weight: 800;
          background: rgba(125, 211, 252, 0.28);
          color: #ffffff;
        }
        .si-hero-pattern {
          position: absolute; right: -28px; top: -28px;
          width: 140px; height: 140px;
          border: 22px solid rgba(186, 230, 253, 0.28);
          border-radius: 50%;
          pointer-events: none;
        }
        @media (min-width: 768px) {
          .si-wrap { max-width: 1160px; }
          .si-card { padding: 1.25rem 1.3rem; }
          .si-hero { padding: 1rem 1.3rem; }
          .si-hero-title { font-size: 0.94rem; }
          .si-hero-pattern { width: 172px; height: 172px; right: -30px; top: -30px; }
        }
      `}</style>

      <div className="si-wrap">

        {/* ═══════════ HERO HEADER ═══════════ */}
        <div className="si-hero mb-3 si-enter">
          <div className="si-hero-pattern" />
          <div className="d-flex align-items-center gap-2">
            <div
              className="d-none d-sm-flex align-items-center justify-content-center flex-shrink-0"
              style={{
                width: 40, height: 40, borderRadius: 11,
                background: "linear-gradient(145deg, rgba(125,211,252,0.2), rgba(34,211,238,0.18))",
                backdropFilter: "blur(8px)",
                border: "1px solid rgba(125,211,252,0.36)",
                boxShadow: "0 10px 24px rgba(6,182,212,0.2)",
              }}
            >
              <Icon icon="mdi:atom-variant" style={{ fontSize: 21, color: "#e4f7ff" }} />
            </div>
            <div style={{ position: "relative", flex: 1, minWidth: 0 }}>
              <div className="d-flex align-items-center justify-content-between flex-wrap gap-2">
                <div>
                  <span className="si-hero-badge">
                    <Icon icon="mdi:flask-outline" style={{ fontSize: 12 }} />
                    Scientist workflow
                  </span>
                  <h6 className="si-hero-title">Shuffle import</h6>
                  <p className="si-hero-desc">Sequence images, randomize sets, and deploy categories with lab-grade precision.</p>
                </div>
                <div className="si-hero-steps" style={{ marginTop: 0 }}>
                  <span className="si-hero-step-pill"><span className="si-step-dot">1</span> Add URLs</span>
                  <span className="si-hero-step-pill"><span className="si-step-dot">2</span> Shuffle</span>
                  <span className="si-hero-step-pill"><span className="si-step-dot">3</span> Submit</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ═══════════ STEP 1 — URL SOURCE ═══════════ */}
        <div className="si-card mb-3 si-enter" style={{ animationDelay: "0.05s" }}>
          <div className="d-flex align-items-start gap-3 mb-3">
            <div className="si-step-num" style={{ background: "linear-gradient(135deg, #6C5CE7, #487FFF)" }}>1</div>
            <div className="flex-grow-1" style={{ minWidth: 0 }}>
              <div className="si-step-title">Add image URLs</div>
              <p className="si-step-desc">Paste URLs manually or import all filter images from an existing category.</p>
            </div>
          </div>

          {/* Import from category */}
          <div className="d-flex flex-column flex-sm-row align-items-start align-items-sm-end gap-3 mb-3">
            <div className="flex-grow-1 w-100">
              <label htmlFor="shuffle-import-category" className="form-label mb-1" style={{ fontSize: "0.78rem", fontWeight: 600, color: "#475569" }}>
                Import from category
                {importingCategoryUrls && (
                  <span className="ms-2">
                    <span className="spinner-border spinner-border-sm text-primary" style={{ width: "0.6rem", height: "0.6rem" }} />
                  </span>
                )}
              </label>
              <select
                id="shuffle-import-category"
                className="form-select si-select"
                value={importCategoryId}
                disabled={!defaultPackage || categoriesLoading || importingCategoryUrls || shuffling || submitting || categoriesForSelectedApp.length === 0}
                onChange={(e) => { const v = e.target.value; if (v) void handleCategoryImportSelect(v); }}
              >
                <option value="">
                  {!defaultPackage ? "Select an app first" : categoriesLoading ? "Loading…" : categoriesForSelectedApp.length === 0 ? "No categories" : "Choose category…"}
                </option>
                {categoriesForSelectedApp.map((c) => (
                  <option key={String(c._id)} value={String(c._id)}>{c.name}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="btn btn-outline-primary si-action-btn d-inline-flex align-items-center gap-2 flex-shrink-0"
              onClick={openInputImagePreview}
              disabled={shuffling || submitting || unique.length === 0}
            >
              <Icon icon="mdi:image-multiple-outline" style={{ fontSize: 18 }} />
              Preview
            </button>
          </div>

          <hr className="si-divider mb-3" />

          {/* Textarea */}
          <textarea
            className="form-control si-textarea w-100"
            rows={7}
            placeholder={'Paste URLs — one per line, comma-separated, or JSON array\n["https://a.com/1.jpg", "https://b.com/2.png"]'}
            value={urlText}
            onChange={(e) => setUrlText(e.target.value)}
            disabled={shuffling || submitting}
          />

          {/* Stats row */}
          <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
            <span className={`si-chip ${unique.length ? "si-chip--ok" : "si-chip--mute"}`}>
              <Icon icon="mdi:check-circle-outline" style={{ fontSize: 15 }} />
              {unique.length} unique
            </span>
            {parsed.length !== unique.length && (
              <span className="si-chip si-chip--warn">
                <Icon icon="mdi:content-duplicate" style={{ fontSize: 15 }} />
                {parsed.length - unique.length} duplicates
              </span>
            )}
            {invalidEntries.length > 0 && (
              <span className="si-chip si-chip--err">
                <Icon icon="mdi:alert-circle-outline" style={{ fontSize: 15 }} />
                {invalidEntries.length} suspicious
              </span>
            )}
          </div>
        </div>

        {/* ═══════════ STEP 2 — SHUFFLE ═══════════ */}
        <div className="si-card si-card--command mb-3 si-enter" style={{ animationDelay: "0.05s" }}>
          <div className="d-flex align-items-center gap-3">
            <div className="si-step-num" style={{ background: "linear-gradient(135deg, #487FFF, #23D58F)" }}>2</div>
            <div className="si-shuffle-layout flex-grow-1" style={{ minWidth: 0 }}>
              <div>
                <div className="si-step-title">Shuffle &amp; split</div>
                <p className="si-step-desc">Randomize then divide evenly into groups.</p>
              </div>
              <div className="si-shuffle-controls flex-shrink-0">
                <div className="si-shuffle-groups">
                  <label className="form-label mb-1" style={{ fontSize: "0.72rem", fontWeight: 600, color: "#475569" }}>Groups</label>
                  <input
                    type="number" min={1} max={50}
                    className="form-control si-input text-center"
                    value={divisions}
                    onChange={(e) => setDivisions(e.target.value)}
                    disabled={shuffling || submitting}
                  />
                </div>
                <button
                  type="button"
                  className={`btn btn-primary si-shuffle-btn si-shuffle-trigger px-4 ${shuffling ? "is-busy" : ""}`}
                  onClick={runShuffle}
                  disabled={shuffling || submitting || unique.length === 0}
                >
                  {shuffling ? (
                    <><span className="spinner-border spinner-border-sm me-2" />Shuffling…</>
                  ) : (
                    <><Icon icon="mdi:shuffle-variant" className="me-2" style={{ fontSize: 18 }} />Shuffle</>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Shuffled order collapsible */}
          {shuffledPreview && (
            <div className="mt-3 si-enter">
              <button
                type="button"
                className="btn btn-link text-decoration-none p-0 d-flex align-items-center gap-2"
                style={{ fontSize: "0.82rem", fontWeight: 600, color: "#475569" }}
                onClick={() => setShowPreview((v) => !v)}
              >
                <Icon icon={showPreview ? "mdi:chevron-down" : "mdi:chevron-right"} style={{ fontSize: 20 }} />
                Shuffled order ({shuffledPreview.length})
              </button>
              {showPreview && (
                <div className="mt-2 p-3 si-preview-panel" style={{ maxHeight: 180, overflowY: "auto" }}>
                  <ol className="mb-0 ps-3" style={{ fontSize: "0.75rem", color: "#64748b" }}>
                    {shuffledPreview.map((u, i) => (
                      <li key={`${i}-${u.slice(0, 24)}`} className="text-break mb-1">{u}</li>
                    ))}
                  </ol>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ═══════════ REMOVED URLs BIN ═══════════ */}
        <div
          className="si-card mb-3 si-enter"
          style={{
            animationDelay: "0.1s",
            borderStyle: "dashed",
            borderColor: deletedBin.length > 0 ? "rgba(241,65,108,0.4)" : "#e2e8f0",
            background: deletedBin.length > 0 ? "linear-gradient(135deg, rgba(241,65,108,0.03) 0%, #fff 60%)" : "#fff",
          }}
        >
          <div className="d-flex align-items-center justify-content-between gap-3 flex-wrap">
            <div className="d-flex align-items-center gap-2">
              <div
                className="si-step-num"
                style={{
                  background: deletedBin.length > 0 ? "linear-gradient(135deg, #f43f5e, #fb923c)" : "#cbd5e1",
                  width: 28, height: 28, borderRadius: 8,
                }}
              >
                <Icon icon="mdi:archive-outline" style={{ fontSize: 15 }} />
              </div>
              <span className="si-step-title">Removed URLs</span>
              {deletedBin.length > 0 && (
                <span className="si-chip si-chip--err" style={{ fontSize: "0.72rem", padding: "0.2rem 0.55rem" }}>
                  {deletedBin.length}
                </span>
              )}
            </div>
            <div className="d-flex gap-2 flex-wrap">
              <button
                type="button"
                className="btn btn-outline-primary si-action-btn d-inline-flex align-items-center gap-2"
                onClick={openDeletedBinPreview}
                disabled={deletedBin.length === 0 || shuffling || submitting}
              >
                <Icon icon="mdi:image-multiple-outline" style={{ fontSize: 18 }} />
                Preview images
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary si-action-btn d-inline-flex align-items-center gap-2"
                onClick={copyAllDeletedBin}
                disabled={deletedBin.length === 0}
              >
                <Icon icon="mdi:content-copy" style={{ fontSize: 18 }} />
                Copy all
              </button>
              <button
                type="button"
                className="btn btn-outline-danger si-action-btn d-inline-flex align-items-center gap-2"
                onClick={clearDeletedBin}
                disabled={deletedBin.length === 0}
              >
                <Icon icon="mdi:trash-can-outline" style={{ fontSize: 18 }} />
                Delete all
              </button>
            </div>
          </div>
          {deletedBin.length === 0 && (
            <p className="mb-0 mt-2" style={{ fontSize: "0.75rem", color: "#94a3b8" }}>
              Remove items from preview or section lists — they will appear here.
            </p>
          )}
        </div>

        {/* ═══════════ STEP 3 — ASSIGNED GROUPS ═══════════ */}
        {sections && sections.length > 0 && (
          <div className="si-enter mb-3" style={{ animationDelay: "0.15s" }}>
            <div className="si-card mb-3">
              <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-between gap-3">
                <div className="d-flex align-items-start gap-3">
                  <div className="si-step-num" style={{ background: "linear-gradient(135deg, #23D58F, #059669)" }}>3</div>
                  <div>
                    <div className="si-step-title">Assign &amp; submit</div>
                    <p className="si-step-desc mb-0">
                      {sections.length} group{sections.length === 1 ? "" : "s"} ·{" "}
                      <strong style={{ color: "#1e293b" }}>{sections.reduce((a, s) => a + s.imageUrls.length, 0)}</strong> total filters
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-success si-action-btn px-4 py-2 d-inline-flex align-items-center gap-2"
                  style={{ borderRadius: 12, fontWeight: 700 }}
                  onClick={finalSubmit}
                  disabled={submitting}
                >
                  {submitting ? (
                    <><span className="spinner-border spinner-border-sm me-1" />Creating…</>
                  ) : (
                    <><Icon icon="mdi:rocket-launch-outline" style={{ fontSize: 20 }} />Submit all</>
                  )}
                </button>
              </div>
            </div>

            <div className="si-groups-scroller">
              <div className="si-groups-track">
                {sections.map((sec, idx) => {
                  const cats = categoriesForPackage(sec.packageName);
                  const pickId = sec.categoryPickId || "";
                  return (
                    <div key={sec.id} className="si-group-slide">
                      <div className="si-group-card d-flex flex-column">
                        {/* Header */}
                        <div className="d-flex justify-content-between align-items-center mb-3">
                          <div className="d-flex align-items-center gap-2">
                            <span
                              className="d-inline-flex align-items-center justify-content-center text-white fw-bold"
                              style={{ width: 26, height: 26, borderRadius: 8, fontSize: "0.72rem", background: "#487FFF" }}
                            >
                              {idx + 1}
                            </span>
                            <span style={{ fontSize: "0.82rem", fontWeight: 700, color: "#1e293b" }}>Part {idx + 1}</span>
                          </div>
                          <div className="d-flex align-items-center gap-2">
                            <span className="si-chip si-chip--mute" style={{ fontSize: "0.72rem", padding: "0.2rem 0.55rem" }}>
                              {sec.imageUrls.length} URL{sec.imageUrls.length === 1 ? "" : "s"}
                            </span>
                            <button
                              type="button"
                              className="btn btn-outline-primary d-inline-flex align-items-center justify-content-center p-0"
                              style={{ width: 30, height: 30, borderRadius: 8, border: "1.5px solid #c7d2fe" }}
                              onClick={() => openSectionImagePreview(sec, idx)}
                              disabled={submitting || sec.imageUrls.length === 0}
                              title="Preview images"
                            >
                              <Icon icon="mdi:image-outline" style={{ fontSize: 16 }} className="text-primary" />
                            </button>
                          </div>
                        </div>

                        {/* App select */}
                        <div className="mb-3">
                          <label className="form-label mb-1" style={{ fontSize: "0.72rem", fontWeight: 600, color: "#475569" }}>App</label>
                          <select
                            className="form-select si-select"
                            value={sec.packageName}
                            onChange={(e) => updateSection(sec.id, { packageName: e.target.value, categoryPickId: "" })}
                            disabled={submitting}
                          >
                            {apps.length === 0 && <option value="">No apps</option>}
                            {sec.packageName && !apps.some((a) => (a.packageName || "").trim() === (sec.packageName || "").trim()) && (
                              <option value={sec.packageName}>{sec.packageName} (unlisted)</option>
                            )}
                            {apps.map((a) => (
                              <option key={a._id} value={a.packageName || ""}>{(a.name || "?") + " — " + (a.packageName || "")}</option>
                            ))}
                          </select>
                        </div>

                        {/* Category select */}
                        <div className="mb-3">
                          <label className="form-label mb-1 d-flex align-items-center justify-content-between" style={{ fontSize: "0.72rem", fontWeight: 600, color: "#475569" }}>
                            <span>Category</span>
                            {cats.length === 0 && !categoriesLoading && (
                              <span style={{ fontSize: "0.65rem", color: "#94a3b8", fontWeight: 400 }}>None for this app</span>
                            )}
                          </label>
                          <select
                            className="form-select si-select"
                            value={pickId}
                            onChange={(e) => {
                              const v = e.target.value;
                              if (!v) { updateSection(sec.id, { categoryPickId: "" }); return; }
                              const cat = cats.find((c) => String(c._id) === v);
                              updateSection(sec.id, { categoryPickId: v, categoryName: cat?.name != null ? String(cat.name) : sec.categoryName });
                            }}
                            disabled={submitting || categoriesLoading}
                          >
                            <option value="">Custom — type below</option>
                            {cats.map((c) => (
                              <option key={String(c._id)} value={String(c._id)}>{c.name}</option>
                            ))}
                          </select>
                        </div>

                        {/* Category name */}
                        <div className="mb-3">
                          <label className="form-label mb-1" style={{ fontSize: "0.72rem", fontWeight: 600, color: "#475569" }}>Category name</label>
                          <input
                            type="text"
                            className="form-control si-input"
                            value={sec.categoryName}
                            onChange={(e) => updateSection(sec.id, { categoryName: e.target.value, categoryPickId: "" })}
                            placeholder="e.g. Holiday filters"
                            disabled={submitting}
                          />
                        </div>

                        {/* URL list */}
                        <div className="flex-grow-1">
                          <label className="form-label mb-2" style={{ fontSize: "0.72rem", fontWeight: 600, color: "#94a3b8" }}>URLs</label>
                          <div style={{ maxHeight: 170, overflowY: "auto" }}>
                            {sec.imageUrls.map((u, j) => (
                              <div key={j} className="si-url-pill text-muted d-flex align-items-start gap-2">
                                <span className="flex-grow-1 text-break" style={{ minWidth: 0 }}>{u}</span>
                                <button
                                  type="button"
                                  className="btn btn-link text-danger p-0 flex-shrink-0"
                                  style={{ lineHeight: 1 }}
                                  title="Move to removed list"
                                  disabled={submitting}
                                  onClick={() => moveSectionUrlToBin(sec.id, j)}
                                >
                                  <Icon icon="mdi:close-circle-outline" style={{ fontSize: 16 }} />
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
