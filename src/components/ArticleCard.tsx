/**
 * ArticleCard.tsx —— 统一的文章卡片（CZ2.0 原型版）
 * 封面规则：作者上传了自定义封面 → 显示图片（功能保留）；
 * 否则使用原型式纯蓝封面块（CRYPTOZEN / RESEARCH 眉题 + 大写主题词），
 * 不再请求 /api/cover 生成图（该接口仍服务 OG/分享场景）。
 */

import Link from "next/link";
import type { PostMeta } from "@/lib/posts";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";

interface ArticleCardProps {
  post: PostMeta;
  locale: Locale;
  t: Dictionary;
}

export default function ArticleCard({ post, locale, t }: ArticleCardProps) {
  /* 封面大词：优先取拉丁字母标签（ticker 感，如 LEAN/POIS），退化为 RESEARCH */
  const latinTag = post.tags.find((x) => /[a-zA-Z]/.test(x) && x.length <= 14);
  const bigWord = (latinTag ?? "Research").toUpperCase().slice(0, 18);
  return (
    <Link
      href={`/${locale}/writing/${post.slug}`}
      className="group flex h-full flex-col overflow-hidden rounded-md border border-line bg-card transition-colors hover:border-brand"
    >
      {post.cover ? (
        /* 作者自定义封面（保留既有能力） */
        <div className="aspect-[16/9] overflow-hidden bg-codebg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.cover}
            alt={post.title}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
          />
        </div>
      ) : (
        /* 原型式纯蓝封面块 */
        <div className="flex aspect-[16/9] flex-col justify-between bg-brand p-5">
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.18em] text-white/70">
            CryptoZen / Research
          </span>
          <span className="truncate font-display text-[26px] font-extrabold tracking-tight text-white">
            {bigWord}
          </span>
        </div>
      )}

      <div className="flex flex-1 flex-col p-4">
        <time dateTime={post.date} className="text-[11px] font-bold tracking-[0.15em] tabular-nums text-brand">
          {formatDate(post.date, locale)}
        </time>

        <h3 className="mt-1.5 font-display font-bold leading-snug tracking-tight text-heading line-clamp-2 transition-colors group-hover:text-brand">
          {post.title}
        </h3>

        <p className="mt-1.5 line-clamp-2 flex-1 text-[13px] leading-relaxed text-muted">
          {post.excerpt}
        </p>

        <p className="mt-3 text-[11px] text-muted">
          {post.tags.length > 0 && <>{post.tags.join(" / ")} · </>}
          {t.post.minRead.replace("{n}", String(post.readingTime))} →
        </p>
      </div>
    </Link>
  );
}
