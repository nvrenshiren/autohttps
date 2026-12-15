import { useState } from "react";
import { isTauri } from "@tauri-apps/api/core";
import { WindowControls } from "@/components/window-controls";
import { Link, NavLink, useLocation } from "react-router";
import {
  PanelLeftClose,
  PanelLeftOpen,
  Ellipsis,
  Globe,
  KeyRound,
  Landmark,
  LayoutDashboard,
  ListChecks,
  Server,
  Settings as SettingsIcon,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAppInfo, useDashboard } from "@/lib/queries";
import { useUiStore } from "@/stores/ui";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

function BrandMark() {
  const theme = useUiStore((state) => state.theme);
  return (
    <span aria-hidden="true" className="relative block h-[21px] w-[42px] shrink-0 overflow-hidden">
      <img src={theme === "dark" ? "/cohesion-logo-white.png" : "/cohesion-logo-color.png"} alt="" draggable={false} className="absolute -top-[93.4%] left-0 w-[160%] max-w-none" />
    </span>
  );
}

function NotificationDot({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <span className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-danger-muted px-1 text-[11px] font-semibold tabular-nums leading-none text-danger-muted-foreground">
      {count > 99 ? "99+" : count}
    </span>
  );
}

const groups = [
  [
    { to: "/", label: "概览", icon: LayoutDashboard },
    { to: "/certificates/issue", label: "发起签发", icon: KeyRound },
  ],
  [
    { to: "/domains", label: "域名管理", icon: Globe },
    { to: "/certificates", label: "证书管理", icon: ShieldCheck },
    { to: "/tasks", label: "执行记录", icon: ListChecks },
  ],
  [
    { to: "/acme", label: "ACME 账户", icon: KeyRound },
    { to: "/local-ca", label: "本地根 CA", icon: Landmark },
  ],
  [{ to: "/settings", label: "系统设置", icon: SettingsIcon }],
];

