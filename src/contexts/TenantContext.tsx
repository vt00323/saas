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

const LAST_KEY = "last_barbershop_id";

export const getLastBarbershopId = (): string | null =>
  localStorage.getItem(LAST_KEY);

export const TenantProvider = ({ children }: { children: ReactNode }) => {
  const [barbershopId, setBarbershopId] = useState<string | null>(() =>
    localStorage.getItem("tenant_barbershop_id")
  );
  const [slug, setSlug] = useState<string | null>(() =>
    localStorage.getItem("tenant_slug")
  );
  const [barbershopName, setBarbershopName] = useState<string | null>(() =>
    localStorage.getItem("tenant_name")
  );
  const [tenantStatus, setTenantStatusState] = useState<string | null>(null);
  const [billingDueDate, setBillingDueDateState] = useState<string | null>(null);

  const setTenant = (id: string, slug: string, name: string) => {
    setBarbershopId(id);
    setSlug(slug);
    setBarbershopName(name);
    localStorage.setItem("tenant_barbershop_id", id);
    localStorage.setItem("tenant_slug", slug);
    localStorage.setItem("tenant_name", name);
    localStorage.setItem(LAST_KEY, id);
  };

  const clearTenant = () => {
    setBarbershopId(null);
    setSlug(null);
    setBarbershopName(null);
    setTenantStatusState(null);
    setBillingDueDateState(null);
    localStorage.removeItem("tenant_barbershop_id");
    localStorage.removeItem("tenant_slug");
    localStorage.removeItem("tenant_name");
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
