import "@/styles/admin.css";
import { Shell } from "@/components/admin/session";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <Shell>{children}</Shell>;
}
export { siteIcon as metadata } from "@/components/ui/site-icon";
