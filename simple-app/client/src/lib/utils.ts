/**
 * Class name merge, as shadcn expects it.
 *
 * clsx resolves conditionals; tailwind-merge resolves conflicts, so a variant
 * can be overridden at the call site without the two classes both landing in
 * the DOM and the winner being decided by stylesheet order.
 */
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
