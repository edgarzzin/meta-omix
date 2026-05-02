"use client";

import ReactMarkdown from "react-markdown";
import rehypeHighlight from "rehype-highlight";
import rehypeKatex from "rehype-katex";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";

import { cn } from "@/lib/utils";

export function MarkdownContent({
  source,
  variant = "ui",
  className,
}: {
  source: string;
  /**
   * `ui` — sans, content density.
   * `reading` — serif, --reading-max width, used in /report/[id].
   */
  variant?: "ui" | "reading";
  className?: string;
}) {
  return (
    <div
      className={cn(
        variant === "reading" ? "reading" : "prose-meta",
        className,
      )}
    >
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeHighlight, rehypeKatex]}
        components={{
          a: (props) => (
            <a
              {...props}
              target={props.href?.startsWith("http") ? "_blank" : undefined}
              rel={props.href?.startsWith("http") ? "noopener noreferrer" : undefined}
              className="text-[var(--accent-default)] underline decoration-[var(--accent-default)]/30 underline-offset-2 hover:decoration-[var(--accent-default)]"
            />
          ),
          code: (props) => {
            const { className, children } = props as {
              className?: string;
              children?: React.ReactNode;
            };
            // rehype-highlight tags block code with language-*; inline code lacks it.
            const isBlock = typeof className === "string" && className.includes("language-");
            if (!isBlock) {
              return (
                <code className="rounded-[var(--radius-xs)] bg-[var(--bg-subtle)] px-1 py-0.5 text-[0.92em] font-mono">
                  {children}
                </code>
              );
            }
            return <code className={className}>{children}</code>;
          },
          pre: (props) => (
            <pre
              {...props}
              className="overflow-x-auto rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-mono text-[var(--text-xs)]"
            />
          ),
          blockquote: (props) => (
            <blockquote
              {...props}
              className="my-3 border-l-2 border-[var(--accent-default)]/40 pl-3 text-[var(--fg-secondary)]"
            />
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  );
}
