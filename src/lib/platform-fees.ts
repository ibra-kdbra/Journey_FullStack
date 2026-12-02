/**
 * Agency fee percent. `NEXT_PUBLIC_PLATFORM_AGENCY_PERCENT` is preferred; the
 * old misspelled `NEXT_PUBLIC_PLATFORM_AGENY_PERCENT` is still honoured so
 * existing deployments keep working. Both are referenced literally so Next.js
 * can inline them at build time.
 */
export const getAgencyPercent = (): string | undefined =>
  process.env.NEXT_PUBLIC_PLATFORM_AGENCY_PERCENT ||
  process.env.NEXT_PUBLIC_PLATFORM_AGENY_PERCENT ||
  undefined
