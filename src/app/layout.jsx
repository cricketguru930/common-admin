import ClientLayout from "@/components/ClientLayout";
import "../styles/npm-packages.css";
import "./font.css";
import "./globals.css";
import "./classic-signin.css";

export const metadata = {
  title: {
    default: "Admin",
    template: "%s · Admin",
  },
  description: "Admin panel for managing your application.",
};

const ASSET_STYLESHEETS = [
  "/assets/css/lib/bootstrap.min.css",
  "/assets/css/style.css",
  "/assets/css/remixicon.css",
  "/assets/css/lib/apexcharts.css",
  "/assets/css/lib/dataTables.min.css",
  "/assets/css/lib/editor-katex.min.css",
  "/assets/css/lib/editor.atom-one-dark.min.css",
  "/assets/css/lib/editor.quill.snow.css",
  "/assets/css/lib/flatpickr.min.css",
  "/assets/css/lib/full-calendar.css",
  "/assets/css/lib/jquery-jvectormap-2.0.5.css",
  "/assets/css/lib/magnific-popup.css",
  "/assets/css/lib/slick.css",
  "/assets/css/lib/prism.css",
  "/assets/css/lib/file-upload.css",
  "/assets/css/lib/audioplayer.css",
  "/assets/css/lib/animate.min.css",
  "/assets/css/extra.css",
];

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="/assets" />
        {ASSET_STYLESHEETS.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body suppressHydrationWarning={true}>
        <ClientLayout>{children}</ClientLayout>
      </body>
    </html>
  );
}
