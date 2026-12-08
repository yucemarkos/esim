import type { PlatformSettings, Supplier, SupplierQuote } from './types';

export function calculateSalePrice(
  costTry: number,
  profitPercent: number,
  profitFixedTry: number
): { salePriceTry: number; profitAmountTry: number } {
  const safeCost = Math.max(0, Number(costTry) || 0);
  const safePercent = Math.max(0, Number(profitPercent) || 0);
  const safeFixed = Math.max(0, Number(profitFixedTry) || 0);

  const percentAdded = (safeCost * safePercent) / 100;
  const rawSale = safeCost + percentAdded + safeFixed;
  const salePriceTry = Math.round(rawSale * 100) / 100;
  const profitAmountTry = Math.round((salePriceTry - safeCost) * 100) / 100;

  return { salePriceTry, profitAmountTry };
}

export function compareAndSelectSuppliers(
  suppliers: Supplier[],
  settings: Pick<PlatformSettings, 'profitPercent' | 'profitFixedTry'>,
  countryCode?: string,
  serviceType?: string
): SupplierQuote[] {
  const filtered = suppliers.filter((s) => {
    if (countryCode && s.countryCode !== countryCode) return false;
    if (serviceType && s.serviceType !== serviceType) return false;
    return true;
  });

  const eligible = filtered.filter((s) => s.active && s.availableCount > 0);
  const sortedEligible = [...eligible].sort((a, b) => {
    if (a.costTry !== b.costTry) return a.costTry - b.costTry;
    return a.latencyMs - b.latencyMs;
  });
  const optimalId = sortedEligible[0]?.id;

  return filtered
    .map((supplier) => {
      const { salePriceTry, profitAmountTry } = calculateSalePrice(
        supplier.costTry,
        settings.profitPercent,
        settings.profitFixedTry
      );
      return {
        ...supplier,
        salePriceTry,
        profitPercentApplied: settings.profitPercent,
        profitFixedTryApplied: settings.profitFixedTry,
        profitAmountTry,
        isOptimal: supplier.id === optimalId,
      };
    })
    .sort((a, b) => {
      if (a.isOptimal !== b.isOptimal) return a.isOptimal ? -1 : 1;
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.salePriceTry - b.salePriceTry;
    });
}

export function formatTry(amount: number): string {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
