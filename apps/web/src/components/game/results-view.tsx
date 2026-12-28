import Link from "next/link";
import { toss, type Controls } from "@/hooks/use-mock-match";
import { ar, colors } from "./copy-ar";
import { Button } from "../ui/button";
import { Num } from "../ui/badge";
import { Crest } from "./crest";
export function ResultsView({ s, send }: Controls) {
  if (!s.winner) return null;
  const team = s.teams[s.winner];
  return (
    <section className="results">
      {Array.from({ length: 48 }, (_, i) => (
        <i
          aria-hidden
          key={i}
          style={{
            insetInlineStart: ((i * 37) % 99) + "%",
            animationDelay: (i % 8) * 0.09 + "s",
            background: ["#e70013", "#000", "#239e46", "#d9a441"][i % 4],
          }}
        />
      ))}
      <Crest />
      <h2>{ar.winner}</h2>
      <h1 style={{ color: colors[team.color] }}>{team.name}</h1>
      <div className="row">
        {Object.values(s.teams).map((t) => (
          <h3 key={t.id}>
            {t.name} <Num n={t.score} />
          </h3>
        ))}
      </div>
      <Button
        variant="primary"
        onClick={() =>
          send({
            type: "REMATCH",
            starterTeam: toss(),
            matchId: crypto.randomUUID(),
          })
        }
      >
        {ar.again}
      </Button>
      <Link className="btn ghost" href="/setup">
        {ar.new}
      </Link>
    </section>
  );
}
