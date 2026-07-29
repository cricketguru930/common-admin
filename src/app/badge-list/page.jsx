"use client";

import MasterLayout from "@/masterLayout/MasterLayout";
import BadgeListLayer from "@/components/BadgeListLayer";
import Breadcrumb from "@/components/Breadcrumb";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

const BadgeListPage = () => {
  return (
    <ProtectedRoute requireTab="badges">
      <MasterLayout>
        <Breadcrumb title="Badges" />
        <BadgeListLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default BadgeListPage;
