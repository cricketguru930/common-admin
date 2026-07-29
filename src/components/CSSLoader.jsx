"use client";

import { useEffect } from "react";

const CSSLoader = () => {
  useEffect(() => {
    // CSS files are now loaded before hydration in layout.jsx
    // This component is kept for backward compatibility but does nothing
    // to prevent duplicate CSS loading
    const cssFiles = [
      "/assets/css/remixicon.css",
      "/assets/css/lib/bootstrap.min.css",
      "/assets/css/lib/apexcharts.css",
      "/assets/css/lib/dataTables.min.css",
      "/assets/css/lib/editor-katex.min.css",
      "/assets/css/lib/editor.atom-one-dark.min.css",
      "/assets/css/lib/editor.quill.snow.css",
      "/assets/css/lib/flatpickr.min.css",
      "/assets/css/lib/full-calendar.css",
      "/assets/css/lib/jquery-jvectormap-2.0.5.css",
      "/assets/css/lib/magnific-popup.css",
      "/assets/css/lib/slick.css",
      "/assets/css/lib/prism.css",
      "/assets/css/lib/file-upload.css",
      "/assets/css/lib/audioplayer.css",
      "/assets/css/lib/animate.min.css",
      "/assets/css/style.css",
      "/assets/css/extra.css",
    ];

    // Check if CSS is already loaded (by the blocking script in layout.jsx)
    // Only load if not already present to prevent duplicates
    cssFiles.forEach((href) => {
      const existingLink = document.querySelector(`link[href="${href}"]`);
      if (!existingLink) {
        // Fallback: only load if not already loaded by the blocking script
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = href;
        document.head.appendChild(link);
      }
    });
  }, []);

  return null;
};

export default CSSLoader;

