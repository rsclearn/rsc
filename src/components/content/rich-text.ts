import { cn } from "@/lib/utils";

/** Typography for the editor and for previews of saved lesson text. */
export const RICH_TEXT_CLASS = cn(
  "text-[15px] leading-relaxed text-ink",
  "[&_p]:my-2 [&_h2]:mb-2 [&_h2]:mt-5 [&_h2]:font-display [&_h2]:text-xl [&_h2]:font-bold",
  "[&_h3]:mb-1.5 [&_h3]:mt-4 [&_h3]:font-display [&_h3]:text-lg [&_h3]:font-bold [&_h4]:font-semibold",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_li]:my-0.5 [&_li>p]:my-0",
  "[&_blockquote]:my-3 [&_blockquote]:border-l-4 [&_blockquote]:border-primary/30 [&_blockquote]:pl-4 [&_blockquote]:text-slate",
  "[&_a]:font-semibold [&_a]:text-primary [&_a]:underline [&_hr]:my-4 [&_hr]:border-line",
  "[&_code]:rounded [&_code]:bg-lavender [&_code]:px-1 [&_code]:font-mono [&_code]:text-[13px]",
);
