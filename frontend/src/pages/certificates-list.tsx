import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { ChevronRight, CalendarClock, Plus, Search, ShieldCheck } from "lucide-react";
import { useCertificates } from "@/lib/queries";
import { CERTIFICATE_STATUSES, ISSUANCE_METHODS } from "@/bindings";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState, ErrorState } from "@/components/shared/states";
import { Pagination } from "@/components/shared/pagination";
import { StatusBadge, statusLabel } from "@/components/status-badge";
import { IssuanceMethodBadge } from "@/components/shared/category-badges";
import { Mono } from "@/components/shared/mono";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { absoluteUtc, daysLabel, relativeTime } from "@/lib/time";

const PAGE_SIZE = 20;
const ALL = "all";

export function CertificatesListPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState<string>(ALL);
  const [method, setMethod] = useState<string>(ALL);
  const [domain, setDomain] = useState("");
  const [page, setPage] = useState(1);
  const hasFilter = status !== ALL || method !== ALL || domain !== "";

  const { data, isLoading, isError, error, refetch } = useCertificates({
    page,
    pageSize: PAGE_SIZE,
    status: status === ALL ? undefined : status,
    issuanceMethod: method === ALL ? undefined : method,
    domain: domain || undefined,
  });

  const items = data?.items ?? [];
  const showEmpty = !isLoading && !isError && items.length === 0;
  const resetFilters = () => { setStatus(ALL); setMethod(ALL); setDomain(""); setPage(1); };

  return (
    <div className="mx-auto w-full max-w-[1440px] p-4 sm:p-5 lg:p-8">
      <PageHeader
        title="证书资产"
        actions={<Button onClick={() => navigate("/certificates/issue")}><Plus />发起签发</Button>}
      />

      <section aria-label="证书筛选与列表" className="overflow-hidden rounded-xl border border-border bg-card shadow-card">
        <div className="grid grid-cols-2 items-center gap-2.5 border-b border-border p-3 sm:flex sm:flex-wrap sm:px-5">
          <div className="relative col-span-2 min-w-0 sm:min-w-[160px] sm:flex-1 sm:max-w-[360px]">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="按域名搜索证书" placeholder="搜索域名" className="pl-9" value={domain} onChange={(event) => { setDomain(event.target.value); setPage(1); }} />
          </div>
          <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
            <SelectTrigger aria-label="按证书状态筛选" className="w-full min-w-0 sm:w-[132px] sm:flex-none"><SelectValue placeholder="状态" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>全部状态</SelectItem>
              {CERTIFICATE_STATUSES.map((state) => <SelectItem key={state} value={state}>{statusLabel(state)}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={method} onValueChange={(value) => { setMethod(value); setPage(1); }}>
            <SelectTrigger aria-label="按签发方式筛选" className="w-full min-w-0 sm:w-[132px] sm:flex-none"><SelectValue placeholder="签发方式" /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>全部来源</SelectItem>
              {ISSUANCE_METHODS.map((item) => <SelectItem key={item} value={item}>{item === "acme" ? "公共 ACME" : "本地根 CA"}</SelectItem>)}
            </SelectContent>
          </Select>
          {hasFilter && <Button variant="ghost" size="sm" onClick={resetFilters}>清除筛选</Button>}
          <span className="col-start-2 ml-auto inline-flex items-center text-xs tabular-nums text-muted-foreground" aria-live="polite">{data ? `${data.total} 张证书` : ""}</span>
        </div>

        {isError ? (
          <div className="p-5"><ErrorState error={error} onRetry={() => void refetch()} /></div>
        ) : showEmpty ? (
          hasFilter ? (
            <EmptyState Icon={Search} title="没有匹配的证书" description="尝试调整域名、状态或签发来源筛选。" action={<Button variant="outline" size="sm" onClick={resetFilters}>清除筛选</Button>} />
          ) : (
            <EmptyState Icon={ShieldCheck} title="尚无证书" description="选择已登记域名，通过公共 ACME 或本地根 CA 发起签发。" action={<Button onClick={() => navigate("/certificates/issue")}><Plus />发起签发</Button>} />
          )
        ) : (
          <ul className="divide-y divide-border">
            {isLoading ? Array.from({ length: 6 }, (_, index) => (
              <li key={index} className="flex min-h-[92px] items-center gap-4 px-4 py-4 sm:px-5">
                <Skeleton className="size-10 shrink-0 rounded-md" />
                <div className="flex-1 space-y-2"><Skeleton className="h-4 w-56" /><Skeleton className="h-3 w-36" /></div>
                <Skeleton className="h-7 w-24" />
              </li>
            )) : items.map((certificate) => (
              <li key={certificate.id}>
                <Link to={`/certificates/${certificate.id}`}
                  className="group flex min-h-[72px] w-full items-center gap-3 px-3 py-3 transition-colors hover:bg-secondary focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-inset focus-visible:ring-ring sm:px-5">
                  <ShieldCheck aria-hidden="true" className="hidden size-[18px] shrink-0 text-muted-foreground group-hover:text-primary sm:block" />
                  <span className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-4">
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap gap-x-3 gap-y-1">
                        {certificate.domains.length === 0
                          ? <span className="text-sm font-medium">未关联域名</span>
                          : certificate.domains.map((domain) => (
                            <Mono key={domain.id} className="min-w-0 [overflow-wrap:anywhere] font-semibold group-hover:text-link">{domain.hostname}</Mono>
                          ))}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-muted-foreground">
                        <IssuanceMethodBadge method={certificate.issuanceMethod} />
                        <span>更新于 {relativeTime(certificate.updatedAt)}</span>
                      </span>
                    </span>
                    <span className="flex shrink-0 items-center justify-between gap-3 sm:w-[218px]">
                      <StatusBadge status={certificate.status} />
                      {certificate.notAfter ? (
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                              <CalendarClock aria-hidden="true" className="size-3.5" />
                              {daysLabel(certificate.daysUntilExpiry)}
                              <span className="sr-only">{absoluteUtc(certificate.notAfter)}</span>
                            </span>
                          </TooltipTrigger>
                          <TooltipContent><Mono>{absoluteUtc(certificate.notAfter)}</Mono></TooltipContent>
                        </Tooltip>
                      ) : <span className="text-xs text-muted-foreground">尚未签发</span>}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" />
                </Link>
              </li>
            ))}
          </ul>
        )}

        {data && data.total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={data.total} onPage={setPage} />}
      </section>
    </div>
  );
}
