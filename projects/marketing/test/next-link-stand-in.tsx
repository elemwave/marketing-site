import type { AnchorHTMLAttributes } from "react";

type NextLinkStandInProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/**
 * Stands in for `next/link` (`vi.mock("next/link", () => import("@/test/next-link-stand-in"))`)
 * and marks what it draws with `data-framework-link`, so a test can tell a
 * link through the framework's router from a plain document link. The real
 * component draws the same `a href` either way.
 */
export default function NextLinkStandIn({ href, children, ...rest }: NextLinkStandInProps) {
  return (
    <a href={href} data-framework-link="" {...rest}>
      {children}
    </a>
  );
}
