import Image from "next/image";
import { useState } from "react";
import { Crest } from "./crest";
export function Cover({ url, alt }: { url: string | null; alt: string }) {
  const [failed, set] = useState("");
  return (
    <span className="art">
      {url && url !== failed ? (
        <Image
          unoptimized
          loading="eager"
          fill
          alt={alt}
          src={url}
          onError={() => set(url)}
        />
      ) : (
        <Crest />
      )}
    </span>
  );
}
