/**
 * What the signed-in company's package grants.
 *
 * One hook, read by the navigation, the routes and the export buttons, so
 * that the three cannot disagree. They disagreeing is the specific failure
 * worth designing against: a hidden nav item whose route still renders is not
 * a package, it is a cosmetic tidy-up, and a route that redirects while its
 * nav link stays visible is a dead link the customer clicks every day.
 *
 * ── This is not a security boundary ────────────────────────────────────────
 *
 * It gates what a signed-in user is shown. The API does not enforce packages,
 * so a user who knows the URL can still reach the underlying data, and anyone
 * reading the bundle can see what the other package contains. That is the
 * honest description, and it is also the right scope: a package is a
 * commercial arrangement with a customer, not a defence against them. If it
 * ever needs to be a boundary, the enforcement goes on the routes in
 * server/routes.ts, and this hook stays as the thing that stops a customer
 * being shown a page they did not buy.
 */

import { useQuery } from "@tanstack/react-query";
import { getCompany } from "./api";
import type { Company } from "./types";
import { featuresFor, packageOf, type PackageFeatures, type PackageId } from "../../../shared/brand";

/**
 * While the company is still loading there is nothing to gate on.
 *
 * Granting everything during the gap is deliberate. The alternative, denying
 * until loaded, flashes a redirect away from a page the customer is entitled
 * to and lands them somewhere they did not ask to be; showing a nav item a
 * beat early is the cheaper mistake, and the route guards below resolve from
 * the same query so the two settle together.
 */
const WHILE_LOADING: PackageFeatures = featuresFor("both");

export interface PackageState extends PackageFeatures {
  /** The resolved package, or undefined until the company has loaded. */
  packageId: PackageId | undefined;
  loading: boolean;
}

export function usePackage(): PackageState {
  // The same query key every other consumer uses, so this adds no request.
  const { data: company, isLoading } = useQuery<Company>({
    queryKey: ["company"],
    queryFn: getCompany,
    retry: false,
  });

  if (!company) {
    return { ...WHILE_LOADING, packageId: undefined, loading: isLoading };
  }

  const packageId = packageOf(company.package);
  return { ...featuresFor(packageId), packageId, loading: false };
}
