import { useAppInfo } from "@/lib/queries";
import type { ValidationMethod } from "@/bindings";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { validationLabels } from "@/lib/validation-methods";

interface Props {
  method?: ValidationMethod;
  onMethodChange: (value?: ValidationMethod) => void;
  wildcard: boolean;
  path: string;
  onPathChange: (value: string) => void;
  error?: string;
}

export function ValidationFields({ method, onMethodChange, wildcard, path, onPathChange, error }: Props) {
  const server = useAppInfo().data?.runMode === "server";
  const automatic = server && method === "http_01";
  return (
    <>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <Label htmlFor="validation-method">验证方式（可选）</Label>
          {method && <button type="button" className="text-xs text-link hover:underline"
            onClick={() => onMethodChange(undefined)}>清除选择</button>}
        </div>
        <Select value={method ?? ""} onValueChange={(value) => onMethodChange(value as ValidationMethod)}>
          <SelectTrigger id="validation-method" className="w-full">
            <SelectValue placeholder="未设置" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="http_01_manual" disabled={wildcard}>{validationLabels.http_01_manual}</SelectItem>
            <SelectItem value="dns_01">{validationLabels.dns_01}</SelectItem>
            {server && <SelectItem value="http_01" disabled={wildcard}>{validationLabels.http_01}</SelectItem>}
          </SelectContent>
        </Select>
        {!automatic && <p className="text-xs text-muted-foreground">
          {wildcard ? "通配符域名只能使用 DNS-01 域名验证。" :
            method === "http_01_manual" ? "下载验证文件并上传到网站，预检通过后提交 CA。" :
            method === "dns_01" ? "在 DNS 服务商处添加 TXT 记录，预检通过后提交 CA。" :
            "申请公共证书时需要选择验证方式。"}
        </p>}
      </div>
      {automatic && (
        <div className="space-y-1.5">
          <Label htmlFor="webroot-path">网站根目录（必填）</Label>
          <Input id="webroot-path" required value={path} onChange={(event) => onPathChange(event.target.value)}
            placeholder="例如 /var/www/example.com" className="font-mono text-[13px]" />
          <p className="text-xs text-muted-foreground">填写服务器上已存在的网站根目录绝对路径。程序会在其中创建 .well-known/acme-challenge 目录并写入验证文件。</p>
        </div>
      )}
      {error && <p role="alert" className="text-xs text-danger">{error}</p>}
    </>
  );
}
