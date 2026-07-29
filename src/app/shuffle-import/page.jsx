import React, { Suspense } from "react";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";
import ShuffleImportLayer from "@/components/ShuffleImportLayer";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

export const metadata = {
  title: "Shuffle import",
  description: "Shuffle URLs into groups and create categories with filters in one step.",
};

export default function ShuffleImportPage() {
  return (
    <ProtectedRoute requireTab="shuffle-import">
      <MasterLayout>
        <Breadcrumb title="Shuffle import" />
        <Suspense
          fallback={
            <div className="card h-100 p-24">
              <div className="text-center">Loading…</div>
            </div>
          }
        >
          <ShuffleImportLayer />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
}
