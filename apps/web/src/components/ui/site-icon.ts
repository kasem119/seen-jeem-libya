import type { Metadata } from "next";
const artwork =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0a1628"/><path d="M10 50V30Q10 18 32 8Q54 18 54 30V50ZM20 50V32Q20 24 32 19Q44 24 44 32V50Z" fill="#d9a441" fill-rule="evenodd"/><path fill="#2ec4b6" d="M32 28L40 36L32 44L24 36Z"/></svg>';
export const siteIcon: Metadata = {
  icons: { icon: "data:image/svg+xml," + encodeURIComponent(artwork) },
};
