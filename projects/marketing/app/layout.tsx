import type { Metadata } from "next";
import localFont from "next/font/local";
import { BookingModalProvider } from "@/components/booking/BookingModalProvider";
import { Header } from "@/components/site/Header";
import { Footer } from "@/components/site/Footer";
import { SITE_URL } from "@/lib/site-content";
import "./globals.css";

// The typefaces are kept in the repository (`./fonts`, each beside its licence)
// so that every build ships the same files and none fetches them.
const montserrat = localFont({
  src: "./fonts/montserrat-latin-wght-normal.woff2",
  weight: "400 700",
  variable: "--font-montserrat",
});

const inter = localFont({
  src: "./fonts/inter-latin-wght-normal.woff2",
  weight: "300 600",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  // Resolves the preview image and every other relative metadata address
  // against production. Canonical addresses are set per page, never here, so
  // the not-found page does not inherit one.
  metadataBase: new URL(SITE_URL),
  title: {
    // Pages without a title of their own (the not-found page sets one).
    default: "Elemwave - Advanced electromagnetics simulations",
    template: "%s | Elemwave",
  },
  description:
    "Innovative solutions for advanced electromagnetics simulations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const calendlyUrl = process.env.CALENDLY_URL;

  if (!calendlyUrl) {
    throw new Error(
      "CALENDLY_URL is not set; the booking modal has no scheduling page to open.",
    );
  }

  return (
    <html lang="en" className={`${montserrat.variable} ${inter.variable}`}>
      <body>
        <BookingModalProvider calendlyUrl={calendlyUrl}>
          <Header />
          <main id="main-content">
            {children}
          </main>
          <Footer />
        </BookingModalProvider>
      </body>
    </html>
  );
}
