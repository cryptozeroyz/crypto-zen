"use client";

/**
 * ShareCallButton.tsx —— Track Record 分享按钮
 * 流程：点击 → 先拉取服务端生成的 1080×1350 PNG → 弹窗（Portal 挂到 body，
 * 避免卡片 transform 祖先导致 fixed 弹窗抖动）→ 下载 / 复制复用同一份 blob。
 */
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Dictionary, Locale } from "@/lib/i18n";

type ShareLabels = Dictionary["trackRecord"]["share"];

export default function ShareCallButton({
  id,
  symbol,
  locale,
  labels,
  compact = false,
}: {
  id: string;
  symbol: string;
  /** 分享图按该语言渲染（文案与图内标签都取自词典） */
  locale: Locale;
  labels: ShareLabels;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"download" | "copy" | null>(null);
  const [copied, setCopied] = useState(false);
  const blobUrlRef = useRef<string | null>(null);

  const makeUrl = (b: Blob) => {
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    const url = URL.createObjectURL(b);
    blobUrlRef.current = url;
    return url;
  };

  /* 点击：先取图，成功后开弹窗（图片已就绪，无骨架跳动） */
  const openShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError(null);
    try {
      const r = await fetch(`/api/market?type=share&id=${encodeURIComponent(id)}&locale=${locale}`);
      if (!r.ok) throw new Error(labels.failed);
      const b = await r.blob();
      setBlob(b);
      setOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : labels.failed);
      setOpen(true); // 失败也开弹窗展示错误
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(
    () => () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    },
    []
  );

  const download = () => {
    if (!blob) return;
    setBusy("download");
    try {
      const url = makeUrl(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${symbol.toLowerCase()}-track-record.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!blob) return;
    setBusy("copy");
    setCopied(false);
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      download(); // 剪贴板不可用时降级下载
    } finally {
      setBusy(null);
    }
  };

  const close = () => setOpen(false);

  return (
    <>
      <button
        type="button"
        onClick={(e) => void openShare(e)}
        disabled={loading}
        title={labels.button}
        aria-label={labels.button}
        className={compact ? "tr-action" : "tr-action tr-action--primary"}
      >
        {loading ? labels.loading : labels.button}
      </button>

      {open &&
        createPortal(
          <>
            <div className="tr-share__backdrop" onClick={close} aria-hidden="true" />
            <div className="tr-share__wrap">
              <div className="tr-share__panel" role="dialog" aria-modal="true" aria-label={labels.title.replace("{s}", symbol)}>
                <div className="tr-share__head">
                  <h3>{labels.title.replace("{s}", symbol)}</h3>
                  <button type="button" className="tr-drawer__close" onClick={close} aria-label={labels.close}>
                    ✕
                  </button>
                </div>
                {/* 固定比例容器：图片已预取，直接呈现，无跳动 */}
                <div className="tr-share__body">
                  {error ? (
                    <p className="tr-share__error">{error}</p>
                  ) : blob ? (
                    <div className="tr-share__preview">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={makeUrl(blob)} alt={`${symbol} Track Record 分享图预览`} />
                    </div>
                  ) : null}
                </div>
                <div className="tr-share__foot">
                  <button type="button" className="ui-btn ui-btn--primary ui-btn--sm" onClick={download} disabled={!!busy || !blob}>
                    {busy === "download" ? labels.downloading : labels.download}
                  </button>
                  <button type="button" className="ui-btn ui-btn--sm" onClick={() => void copy()} disabled={!!busy || !blob}>
                    {busy === "copy" ? labels.copying : copied ? labels.copied : labels.copy}
                  </button>
                </div>
              </div>
            </div>
          </>,
          document.body
        )}
    </>
  );
}
