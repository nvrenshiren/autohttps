import type { ValidationMethod } from "@/bindings";

export const validationLabels: Record<ValidationMethod, string> = {
  http_01_manual: "HTTP-01 文件验证",
  dns_01: "DNS-01 域名验证",
  http_01: "Webroot 自动验证",
};
