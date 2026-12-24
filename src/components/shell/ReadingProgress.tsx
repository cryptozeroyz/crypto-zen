"use client";

import { useEffect, useState } from "react";

/** 阅读进度条：固定在视口顶部，按页面滚动比例缩放 */
export default function ReadingProgress() {
  const [ratio, setRatio] = useState(0);

  useEffect(() => {
    const update = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - doc.clientHeight;
      setRatio(max > 0 ? Math.min(1, Math.max(0, doc.scrollTop / max)) : 0);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return <div className="read-progress" style={{ transform: `scaleX(${ratio})` }} aria-hidden="true" />;
}
