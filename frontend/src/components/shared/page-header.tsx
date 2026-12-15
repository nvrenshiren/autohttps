import { ArrowLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { cn } from "@/lib/utils";

export interface Crumb {
  label: string;
  to?: string;
}

/** 场景页首:以任务名称建立层级,详情页用短路径提供回退上下文。 */
export function PageHeader({
  title,
  description,
  crumbs,
  actions,
}: {
  title: string;
  description?: string;
  crumbs?: Crumb[];
  actions?: React.ReactNode;
}) {
  const trail = crumbs?.filter((c) => c.to || c.label !== title);
  const compact = !description && !trail?.length;
  return (
    <div data-slot="page-header" className={cn(
      "mb-5 flex gap-4 sm:flex-row sm:items-end sm:justify-between",
      compact ? "flex-wrap items-center justify-between" : "flex-col items-stretch",
    )}>
      <div className="min-w-0">
        {trail && trail.length > 0 && (
          <nav aria-label="面包屑" className="mb-3 flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            {trail.map((c, i) => (
              <span
                key={i}
                aria-current={!c.to && i === trail.length - 1 ? "page" : undefined}
                className="inline-flex min-w-0 items-center gap-1 [overflow-wrap:anywhere]"
              >
                {i > 0 && <ChevronRight aria-hidden="true" className="size-3" />}
                {c.to ? (
                  <Link
                    to={c.to}
                    className="inline-flex items-center gap-1 rounded-sm transition-colors hover:text-link focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {trail.length === 1 && <ArrowLeft aria-hidden="true" className="size-3" />}
                    {c.label}
                  </Link>
                ) : (
                  <span>{c.label}</span>
                )}
              </span>
            ))}
          </nav>
        )}
        <h1 className="max-w-full break-words font-display text-2xl font-semibold leading-tight tracking-tight sm:text-[26px]">{title}</h1>
        {description && (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sm:max-w-[60%] sm:justify-end">{actions}</div>}
    </div>
  );
}
