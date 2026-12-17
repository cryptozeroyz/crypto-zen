import Link from "next/link";
import type { ReactNode } from "react";

export function Kicker({ children }: { children: ReactNode }) {
  return <span className="ed-kicker">{children}</span>;
}

export function PageIntro({ eyebrow, title, lead }: { eyebrow: string; title: ReactNode; lead?: ReactNode }) {
  return (
    <header className="ed-page-intro">
      <div className="ed-breadcrumb">CRYPTOZEN / {eyebrow}</div>
      <h1 className="ed-page-title">{title}</h1>
      {lead && <p className="ed-page-lead">{lead}</p>}
    </header>
  );
}

export function SectionHead({ kicker, title, aside, id }: { kicker: string; title: ReactNode; aside?: ReactNode; id?: string }) {
  return (
    <div className="ed-section-head">
      <div>
        <Kicker>{kicker}</Kicker>
        <h2 className="ed-section-title" id={id}>{title}</h2>
      </div>
      {aside && <div className="ed-section-index">{aside}</div>}
    </div>
  );
}

export function TextLink({ href, children, external = false }: { href: string; children: ReactNode; external?: boolean }) {
  if (external) {
    return <a className="ed-text-link" href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
  }
  return <Link className="ed-text-link" href={href}>{children}</Link>;
}
