import Breadcrumb from "@/components/Breadcrumb";
import GenMediaDashboard from "@/components/genMedia/GenMediaDashboard";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import { Suspense } from "react";

export const metadata = {
  title: "GenMedia",
  description: "List of all generated media with filtering and pagination.",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="genmedia">
      <MasterLayout>
        <Breadcrumb title="GenMedia List" />
        <Suspense fallback={<div className="card h-100 p-24"><div className="text-center">Loading...</div></div>}>
          <GenMediaDashboard />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;