function SideNavigation({ pathname, pendingCount, collapsed }: {
  pathname: string; pendingCount: number; collapsed: boolean;
}) {
  return (
    <nav id="sidebar" aria-label="主导航" className={cn(
      "hidden shrink-0 flex-col overflow-y-auto border-r border-sidebar-border bg-background px-2 py-2 md:flex lg:px-3",
      collapsed ? "w-16" : "w-40 lg:w-48 xl:w-52",
    )}>
      {groups.map((group, index) => (
        <div key={group[0].to} className={cn(
          "space-y-1 py-2 lg:py-3",
          index > 0 && "border-t border-border",
          index === groups.length - 1 && "mt-auto",
        )}>
          {group.map(({ to, label, icon: Icon }) => {
            const active = pathname === to || (to !== "/" && pathname.startsWith(to + "/") && pathname !== "/certificates/issue");
            return (
              <Link key={to} to={to} title={label} aria-current={active ? "page" : undefined}
                aria-label={to === "/" && pendingCount ? `概览，有 ${pendingCount} 项待处理` : label}
                className={cn(
                  "relative flex h-10 items-center gap-3 rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring",
                  collapsed ? "justify-center" : "px-3",
                  active ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}>
                <Icon aria-hidden="true" className="size-[17px] shrink-0" />
                {!collapsed && <span className="flex-1">{label}</span>}
                {to === "/" && <span className={collapsed ? "absolute -right-1 -top-1" : ""}><NotificationDot count={pendingCount} /></span>}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

function MobileMoreMenu({ active }: { active: boolean }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="更多导航"
          className={cn(
            "flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2",
            active && "bg-accent text-accent-foreground",
          )}
        >
          <Ellipsis aria-hidden="true" className="size-[18px]" />
          <span>更多</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side="top" className="mb-2 min-w-52">
        <DropdownMenuItem asChild><NavLink to="/certificates/issue" className="flex w-full items-center gap-2"><KeyRound aria-hidden="true" />发起签发</NavLink></DropdownMenuItem>
        <DropdownMenuItem asChild><NavLink to="/acme" className="flex w-full items-center gap-2"><KeyRound aria-hidden="true" />ACME 账户</NavLink></DropdownMenuItem>
        <DropdownMenuItem asChild><NavLink to="/local-ca" className="flex w-full items-center gap-2"><Landmark aria-hidden="true" />本地根 CA</NavLink></DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild><NavLink to="/settings" className="flex w-full items-center gap-2"><SettingsIcon aria-hidden="true" />系统设置与备份</NavLink></DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function MobileNavigation({ pathname, pendingCount }: { pathname: string; pendingCount: number }) {
  const moreActive = pathname.includes("/issue") || pathname.includes("/challenges") || pathname.startsWith("/acme") || pathname.startsWith("/local-ca") || pathname.startsWith("/settings");
  const itemClass = (isActive: boolean) =>
    cn(
      "relative flex min-h-12 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-md text-xs font-medium transition-colors hover:bg-accent/70 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2",
      isActive ? "bg-accent text-accent-foreground" : "text-muted-foreground",
    );
  const certificateActive = pathname.startsWith("/certificates") && !pathname.includes("/issue") && !pathname.includes("/challenges");

  return (
    <nav aria-label="移动端导航" className="fixed inset-x-0 bottom-0 z-30 flex min-h-16 items-center gap-1 border-t border-border bg-background/95 px-2 pb-[env(safe-area-inset-bottom)] pt-1 backdrop-blur-sm md:hidden">
      <Link to="/" aria-current={pathname === "/" ? "page" : undefined} aria-label={pendingCount > 0 ? `概览，有 ${pendingCount} 项待处理` : "概览"} className={itemClass(pathname === "/")}><LayoutDashboard aria-hidden="true" className="size-[18px]" /><span className="inline-flex items-center gap-0.5">概览<NotificationDot count={pendingCount} /></span></Link>
      <Link to="/domains" aria-current={pathname.startsWith("/domains") ? "page" : undefined} aria-label="域名" className={itemClass(pathname.startsWith("/domains"))}><Globe aria-hidden="true" className="size-[18px]" /><span>域名</span></Link>
      <Link to="/certificates" aria-current={certificateActive ? "page" : undefined} aria-label="证书" className={itemClass(certificateActive)}><ShieldCheck aria-hidden="true" className="size-[18px]" /><span>证书</span></Link>
      <Link to="/tasks" aria-current={pathname.startsWith("/tasks") ? "page" : undefined} aria-label="执行记录" className={itemClass(pathname.startsWith("/tasks"))}><ListChecks aria-hidden="true" className="size-[18px]" /><span>记录</span></Link>
      <MobileMoreMenu active={moreActive} />
    </nav>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const desktop = isTauri();
  const [collapsed, setCollapsed] = useState(false);
  const toggleLabel = collapsed ? "展开侧栏" : "收起侧栏";
  const dashboard = useDashboard();
  const appInfo = useAppInfo();
  const connected = useUiStore((state) => state.sseConnected);
  const pendingCount = dashboard.data?.pendingCount ?? 0;
  const runModeLabel = appInfo.data?.runMode === "desktop" ? "桌面实例" : appInfo.data?.runMode === "server" ? "服务器实例" : "当前实例";

  return (
    <div className="app-frame flex h-dvh min-h-0 flex-col bg-background text-foreground">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-background focus:px-4 focus:py-3 focus:text-foreground focus:shadow-pop focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2">
        跳到主要内容
      </a>

      <header data-tauri-drag-region={desktop ? "" : undefined} className="app-topbar relative z-20 flex min-h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-3 sm:px-5 lg:px-7">
        <NavLink to="/" aria-label="逐科 / whzhuke · autohttps 概览" className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring focus-visible:ring-offset-2">
          <BrandMark />
          <span className="flex flex-col leading-tight">
            <span className="text-[17px] font-semibold tracking-tight">autohttps</span>
            <span className="mt-0.5 text-[10px] font-medium text-muted-foreground">逐科 / whzhuke</span>
          </span>
        </NavLink>

        <button type="button" title={toggleLabel} aria-label={toggleLabel} aria-expanded={!collapsed} aria-controls="sidebar"
          onClick={() => setCollapsed((value) => !value)}
          className="hidden size-8 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-ring md:grid">
          {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
        </button>
        <div data-tauri-drag-region={desktop ? "" : undefined} className="flex-1 self-stretch" />
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <div role="status" title={runModeLabel} aria-live="polite" className="inline-flex h-8 items-center gap-2 text-xs text-muted-foreground">
            <span aria-hidden="true" className={cn("size-1.5 rounded-full", connected ? "bg-success" : "bg-info")} />
            <span>{connected ? "实时连接" : "连接中"}</span>
          </div>
          <span className="hidden items-center gap-1.5 text-xs text-muted-foreground min-[1080px]:inline-flex">
            <Server aria-hidden="true" className="size-3.5" />{runModeLabel}
          </span>
          <div className="hidden h-5 w-px bg-border lg:block" aria-hidden="true" />
          <ThemeToggle />
        </div>
        {desktop && <WindowControls />}
      </header>

      <div className="flex min-h-0 flex-1">
        <SideNavigation pathname={location.pathname} pendingCount={pendingCount} collapsed={collapsed} />
        <main id="main-content" tabIndex={-1} className="app-canvas bg-sidebar relative isolate min-h-0 min-w-0 flex-1 overflow-auto overscroll-contain pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-0">
          <div key={location.pathname} className="page-in min-h-full">
            {children}
          </div>
        </main>
      </div>
      <MobileNavigation pathname={location.pathname} pendingCount={pendingCount} />
      <div className="sr-only" aria-live="polite">{pendingCount > 0 ? `有 ${pendingCount} 项证书待处理` : "没有待处理证书"}</div>
    </div>
  );
}
