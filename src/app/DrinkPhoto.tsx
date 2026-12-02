"use client";
import Image from "next/image";
import { useState } from "react";

/**
 * A Drink photo, resized and cached by next/image. CSS sets the shown size; `sizes` picks the download.
 * If the resize fails (Neon storage sometimes takes longer than Next's fixed 7 s), it loads the original instead.
 */
export function DrinkPhoto({ src, alt = "", sizes }: { src: string; alt?: string; sizes: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  return (
    <Image src={src} alt={alt} width={512} height={768} sizes={sizes} unoptimized={failedSrc === src} onError={() => setFailedSrc(src)} />
  );
}
