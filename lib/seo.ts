import { getSiteUrl } from "@/lib/site-url";

export const SITE_NAME = "DesignDesk";
export const SITE_TAGLINE = "Helpdesk & Manajemen Desain";
export const SITE_DESCRIPTION =
  "DesignDesk adalah aplikasi helpdesk & manajemen desain terpadu: brief terstruktur, revisi terpusat, approval satu klik, dan laporan kinerja tim kreatif dalam satu tempat.";
export const SITE_KEYWORDS = [
  "helpdesk desain",
  "manajemen desain",
  "aplikasi permintaan desain",
  "workflow tim kreatif",
  "approval desain",
  "revisi desain",
  "brief desain",
  "tim kreatif",
  "DesignDesk",
];

/** URL absolut untuk path situs ini. */
export function absoluteUrl(path = "/") {
  return new URL(path, `${getSiteUrl()}/`).toString();
}

/** Serialisasi JSON-LD aman untuk disisipkan di <script>. */
export function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\u003c");
}
