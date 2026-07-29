"use client";
import PluginInit from "@/helper/PluginInit";
import { AuthProvider } from "../context/UserAuthContext";
import { AppProvider } from "../context/AppContext";
import QueryProvider from "@/providers/QueryProvider";

export default function ClientLayout({ children }) {
  return (
    <>
      <PluginInit />
      <QueryProvider>
        <AuthProvider>
          <AppProvider>{children}</AppProvider>
        </AuthProvider>
      </QueryProvider>
    </>
  );
}

