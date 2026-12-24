import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { decorateAffiliateUrl } from "@/lib/affiliates";
import { cn } from "@/lib/utils";

export function Markdown({ content, className }: { content: string; className?: string }) {
  return (
    <div
      className={cn(
        "space-y-3 text-sm leading-relaxed [&_a]:text-primary [&_a]:underline [&_h1]:font-display [&_h1]:text-2xl [&_h2]:font-display [&_h2]:text-xl [&_h3]:font-display [&_h3]:text-lg [&_img]:rounded-xl [&_li]:ml-4 [&_li]:list-disc [&_strong]:font-medium",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ href, children, ...props }) => {
            const finalHref =
              href && /^https?:\/\//i.test(href) ? decorateAffiliateUrl(href) : href;
            return (
              <a {...props} href={finalHref} target="_blank" rel="noopener noreferrer">
                {children}
              </a>
            );
          },
          img: ({ src, alt, ...props }) => {
            if (!src || /loremflickr\.com/i.test(src)) return null;
            return (
              <img
                {...props}
                src={src}
                alt={alt ?? ""}
                loading="lazy"
                decoding="async"
                className="my-2 max-h-64 w-full max-w-md rounded-2xl border border-border/70 object-cover shadow-xs"
              />
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
