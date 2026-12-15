import { useState } from "react";
import { CheckCircle2, Download, Loader2, ScanSearch, ShieldCheck } from "lucide-react";
import type { ChallengeDetail } from "@/bindings";
import { CopyableValue } from "@/components/shared/mono";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/sonner";
import { saveFile } from "@/lib/download";
import { useAppInfo, useConfirmChallenge, useHttpPrecheck } from "@/lib/queries";

export function HttpUpload({ detail }: { detail: ChallengeDetail }) {
  const app = useAppInfo();
  const check = useHttpPrecheck();
  const confirm = useConfirmChallenge();
  const [saving, setSaving] = useState(false);
  const { id, domainHostname, httpFileContent: content, httpFilePath: path } = detail;
  const filename = path?.match(/^\/\.well-known\/acme-challenge\/([a-zA-Z0-9_-]+)$/)?.[1];
  if (!path || !filename || !content || !domainHostname) {
    return <p role="alert" className="text-sm text-danger">验证文件信息不完整，请刷新页面检查当前任务。</p>;
  }

  const download = async () => {
    setSaving(true);
    try {
      const saved = await saveFile(new TextEncoder().encode(content), filename, {
        desktop: app.data?.runMode === "desktop",
      });
      if (saved) toast.success("请将文件原样上传，不要添加扩展名");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "保存验证文件失败");
    } finally {
      setSaving(false);
    }
  };
  const busy = check.isPending || confirm.isPending;
  const error = check.error ?? confirm.error;
  const verified = check.isSuccess && !confirm.isError;

  return (
    <div className="min-w-0 space-y-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-medium">1. 下载并上传验证文件</h3>
        <Button size="sm" variant="outline" onClick={download} disabled={saving || busy}>
          {saving ? <Loader2 className="animate-spin" /> : <Download />}下载验证文件
        </Button>
      </div>
      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">上传到网站根目录下的以下路径，保留原文件名，不加 .txt。</p>
        <CopyableValue value={path} className="[&_code]:whitespace-normal [&_code]:break-all" />
        <details className="text-xs text-muted-foreground">
          <summary className="cursor-pointer py-1">查看文件内容</summary>
          <CopyableValue value={content} className="mt-1 [&_code]:whitespace-normal [&_code]:break-all" />
        </details>
      </div>
      <div className="space-y-2 border-t border-border pt-4">
        <h3 className="font-medium">2. 预检访问地址</h3>
        <CopyableValue value={`http://${domainHostname}${path}`} className="[&_code]:whitespace-normal [&_code]:break-all" />
        <div role="status" className="text-xs leading-relaxed text-muted-foreground">
          {error ? (
            <p role="alert" className="break-words text-danger">{error.message}</p>
          ) : confirm.isPending ? "正在复检文件并提交 CA，请保留验证文件…" :
            check.isPending ? "正在从当前实例读取验证文件…" :
            verified ? (
              <span className="flex items-center gap-1.5 text-success-muted-foreground">
                <CheckCircle2 className="size-4 shrink-0" />预检通过，文件内容匹配。请提交 CA 完成验证。
              </span>
            ) : "预检从当前实例访问网站并比对文件内容，不会提交 CA。"}
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant={verified ? "outline" : "default"} disabled={busy}
          onClick={() => { confirm.reset(); check.mutate(id); }}>
          {check.isPending ? <Loader2 className="animate-spin" /> : <ScanSearch />}
          {check.isIdle ? "我已上传，开始预检" : "重新预检"}
        </Button>
        <Button size="sm" disabled={!verified || busy} onClick={() => confirm.mutate(id)}>
          {confirm.isPending ? <Loader2 className="animate-spin" /> : <ShieldCheck />}
          提交 CA 验证
        </Button>
      </div>
    </div>
  );
}
