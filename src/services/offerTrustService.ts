import { OfferRecord, VerificationStatus } from '../types/domain';
import { calculateAnnualTotalComp } from '../utils/formatters';

/**
 * Service abstraction layer for future REST/GraphQL API replacement.
 * Currently operates deterministically on local demo state without claiming real cryptographic verification.
 */
export const offerService = {
  filterOffers(
    offers: OfferRecord[],
    filters: { query?: string; verificationStatus?: VerificationStatus | 'all'; candidateId?: string }
  ): OfferRecord[] {
    const q = (filters.query ?? '').trim().toLowerCase();
    return offers.filter((offer) => {
      if (filters.candidateId && offer.candidateId !== filters.candidateId) return false;
      if (
        filters.verificationStatus &&
        filters.verificationStatus !== 'all' &&
        offer.verificationStatus !== filters.verificationStatus
      ) {
        return false;
      }
      if (!q) return true;
      return (
        offer.id.toLowerCase().includes(q) ||
        offer.passportToken.toLowerCase().includes(q) ||
        offer.companyName.toLowerCase().includes(q) ||
        offer.roleTitle.toLowerCase().includes(q) ||
        offer.candidateName.toLowerCase().includes(q)
      );
    });
  },

  computeCompensationBenchmarks(offers: OfferRecord[], levelFilter = 'all') {
    const filtered =
      levelFilter === 'all'
        ? offers
        : offers.filter((o) => o.level.toLowerCase().includes(levelFilter.toLowerCase()));

    if (filtered.length === 0) {
      return { count: 0, p25: 0, median: 0, p75: 0, p90: 0, avgBase: 0 };
    }

    const totals = filtered.map((o) => calculateAnnualTotalComp(o.compensation)).sort((a, b) => a - b);
    const bases = filtered.map((o) => o.compensation.baseSalary);
    const percentile = (arr: number[], p: number) => {
      const idx = Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * p)));
      return arr[idx];
    };

    return {
      count: filtered.length,
      p25: percentile(totals, 0.25),
      median: percentile(totals, 0.5),
      p75: percentile(totals, 0.75),
      p90: percentile(totals, 0.9),
      avgBase: Math.round(bases.reduce((acc, v) => acc + v, 0) / bases.length),
    };
  },
};
