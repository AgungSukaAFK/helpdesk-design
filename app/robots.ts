import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/artikel"],
        // Area aplikasi (butuh login) & endpoint internal tidak perlu diindeks.
        disallow: [
          "/api/",
          "/auth/",
          "/dashboard",
          "/protected",
          "/permintaan-desain",
          "/permintaan-desain-admin",
          "/artikel-admin",
          "/user-management",
          "/profile",
          "/notifikasi",
          "/bast",
          "/dokumen-desain",
          "/rekap-bulanan",
          "/program-kerja",
          "/qcc",
          "/kpi",
          "/timeline",
          "/attendance",
          "/daily-activity",
          "/riwayat",
          "/riwayat-pengerjaan",
          "/feedback",
          "/dokumentasi",
          "/tentang-app",
          "/safety-toolbox-meeting-hse",
        ],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
    host: absoluteUrl("/"),
  };
}
