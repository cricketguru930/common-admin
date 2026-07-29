"use client";

import Breadcrumb from "@/components/Breadcrumb";
import FaceSwapDashboard from "@/components/faceSwap/FaceSwapDashboard";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

const Page = () => {
  return (
    <ProtectedRoute requireTab="other-dashboard">
      <MasterLayout>
        <Breadcrumb title="Other Dashboard" />
        <FaceSwapDashboard />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;

