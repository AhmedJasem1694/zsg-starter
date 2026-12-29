/**
 * The wordmark for whichever brand is serving.
 *
 * One import for every caller, so no screen has to know which brand it is in.
 * The legal brand resolves to the existing ZaneLogo untouched, which is how
 * "identical before and after" is guaranteed: the component is not rewritten,
 * it is dispatched to.
 */

import { ZaneLogo } from "../ZaneLogo";
import { VidimusWordmark, type WordmarkProps } from "./VidimusWordmark";
import { brand } from "@/lib/brand";

export { VidimusWordmark };

/**
 * ZaneLogo takes a different size vocabulary (sm/md/lg) from the drawn sizes
 * here, so the two are mapped rather than merged. Merging would mean editing
 * ZaneLogo, and the legal brand has to come out of this pass unchanged.
 */
const ZANE_SIZE: Record<NonNullable<WordmarkProps["size"]>, "sm" | "md" | "lg"> = {
  24: "sm",
  32: "md",
  48: "lg",
};

export function Wordmark({ size = 32, variant = "full", className = "", title }: WordmarkProps) {
  if (brand().theme === "vidimus") {
    return <VidimusWordmark size={size} variant={variant} className={className} title={title} />;
  }
  return (
    <ZaneLogo
      size={ZANE_SIZE[size]}
      variant={variant === "mark" ? "symbol" : "full"}
      className={className}
    />
  );
}
