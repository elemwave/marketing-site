import Link from "next/link";
import { MessageBand } from "@/components/site/MessageBand";
import { pillButtonClassName } from "@/components/site/PillButton";

// Placeholder wording, put to Elemwave for approval on EWM-210.
const HEADING = "Something went wrong";
const LEAD = "This page could not be shown. Reloading it usually helps.";
const RELOAD_LABEL = "Reload the page";
const HOME_LABEL = "Back to the home page";

interface FailureScreenProps {
  /**
   * How the link home navigates: through the framework's router, or as a full
   * document load for the last-resort screen, where the router may be what
   * failed.
   */
  homeNavigation?: "router" | "document";
}

/**
 * What a page that could not be drawn shows instead: the not-found page's band,
 * a reload and a way home. It reads nothing of the failure, so nothing of it can
 * reach the visitor. The reload is a full document load, so a tab left open
 * across a release picks up the new release.
 */
export function FailureScreen({ homeNavigation = "router" }: FailureScreenProps) {
  return (
    <MessageBand heading={HEADING} lead={LEAD}>
      <div className="flex flex-wrap items-center justify-center gap-4">
        <button
          type="button"
          className={pillButtonClassName}
          onClick={() => window.location.reload()}
        >
          {RELOAD_LABEL}
        </button>
        {homeNavigation === "document" ? (
          // eslint-disable-next-line @next/next/no-html-link-for-pages -- a full load: the framework's router may be what failed (see the style guide's PillButton entry)
          <a href="/" className={pillButtonClassName}>
            {HOME_LABEL}
          </a>
        ) : (
          <Link href="/" className={pillButtonClassName}>
            {HOME_LABEL}
          </Link>
        )}
      </div>
    </MessageBand>
  );
}
