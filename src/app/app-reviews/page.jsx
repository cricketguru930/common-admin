import Breadcrumb from "@/components/Breadcrumb";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import AppReviewListLayer from "@/components/AppReviewListLayer";
import { Suspense } from "react";

export const metadata = {
  title: "Rating & reviews",
  description: "Moderate store review submissions and rewards.",
};

export default function AppReviewsPage() {
  return (
    <ProtectedRoute requireTab="app-reviews">
      <MasterLayout>
        <Breadcrumb title="Rating & reviews" />
        <Suspense
          fallback={
            <div className="card h-100 p-24 radius-12">
              <div className="text-center text-muted">Loading…</div>
            </div>
          }
        >
          <AppReviewListLayer />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
}
