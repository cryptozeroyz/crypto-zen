/**
 * middleware.ts —— 语言前缀重定向
 *
 * 公开页面都以 /zh 或 /en 开头。访问不带前缀的路径时：
 * 优先 cookie（cz_locale），其次 Accept-Language，默认中文。
 * /admin 与 /api 不受影响。
 */

import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "cz_locale";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // 后台与 API 不走路由前缀
  if (pathname.startsWith("/admin") || pathname.startsWith("/api")) {
    return NextResponse.next();
  }

  const first = pathname.split("/")[1];
  if (first === "zh" || first === "en") return NextResponse.next();

  const cookie = req.cookies.get(COOKIE_NAME)?.value;
  const acceptLang = (req.headers.get("accept-language") ?? "").toLowerCase();
  const locale =
    cookie === "zh" || cookie === "en"
      ? cookie
      : !acceptLang || acceptLang.startsWith("zh")
        ? "zh"
        : "en";

  const url = absoluteUrl(req, `/${locale}${pathname === "/" ? "" : pathname}`);
  /* 308 永久重定向（SEO：权重传递；307 会分摊） */
  return NextResponse.redirect(url, 308);
}

/** 取转发头的第一个值（多级反代会写成逗号分隔列表） */
function firstOf(value: string | null): string {
  return value ? value.split(",")[0].trim() : "";
}

/**
 * 用访客真实地址重建绝对 URL。
 *
 * 反代后 Next 给中间件的 req.nextUrl 用的是它自己的监听地址（实测为 localhost:3000），
 * 直接 clone 会把访客 308 跳到内网地址。转发头优先，其次 Host，最后才回退 nextUrl。
 */
function absoluteUrl(req: NextRequest, pathname: string): URL {
  const host = firstOf(req.headers.get("x-forwarded-host")) || firstOf(req.headers.get("host"));
  if (!host) return new URL(pathname, req.nextUrl.origin);
  const proto =
    firstOf(req.headers.get("x-forwarded-proto")) ||
    req.nextUrl.protocol.replace(/:$/, "") ||
    "https";
  return new URL(pathname, `${proto}://${host}`);
}

export const config = {
  // 排除 api、admin、_next 与带扩展名的静态资源
  matcher: ["/((?!api|admin|_next|.*\\..*).*)"],
};
