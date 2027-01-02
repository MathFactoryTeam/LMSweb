import type { MetadataRoute } from "next";

/** 홈 화면에 추가하면 앱처럼 열린다. 아이폰은 이렇게 추가한 경우에만 알림을 받을 수 있다 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "여정의 아카이브",
    short_name: "아카이브",
    description: "학원 숙제 제출과 피드백",
    lang: "ko",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f6f8fb",
    theme_color: "#ffffff",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
