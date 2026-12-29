import "@/styles/game.css";
import { GhadamesBackdrop } from "@/components/ui/ghadames-backdrop";
import { Stage } from "@/components/game/stage";
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <main className="arena">
      <GhadamesBackdrop />
      <Stage>{children}</Stage>
    </main>
  );
}
export { siteIcon as metadata } from "@/components/ui/site-icon";
