import type { ReactNode } from "react";

interface MessageBandProps {
  heading: string;
  lead: string;
  /** The band's actions, drawn below the lead. */
  children: ReactNode;
}

/**
 * The full-width dark band a page draws when it has a message to give instead
 * of content: the not-found page and the failure screens. It contributes only
 * its own content; the header, the footer and the `main` landmark come from
 * whatever frames it.
 */
export function MessageBand({ heading, lead, children }: MessageBandProps) {
  return (
    <section className="bg-navy-950">
      <div className="mx-auto flex min-h-[50vh] max-w-[760px] flex-col items-center justify-center gap-6 px-[clamp(20px,4vw,56px)] pb-[clamp(56px,8vw,110px)] pt-[clamp(40px,6vw,72px)] text-center">
        <h1 className="m-0 font-heading text-[clamp(32px,5vw,60px)] font-semibold leading-[1.2] tracking-[1px] text-white">
          {heading}
        </h1>
        <p className="m-0 max-w-[640px] text-[clamp(16px,1.5vw,18px)] font-light leading-[1.7] text-white/85">
          {lead}
        </p>
        {children}
      </div>
    </section>
  );
}
