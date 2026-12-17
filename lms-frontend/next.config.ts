import type { NextConfig } from "next";

// 배포 사이트에서는 브라우저가 같은 주소의 /api 로 부르고, Vercel 이 OCI 백엔드로 넘겨준다.
// 그래서 로그인 쿠키가 이 사이트 쿠키가 되고 CORS 도 필요 없다.
const BACKEND_ORIGIN = (process.env.BACKEND_ORIGIN ?? "https://161-118-226-110.sslip.io").replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_ORIGIN}/api/:path*` }];
  },
};

export default nextConfig;
