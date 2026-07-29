import ProtectedRoute from "@/components/routes/ProtectedRoute";
import MasterLayout from "@/masterLayout/MasterLayout";
import Breadcrumb from "@/components/Breadcrumb";
import SubadminListLayer from "@/components/SubadminListLayer";

export const metadata = {
  title: { absolute: "Subadmins · Admin" },
  description: "Manage subadmins and their app/tab permissions.",
};

const Page = () => {
  return (
    <ProtectedRoute adminOnly>
      <MasterLayout>
        <Breadcrumb title="Subadmins" />
        <SubadminListLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
