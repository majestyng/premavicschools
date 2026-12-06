/** @type {import('next').NextConfig} */

// One canonical host: premavicschools.com, no "www". A request to the www
// host is redirected permanently (308) to the same path without it, so the
// two never compete for the same page in search results.
//
// Vercel already serves every request over HTTPS and redirects HTTP to it,
// so there is no http->https rule to write here. The redirect below only
// fires on the www host, and sends it to a different host, so it cannot loop.

const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,

  async redirects() {
    return [
      {
        source: "/:path*",
        has: [{ type: "host", value: "www.premavicschools.com" }],
        destination: "https://premavicschools.com/:path*",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        // Sensible, non-breaking defaults. No CSP here: the portal loads the
        // Firebase SDK and Google Fonts, and a wrong CSP would break sign-in.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
    ];
  },
};

export default nextConfig;
