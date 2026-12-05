"use client";

import { FailureScreen } from "@/components/site/FailureScreen";
import "./globals.css";

/**
 * The last resort, for a failure of the root layout itself, the booking
 * provider included. It replaces the whole document, so it brings its own
 * `html`, `body`, styles and `main` landmark, and uses nothing the layout
 * provides: no header, no footer, no provider. The layout's typefaces are not
 * loaded here, so the visitor's own sans-serif stands in, and the way home is a
 * full document load. It ignores the framework's props: nothing of the failure
 * is shown.
 */
export default function GlobalError() {
  return (
    <html lang="en" className="font-sans">
      <body>
        <title>Something went wrong | Elemwave</title>
        <main id="main-content">
          <FailureScreen homeNavigation="document" />
        </main>
      </body>
    </html>
  );
}
