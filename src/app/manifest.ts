import type { MetadataRoute } from "next";

// 홈 화면에 추가했을 때 앱처럼 보이게 하는 정보
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "꼬마깜뽀 아동복 도매몰",
    short_name: "꼬마깜뽀",
    description: "아동복 사장님을 위한 쉽고 편리한 도매 플랫폼",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#fff8f0",
    theme_color: "#ff7f5e",
    icons: [{ src: "/push-icon.png", sizes: "256x256", type: "image/png", purpose: "any" }],
  };
}
