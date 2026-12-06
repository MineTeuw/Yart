import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Yart Client",
    short_name: "Yart",
    description: "Own the night. Rule the winter.",
    start_url: "/",
    display: "standalone",
    background_color: "#070a12",
    theme_color: "#8b5cf6",
    icons: [
      {
        src: "/assets/icon.png",
        sizes: "256x256",
        type: "image/png",
      },
    ],
  };
}
