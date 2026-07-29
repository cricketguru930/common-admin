import Breadcrumb from "@/components/Breadcrumb";
import WavespeedKeysLayer from "@/components/WavespeedKeysLayer";
import MasterLayout from "@/masterLayout/MasterLayout";
import ProtectedRoute from "@/components/routes/ProtectedRoute";
import { Suspense } from "react";
import "./wavespeed-keys.css";

export const metadata = {
  title: "WaveSpeed keys",
  description: "Manage WaveSpeed API keys, balances, and vault entries.",
};

const Page = () => {
  return (
    <ProtectedRoute requireTab="wavespeed-keys">
      <MasterLayout>
        <Breadcrumb title="WaveSpeed API keys" />
        <Suspense
          fallback={
            <div className="card radius-12 border p-40 text-center text-secondary-light">
              <span className="spinner-border text-primary mb-3 d-inline-block" role="status" />
              <div>Loading…</div>
            </div>
          }
        >
          <WavespeedKeysLayer />
        </Suspense>
      </MasterLayout>
    </ProtectedRoute>
  );
};

export default Page;
