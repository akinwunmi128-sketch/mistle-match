import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  headers: async () => [
    {
      // Match pages contain secret tokens in the URL; avoid leaking them via referrer.
      source: "/match/:token*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    },
    {
      // Claim pages also contain private single-use tokens in the URL.
      source: "/claim/:token*",
      headers: [{ key: "Referrer-Policy", value: "no-referrer" }],
    },
  ],
};

export default nextConfig;
