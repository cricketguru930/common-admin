import Breadcrumb from "@/components/Breadcrumb";
import NotificationListLayer from "@/components/NotificationListLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";

export const metadata = {
  title: "Notifications",
  description: "Manage and send notifications to users",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="notifications">
      <MasterLayout>
        <Breadcrumb title="Notifications" />
        <NotificationListLayer />
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
