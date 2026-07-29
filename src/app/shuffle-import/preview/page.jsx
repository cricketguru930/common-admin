import React, { Suspense } from "react";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";
import ShuffleImportPreviewLayer from "@/components/ShuffleImportPreviewLayer";

export const metadata = {
  title: "Shuffle import — preview",
  description: "Preview and curate image URLs before import.",
};

export default function ShuffleImportPreviewPage() {
  return (
    <MasterLayout>
      <Breadcrumb title="Shuffle import" />
      <Suspense
        fallback={
          <div className="card h-100 p-24">
            <div className="text-center">Loading preview…</div>
          </div>
        }
      >
        <ShuffleImportPreviewLayer />
      </Suspense>
    </MasterLayout>
  );
}
