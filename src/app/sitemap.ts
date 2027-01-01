import type { MetadataRoute } from "next";
import { siteConfig } from "@/config/site";
import { listPublicCourses } from "@/server/lib/public-courses";

export const dynamic = "force-dynamic";

/** Public pages and course pages only. Portals and sign-in pages are excluded. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteConfig.url.replace(/\/$/, "");
  const now = new Date();
  const pages: { path: string; priority: number; freq: "weekly" | "monthly" | "yearly" }[] = [
    { path: "", priority: 1, freq: "weekly" },
    { path: "/how-it-works", priority: 0.8, freq: "monthly" },
    { path: "/courses", priority: 0.9, freq: "weekly" },
    { path: "/pricing", priority: 0.9, freq: "weekly" },
    { path: "/about", priority: 0.6, freq: "monthly" },
    { path: "/faq", priority: 0.7, freq: "monthly" },
    { path: "/contact", priority: 0.5, freq: "yearly" },
    { path: "/sample-lesson", priority: 0.7, freq: "monthly" },
    { path: "/terms", priority: 0.2, freq: "yearly" },
    { path: "/privacy", priority: 0.3, freq: "yearly" },
  ];
  const courses = await listPublicCourses();
  return [
    ...pages.map((p) => ({ url: `${base}${p.path}`, lastModified: now, changeFrequency: p.freq, priority: p.priority })),
    ...courses.map((c) => ({ url: `${base}/courses/${c.slug}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.8 })),
  ];
}
