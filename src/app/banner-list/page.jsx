"use client";

import MasterLayout from "@/masterLayout/MasterLayout";
import BannerListLayer from "@/components/BannerListLayer";
import Breadcrumb from "@/components/Breadcrumb";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

const BannerListPage = () => {
  return (
    <ProtectedRoute requireTab="banners">
      <MasterLayout>
        <Breadcrumb title="Banners" />
        <BannerListLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default BannerListPage;
