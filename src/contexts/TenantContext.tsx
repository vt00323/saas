import { createContext, useContext, useState, ReactNode } from "react";

type TenantContextType = {
  barbershopId: string | null;
  slug: string | null;
  barbershopName: string | null;
  tenantStatus: string | null;
  billingDueDate: string | null;
  setTenant: (id: string, slug: string, name: string) => void;
  clearTenant: () => void;
  requireTenant: () => string;
  updateSlug: (newSlug: string) => void;
  setTenantStatus: (status: string | null) => void;
  setBillingDueDate: (date: string | null) => void;
};

const TENANT_BARBERSHOP_ID_KEY = "tenant_barbershop_id";
const TENANT_SLUG_KEY = "tenant_slug";
const TENANT_NAME_KEY = "tenant_name";
const OWNER_IMPERSONATING_KEY = "owner_impersonating";
const LAST_KEY = "last_barbershop_id";

export const clearStoredTenant = () => {
  localStorage.removeItem(TENANT_BARBERSHOP_ID_KEY);
  localStorage.removeItem(TENANT_SLUG_KEY);
  localStorage.removeItem(TENANT_NAME_KEY);
};

export const clearStoredRouteAccessState = () => {
  clearStoredTenant();
  localStorage.removeItem(OWNER_IMPERSONATING_KEY);
};

const TenantContext = createContext<TenantContextType>({
  barbershopId: null,
  slug: null,
  barbershopName: null,
  tenantStatus: null,
  billingDueDate: null,
  setTenant: () => {},
  clearTenant: () => {},
  requireTenant: () => { throw new Error("Tenant não definido"); },
  updateSlug: () => {},
  setTenantStatus: () => {},
  setBillingDueDate: () => {},
});

export const useTenant = () => useContext(TenantContext);

export const getLastBarbershopId = (): string | null =>
  localStorage.getItem(LAST_KEY);

export const TenantProvider = ({ children }: { children: ReactNode }) => {
  const [barbershopId, setBarbershopId] = useState<string | null>(() =>
    localStorage.getItem(TENANT_BARBERSHOP_ID_KEY)
  );
  const [slug, setSlug] = useState<string | null>(() =>
    localStorage.getItem(TENANT_SLUG_KEY)
  );
  const [barbershopName, setBarbershopName] = useState<string | null>(() =>
    localStorage.getItem(TENANT_NAME_KEY)
  );
  const [tenantStatus, setTenantStatusState] = useState<string | null>(null);
  const [billingDueDate, setBillingDueDateState] = useState<string | null>(null);

  const setTenant = (id: string, slug: string, name: string) => {
    setBarbershopId(id);
    setSlug(slug);
    setBarbershopName(name);
    localStorage.setItem(TENANT_BARBERSHOP_ID_KEY, id);
    localStorage.setItem(TENANT_SLUG_KEY, slug);
    localStorage.setItem(TENANT_NAME_KEY, name);
    localStorage.setItem(LAST_KEY, id);
  };

  const clearTenant = () => {
    setBarbershopId(null);
    setSlug(null);
    setBarbershopName(null);
    setTenantStatusState(null);
    setBillingDueDateState(null);
    clearStoredTenant();
  };

  const requireTenant = (): string => {
    const id = barbershopId;
    if (!id) throw new Error("Tenant não definido. Selecione uma barbearia.");
    return id;
  };

  const updateSlug = (newSlug: string) => {
    setSlug(newSlug);
    localStorage.setItem("tenant_slug", newSlug);
  };

  const setTenantStatus = (status: string | null) => setTenantStatusState(status);
  const setBillingDueDate = (date: string | null) => setBillingDueDateState(date);

  return (
    <TenantContext.Provider value={{
      barbershopId, slug, barbershopName, tenantStatus, billingDueDate,
      setTenant, clearTenant, requireTenant, updateSlug, setTenantStatus, setBillingDueDate
    }}>
      {children}
    </TenantContext.Provider>
  );
};
