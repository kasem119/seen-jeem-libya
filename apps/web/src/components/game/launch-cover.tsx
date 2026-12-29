"use client";
import Image from "next/image";
import { useState } from "react";
import { Crest } from "./crest";
export function LaunchCover({ file }: { file: string }) {
  const [failed, fail] = useState(false);
  return failed ? (
    <Crest />
  ) : (
    <Image
      width={256}
      height={256}
      unoptimized
      alt=""
      src={"/api/media/categories/" + file}
      onError={() => fail(true)}
    />
  );
}
