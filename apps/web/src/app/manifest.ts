import type { MetadataRoute } from "next";
import { BRAND } from "@/config/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND.nameAr,
    short_name: BRAND.shortNameAr,
    description: BRAND.taglineAr,
    start_url: "/setup",
    display: "standalone",
    orientation: "any",
    dir: "rtl",
    lang: "ar",
    background_color: BRAND.themeColor,
    theme_color: BRAND.themeColor,
    categories: ["games", "entertainment"],
  };
}
