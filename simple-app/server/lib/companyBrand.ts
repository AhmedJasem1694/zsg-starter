/**
 * The brand and package of a company, read from the database.
 *
 * Needed because not everything that writes to a customer is a response to one
 * of their requests. An approval request can be raised by the inbound-email
 * pipeline and the monthly report by a timer, and neither has a Host header to
 * resolve a brand from. The company's own package is the signal in that case;
 * see brandForPackage() in shared/brand.ts for why, and for what it costs.
 *
 * Kept out of shared/brand.ts deliberately: that file is imported by the
 * browser bundle and must stay free of anything that touches PocketBase.
 */

import { pb } from "../pb.js";
import {
  BRANDS,
  brandForPackage,
  packageOf,
  type Brand,
  type BrandId,
  type PackageId,
} from "../../shared/brand.js";

export interface CompanyBrand {
  package: PackageId;
  brand: BrandId;
}

/**
 * Falls back to the default package rather than throwing.
 *
 * A company that cannot be read is a problem, but it is not this function's
 * problem: the caller is usually trying to send an email, and failing to send
 * it because a lookup failed is strictly worse than sending it under the
 * established brand. The read is already best-effort everywhere it is used.
 */
export async function companyBrand(companyId: string): Promise<CompanyBrand> {
  const record = await pb
    .collection("companies")
    .getOne(companyId, { fields: "id,package" })
    .catch(() => null);
  const pkg = packageOf(record?.["package"] as string | undefined);
  return { package: pkg, brand: brandForPackage(pkg) };
}

/**
 * The full brand a company should be written to as.
 *
 * For the inbound reply paths, which sign their messages and quote a support
 * address. Those were hardcoded to the legal brand, so a business-package
 * company that emailed its contracts in got a reply signed with the other
 * brand's name and pointing at the other brand's mailbox.
 */
export async function companyBrandRecord(companyId: string): Promise<Brand> {
  return BRANDS[(await companyBrand(companyId)).brand];
}
