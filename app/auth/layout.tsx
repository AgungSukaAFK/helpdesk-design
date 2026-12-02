import type { Metadata } from "next";

// Halaman login/daftar tidak punya nilai pencarian; jangan diindeks.
export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return children;
}
