import Breadcrumb from "@/components/Breadcrumb";
import PlanDetailLayer from "@/components/PlanDetailLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import { Suspense } from "react";

export const metadata = {
  title: "Plans",
  description: "View all subscription (in-app purchase) details by app.",
};

const Page = () => {
  return (
    <>
      <MasterLayout>
        <Breadcrumb title="Plan Detail" />
        <Suspense fallback={<div className="card h-100 p-24"><div className="text-center">Loading...</div></div>}>
          <PlanDetailLayer />
        </Suspense>
      </MasterLayout>
    </>
  );
};

export default Page;
