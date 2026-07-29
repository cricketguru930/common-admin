"use client";
import { useEffect } from "react";

export default function PluginInit() {
  useEffect(() => {
    if (typeof window !== "undefined") {
      // Load Bootstrap JS dynamically
      require("bootstrap/dist/js/bootstrap.bundle.min.js");
    }
  }, []);

  return null;
}
