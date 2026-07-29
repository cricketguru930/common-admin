import React, { Suspense } from "react";
import CategoryListLayer from "@/components/CategoryListLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

const CategoryList = () => {
  return (
    <ProtectedRoute requireTab="category">
      <MasterLayout>
        <Breadcrumb title="Category List" />
        <Suspense fallback={<div className="card h-100 p-24"><div className="text-center">Loading...</div></div>}>
          <CategoryListLayer />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default CategoryList;
