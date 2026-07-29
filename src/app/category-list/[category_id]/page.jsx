import Breadcrumb from "@/components/Breadcrumb";
import FiltersListLayer from "@/components/FiltersListLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import * as React from "react";
import { Suspense } from "react";

const FiltersList = ({ params }) => {
  const { category_id } = React.use(params);

  return (
    <>
      {/* MasterLayout */}
      <MasterLayout>
        {/* Breadcrumb */}
        <Breadcrumb title="Filters List" />

        {/* FiltersListLayer */}
        <Suspense fallback={<div className="card h-100 p-24"><div className="text-center">Loading...</div></div>}>
          <FiltersListLayer category_id={category_id} />
        </Suspense>
      </MasterLayout>
    </>
  );
};

export default FiltersList;
