import Breadcrumb from "@/components/Breadcrumb";
import FilterSortOrderPage from "@/components/model/FilterSortOrderPage";
import MasterLayout from "@/masterLayout/MasterLayout";
import * as React from "react";
import { Suspense } from "react";

export default function FilterSortOrderRoute({ params }) {
  const { category_id } = React.use(params);

  return (
    <MasterLayout>
      <Breadcrumb title="Edit filter order" />
      <Suspense
        fallback={
          <div className="card h-100 p-24 radius-12 border-0 shadow-sm">
            <div className="text-center text-muted py-5">Loading…</div>
          </div>
        }
      >
        <FilterSortOrderPage category_id={category_id} />
      </Suspense>
    </MasterLayout>
  );
}
