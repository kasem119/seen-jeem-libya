"use client";
import Image from "next/image";
import { useState, useEffect } from "react";
import { labels as l } from "@/components/admin/labels";
export default function Media() {
  const [url, set] = useState(""),
    [error, fail] = useState(false);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
    },
    [url],
  );
  const types = ["image/webp", "image/jpeg", "image/png", "image/avif"];
  return (
    <>
      <h1>{l.media}</h1>
      <article>
        <p>{l.preview}</p>
        <label>
          {l.file}
          <input
            type="file"
            accept={types.join(",")}
            onChange={(e) => {
              const file = e.target.files?.[0];
              const valid =
                file && types.includes(file.type) && file.size <= 2097152;
              fail(Boolean(file && !valid));
              set(valid ? URL.createObjectURL(file) : "");
            }}
          />
        </label>
        {error && <p role="alert">{l.fileError}</p>}
        {url && (
          <Image
            src={url}
            alt={l.file}
            unoptimized
            width={640}
            height={400}
            className="max-h-96 object-contain"
            onError={() => {
              set("");
              fail(true);
            }}
          />
        )}
      </article>
    </>
  );
}
