import { Link } from "react-router";
import {
  ArrowRight, ArrowUpRight, CheckCircle2, Clock3, FileKey2, Globe2,
  ListChecks, Plus, ShieldAlert, ShieldCheck, type LucideIcon,
} from "lucide-react";
import { useDashboard } from "@/lib/queries";
import type { PendingCertItem } from "@/bindings";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { StatusBadge } from "@/components/status-badge";
import { Mono } from "@/components/shared/mono";
import { absoluteUtc, daysLabel } from "@/lib/time";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";

// 证书防伪纹。图形仅用于识别资产总量区域，不编码统计值或安全等级。
function CertificateSeal() {
  return (
    <svg viewBox="0 0 196 144" className="pointer-events-none absolute right-0 top-1/2 h-full w-[56%] -translate-y-1/2" aria-hidden="true">
      <defs>
        <linearGradient id="seal-ink" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="var(--zk-brand-cyan)" />
          <stop offset=".58" stopColor="var(--seal-accent)" />
          <stop offset="1" stopColor="var(--zk-brand-lime)" />
        </linearGradient>
      </defs>
      <g transform="translate(108 72)" fill="none" stroke="url(#seal-ink)">
        {Array.from({ length: 36 }, (_, i) => (
          <ellipse key={i} rx="80" ry="44" strokeWidth=".7" opacity=".46" transform={`rotate(${i * 5})`} />
        ))}
        <circle r="38" strokeDasharray="1 3" />
        <path strokeWidth="2" d="M0 -24Q8 -17 20 -16V-1Q20 14 0 24Q-20 14 -20 -1V-16Q-8 -17 0 -24Z" />
        <circle r="4" cy="-3" fill="var(--seal-accent)" />
        <path d="M0 -2V7" stroke="var(--seal-accent)" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function SummaryMetric({ label, value, note, Icon, tone }: {
  label: string;
  value: number;
  note: string;
  Icon: LucideIcon;
  tone?: "warning" | "danger";
}) {
  const toneClass = value === 0 ? undefined
    : tone === "warning" ? "text-warning-muted-foreground"
    : tone === "danger" ? "text-danger-muted-foreground" : undefined;
  return (
    <div className={cn("relative flex min-w-0 flex-col justify-center overflow-hidden px-3 py-4 sm:px-6 sm:py-5", !tone && "certificate-total")}>
      {!tone && <CertificateSeal />}
      <dt className={cn("flex items-center gap-2 text-xs font-medium sm:text-sm", tone && "text-muted-foreground")}>
        <Icon aria-hidden="true" className={cn("hidden size-4 min-[420px]:block", toneClass)} />
        {label}
      </dt>
      <dd>
        <span className={cn("mt-2 block text-3xl font-semibold leading-none tracking-tight tabular-nums sm:text-4xl", toneClass)}>{value}</span>
        <span className={cn("mt-2 hidden text-xs sm:block", tone ? "text-muted-foreground" : "opacity-80")}>{note}</span>
      </dd>
    </div>
  );
}

function PendingRow({ item }: { item: PendingCertItem }) {
  const hostname = item.domains[0] ?? "(无域名)";
  return (
    <li>
      <Tooltip>
        <TooltipTrigger asChild>
          <Link to={`/certificates/${item.certificateId}`}
            className="group flex min-h-[60px] items-center gap-3 px-4 py-3 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
            <FileKey2 aria-hidden="true" className="hidden size-[17px] shrink-0 text-muted-foreground sm:block" />
            <span className="flex min-w-0 flex-1 flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3">
              <span className="flex min-w-0 flex-1 items-center gap-2">
                <Mono className="truncate font-semibold group-hover:text-link">{hostname}</Mono>
                {item.domains.length > 1 && <span className="shrink-0 text-xs text-muted-foreground">+{item.domains.length - 1}</span>}
              </span>
              <span className="flex items-center gap-3">
                <StatusBadge status={item.status} />
                <span className="text-xs tabular-nums text-muted-foreground sm:min-w-24 sm:text-right">
                  {item.notAfter ? daysLabel(item.daysUntilExpiry) : "尚未签发"}
                </span>
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
          </Link>
        </TooltipTrigger>
        <TooltipContent><Mono>{hostname}{item.notAfter && ` · ${absoluteUtc(item.notAfter)}`}</Mono></TooltipContent>
      </Tooltip>
    </li>
  );
}

function OperationLink({ to, label, detail, Icon }: {
  to: string;
  label: string;
  detail: string;
  Icon: LucideIcon;
}) {
  return (
    <Link to={to} className="group flex min-h-16 items-center gap-3 rounded-md px-3 py-3 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
      <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-md bg-accent text-primary">
        <Icon aria-hidden="true" className="size-[17px]" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{label}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{detail}</span>
      </span>
      <ArrowUpRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
    </Link>
  );
}

export function DashboardPage() {
  const { data, isLoading, isError, error, refetch } = useDashboard();
  return (
    <div className="mx-auto w-full max-w-[1440px] space-y-4 p-4 sm:p-5 lg:space-y-5 lg:p-8">
      <PageHeader title="证书概览" actions={<Button asChild><Link to="/certificates/issue"><Plus />发起签发</Link></Button>} />

      <section aria-label="证书运行指标" className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        {isLoading ? (
          <div className="grid grid-cols-3 gap-4 p-4 sm:px-6">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-md" />)}
          </div>
        ) : isError ? (
          <div className="p-5"><ErrorState error={error} onRetry={() => void refetch()} /></div>
        ) : data ? (
          <dl className="grid grid-cols-3 divide-x divide-border sm:grid-cols-[1.25fr_1fr_1fr]">
            <SummaryMetric label="证书总数" value={data.metrics.totalCount} note="包含全部状态" Icon={ShieldCheck} />
            <SummaryMetric label="即将到期" value={data.metrics.expiringSoonCount} note="按续签策略判定" Icon={Clock3} tone="warning" />
            <SummaryMetric label="失败" value={data.metrics.failedCount} note="含签发、续签失败与过期" Icon={ShieldAlert} tone="danger" />
          </dl>
        ) : null}
      </section>

      <div className="grid items-start gap-4 md:grid-cols-[minmax(0,1fr)_minmax(240px,30%)] lg:gap-5">
        <section aria-labelledby="pending-certificates-title" className="min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <div className="flex min-h-14 items-center justify-between gap-3 border-b border-border px-4 py-2 sm:px-5">
            <div className="flex items-center gap-2.5">
              <h2 id="pending-certificates-title" className="text-[15px] font-semibold">待处理证书</h2>
              {data && <span className="text-sm font-semibold tabular-nums text-muted-foreground">{data.pendingCount}</span>}
            </div>
            <Link to="/certificates" className="inline-flex min-h-9 items-center gap-1 rounded-sm text-[13px] font-medium text-link hover:text-link-hover focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring">
              全部证书<ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </div>
          {isLoading ? <Skeleton className="m-5 h-32" /> : isError ? <p className="p-5 text-sm text-muted-foreground">无法加载待处理证书</p> : data && (
            data.pendingItems.length === 0 ? (
              <EmptyState Icon={CheckCircle2} iconClassName="text-success" title="当前没有待处理证书" description="即将到期和失败的证书会在这里显示。" />
            ) : (
              <ul className="divide-y divide-border">
                {data.pendingItems.map((item) => <PendingRow key={item.certificateId} item={item} />)}
              </ul>
            )
          )}
        </section>
        <aside aria-labelledby="operations-title" className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
          <h2 id="operations-title" className="flex min-h-14 items-center border-b border-border px-5 text-[15px] font-semibold">常用操作</h2>
          <div className="p-2">
            <OperationLink to="/domains" label="域名管理" detail="维护主机名与验证方式" Icon={Globe2} />
            <OperationLink to="/acme" label="ACME 账户" detail="管理公共证书签发账户" Icon={FileKey2} />
            <OperationLink to="/tasks" label="执行记录" detail="查看签发与续签结果" Icon={ListChecks} />
          </div>
        </aside>
      </div>
    </div>
  );
}
