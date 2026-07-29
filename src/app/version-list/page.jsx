import Breadcrumb from "@/components/Breadcrumb";
import VersionListLayer from "@/components/VersionListLayer";
import MasterLayout from "@/masterLayout/MasterLayout";

export const metadata = {
  title: "Versions",
  description:
    "Wowdash NEXT JS is a developer-friendly, ready-to-use admin template designed for building attractive, scalable, and high-performing web applications.",
};

const Page = () => {
  return (
    <>
      {/* MasterLayout */}
      <MasterLayout>
        {/* Breadcrumb */}
        <Breadcrumb title="Version List" />

        {/* VersionListLayer */}
        <VersionListLayer />
      </MasterLayout>
    </>
  );
};

export default Page;

