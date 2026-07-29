import Breadcrumb from "@/components/Breadcrumb";
import UsersListLayer from "@/components/UsersListLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import { Suspense } from "react";

export const metadata = {
  title: "Users",
  description:
    "Wowdash NEXT JS is a developer-friendly, ready-to-use admin template designed for building attractive, scalable, and high-performing web applications.",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="users">
      <MasterLayout>
        <Breadcrumb title="Users List" />
        <Suspense fallback={<div className="card h-100 p-24"><div className="text-center">Loading...</div></div>}>
          <UsersListLayer />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
