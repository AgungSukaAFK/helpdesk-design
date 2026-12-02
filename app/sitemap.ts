import type { MetadataRoute } from "next";
import { createClient } from "@supabase/supabase-js";
import { absoluteUrl } from "@/lib/seo";

// Diperbarui otomatis tiap jam agar artikel baru cepat masuk sitemap.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const entries: MetadataRoute.Sitemap = [
    {
      url: absoluteUrl("/"),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: absoluteUrl("/artikel"),
      changeFrequency: "daily",
      priority: 0.8,
    },
  ];

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY ||
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );
    const { data } = await supabase
      .from("articles")
      .select("slug, published_at, updated_at, created_at")
      .eq("status", "published")
      .order("published_at", { ascending: false, nullsFirst: false });

    for (const a of data ?? []) {
      entries.push({
        url: absoluteUrl(`/artikel/${a.slug}`),
        lastModified: a.updated_at || a.published_at || a.created_at || undefined,
        changeFrequency: "monthly",
        priority: 0.7,
      });
    }
  } catch {
    // Jika DB tidak terjangkau, sitemap tetap berisi halaman statis.
  }

  return entries;
}
