import ProtectedRoute from "@/components/routes/ProtectedRoute";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";
import AdminLoginActivityLayer from "@/components/AdminLoginActivityLayer";

export const metadata = {
  title: { absolute: "Admin login activity · Admin" },
  description: "Super admin and subadmin panel login history.",
};

const Page = () => {
  return (
    <ProtectedRoute adminOnly>
      <MasterLayout>
        <Breadcrumb title="Admin login activity" />
        <AdminLoginActivityLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
