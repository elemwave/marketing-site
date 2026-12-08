import type { NextConfig } from "next";

const defaultAllowedDevOrigins = ["test.localhost.elemwave.com", "*.overboards.aircury.net"];

const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? defaultAllowedDevOrigins.join(","))
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const nextConfig: NextConfig = {
  // The site has no server-side behaviour, so it ships as static files to the
  // S3 origin behind CloudFront (see specs/decisions/staging-on-s3-and-cloudfront.md).
  output: "export",
  // The Image Optimization API needs a server, and the export has none, so
  // `next/image` serves its sources untouched.
  images: {
    unoptimized: true,
  },
  // The build fails on any warning line it prints (scripts/fail-on-build-warnings.mjs).
  // A Turbopack issue is accepted only through `turbopack.ignoreIssue` here, and
  // each entry carries a comment beside it giving the warning's text, why it is
  // accepted and what would lift it.
  //
  // Pin the workspace root to this app (a stray lockfile in $HOME otherwise
  // makes Next infer the wrong root and warn during build).
  turbopack: {
    root: __dirname,
  },
  allowedDevOrigins,
};

export default nextConfig;
