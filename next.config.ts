import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Generator PPT memakai modul Node dan tidak perlu dibundel.
  serverExternalPackages: ["pptxgenjs"],
  // Area aplikasi (setelah login) & API tidak boleh diindeks mesin pencari.
  async headers() {
    return [
      {
        source:
          "/(dashboard|protected|permintaan-desain|permintaan-desain-admin|artikel-admin|user-management|asset-software|profile|notifikasi|bast|dokumen-desain|rekap-bulanan|program-kerja|qcc|kpi|timeline|attendance|daily-activity|riwayat|riwayat-pengerjaan|feedback|dokumentasi|tentang-app|safety-toolbox-meeting-hse|api)/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
        port: "",
        pathname: "/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.co",
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
};

export default nextConfig;
