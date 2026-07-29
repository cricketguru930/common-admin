"use client";

import Breadcrumb from "@/components/Breadcrumb";
import UserDetailsLayer from "@/components/UserDetailsLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import * as React from "react";
import { useSearchParams } from "next/navigation";

const Page = ({ params }) => {
  const { user_id } = React.use(params);
  const searchParams = useSearchParams();
  const returnTo = searchParams.get("returnTo") || "/users-list";

  return (
    <>
      <MasterLayout>
        <Breadcrumb title="User Profile" />
        <UserDetailsLayer userId={user_id} returnTo={returnTo} />
      </MasterLayout>
    </>
  );
};

export default Page;
