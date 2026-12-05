import type { Metadata } from "next";
import Link from "next/link";
import { MessageBand } from "@/components/site/MessageBand";
import { pillButtonClassName } from "@/components/site/PillButton";

export const metadata: Metadata = {
  // The root layout's title template appends the brand.
  title: "Page not found",
};

/**
 * The static export writes this out as 404.html, which the distribution serves
 * for any path with no page document. It has no navigation entry, so no
 * current route to mark. The root layout supplies the header, the `main`
 * landmark and the footer; this page contributes only its own content.
 */
export default function NotFound() {
  return (
    <MessageBand
      heading="Page not found"
      lead="The page you were looking for does not exist or has moved."
    >
      <Link href="/" className={pillButtonClassName}>
        Back to the home page
      </Link>
    </MessageBand>
  );
}
