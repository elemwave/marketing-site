"use client";

import { FailureScreen } from "@/components/site/FailureScreen";

/**
 * What a page whose own content fails to draw is replaced with. The root
 * layout's header, `main` landmark and footer stay around it. It ignores the
 * framework's props: nothing of the failure is shown, and the reload is a full
 * document load rather than a redraw of the failed part. With no metadata of
 * its own, the tab keeps the failed page's title.
 */
export default function ErrorPage() {
  return <FailureScreen homeNavigation="router" />;
}
