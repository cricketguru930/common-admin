import DashBoardLayerOne from "@/components/DashBoardLayerOne";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";

export const metadata = {
  title: { absolute: "Admin" },
  description: "Admin dashboard overview.",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="dashboard">
      <MasterLayout>
        <Breadcrumb title="AI" />
        <DashBoardLayerOne />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
