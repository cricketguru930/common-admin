import Breadcrumb from "@/components/Breadcrumb";
import ActivityPageTabs from "@/components/ActivityPageTabs";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import { Suspense } from "react";

export const metadata = {
  title: "Activity",
  description: "View user activity: logins, registrations, image creations, and plan events.",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="activity">
      <MasterLayout>
        <Breadcrumb title="Activity" />
        <Suspense
          fallback={
            <div className="card h-100 p-24">
              <div className="text-center">Loading...</div>
            </div>
          }
        >
          <ActivityPageTabs />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
