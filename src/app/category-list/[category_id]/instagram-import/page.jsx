import Breadcrumb from "@/components/Breadcrumb";
import InstagramImportLayer from "@/components/InstagramImportLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import * as React from "react";
import { Suspense } from "react";

export const metadata = {
  title: { absolute: "Import from Instagram" },
  description: "Import filters from Instagram post URLs into the selected category.",
};

const InstagramImportPage = ({ params }) => {
  const { category_id } = React.use(params);

  return (
    <MasterLayout>
      <Breadcrumb title="Import from Instagram" />
      <Suspense
        fallback={
          <div className="card radius-12 border-0 shadow-sm p-40 text-center text-secondary-light">
            <span className="spinner-border text-primary mb-3 d-inline-block" role="status" />
            <div>Loading…</div>
          </div>
        }
      >
        <InstagramImportLayer category_id={category_id} />
      </Suspense>
    </MasterLayout>
  );
};

export default InstagramImportPage;
