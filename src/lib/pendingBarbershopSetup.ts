export type PendingBarbershopSetup = {
  userId?: string;
  planId?: string | null;
  selectedPlanName?: string | null;
  selectedPlanPrice?: number | null;
  shopName: string;
  shopPhone?: string;
  shopAddress?: string;
  shopDescription?: string;
  barberName?: string;
  barberPhone?: string;
  barberBio?: string;
  paymentMethod?: "pix" | "card" | "cash" | "free";
};

const STORAGE_KEY = "pending_barbershop_setup";

const canUseStorage = () => typeof window !== "undefined";

export const savePendingBarbershopSetup = (setup: PendingBarbershopSetup) => {
  if (!canUseStorage()) return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(setup));
};

export const getPendingBarbershopSetup = (): PendingBarbershopSetup | null => {
  if (!canUseStorage()) return null;

  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return null;

  try {
    const parsed = JSON.parse(raw) as PendingBarbershopSetup;
    if (!parsed?.shopName || typeof parsed.shopName !== "string") {
      return null;
    }
    return parsed;
  } catch {
    clearPendingBarbershopSetup();
    return null;
  }
};

export const clearPendingBarbershopSetup = () => {
  if (!canUseStorage()) return;
  localStorage.removeItem(STORAGE_KEY);
};
