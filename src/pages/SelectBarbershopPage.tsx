import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Store, ArrowRight, Plus, Search } from "lucide-react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";
import {
  clearPendingBarbershopSetup,
  getPendingBarbershopSetup,
} from "@/lib/pendingBarbershopSetup";

type BarbershopLink = {
  barbershop_id: string;
  role: string;
  barbershop: { id: string; name: string; slug: string };
};

const SelectBarbershopPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { setTenant } = useTenant();
  const navigate = useNavigate();
  const [links, setLinks] = useState<BarbershopLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState("Carregando...");

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      navigate("/login", { replace: true });
      return;
    }

    let active = true;

    const openLinkedBarbershop = (link: BarbershopLink) => {
      setTenant(link.barbershop.id, link.barbershop.slug, link.barbershop.name);
      navigate(link.role === "admin" || link.role === "staff" ? "/admin" : `/${link.barbershop.slug}`, {
        replace: true,
      });
    };

    const provisionPendingBarbershop = async () => {
      const pendingSetup = getPendingBarbershopSetup();
      if (!pendingSetup || (pendingSetup.userId && pendingSetup.userId !== user.id)) {
        return false;
      }

      let resolvedPlanId = pendingSetup.planId ?? null;

      if (!resolvedPlanId) {
        const { data: activePlans } = await supabase
          .from("plans")
          .select("id, name, price, recommended")
          .eq("is_active", true)
          .order("price", { ascending: true });

        const matchedPlan = (activePlans || []).find((plan) => {
          const sameName = pendingSetup.selectedPlanName ? plan.name === pendingSetup.selectedPlanName : false;
          const samePrice = typeof pendingSetup.selectedPlanPrice === "number"
            ? Number(plan.price) === Number(pendingSetup.selectedPlanPrice)
            : false;
          return sameName || samePrice;
        }) ?? (activePlans || []).find((plan) => plan.recommended) ?? activePlans?.[0];

        resolvedPlanId = matchedPlan?.id ?? null;
      }

      if (!resolvedPlanId) {
        navigate("/criar-barbearia", { replace: true });
        return true;
      }

      setStatusMessage("Finalizando sua barbearia...");

      try {
        const { data: result, error: createErr } = await supabase.rpc("create_barbershop" as any, {
          _name: pendingSetup.shopName.trim(),
          _plan_id: resolvedPlanId,
        });

        if (createErr) throw createErr;

        const barbershop = result as { id: string; slug: string; name: string };

        if (pendingSetup.shopAddress || pendingSetup.shopPhone || pendingSetup.shopDescription) {
          const { error: settingsError } = await supabase
            .from("barbershop_settings")
            .update({
              address: pendingSetup.shopAddress?.trim() || null,
              phone: pendingSetup.shopPhone?.trim() || null,
              description: pendingSetup.shopDescription?.trim() || null,
            })
            .eq("barbershop_id", barbershop.id);

          if (settingsError) throw settingsError;
        }

        const { error: barberError } = await supabase.from("barbers").insert({
          barbershop_id: barbershop.id,
          name: pendingSetup.barberName?.trim() || user.user_metadata?.full_name || "Barbeiro Principal",
          phone: pendingSetup.barberPhone?.trim() || null,
          bio: pendingSetup.barberBio?.trim() || null,
          is_active: true,
          is_available: true,
        });

        if (barberError) throw barberError;

        if (pendingSetup.paymentMethod === "cash") {
          const { error: statusError } = await supabase
            .from("barbershops")
            .update({ status: "pending_approval" })
            .eq("id", barbershop.id);

          if (statusError) throw statusError;
        }

        clearPendingBarbershopSetup();
        localStorage.removeItem("pending_cash_payment");
        setTenant(barbershop.id, barbershop.slug, barbershop.name);

        window.location.assign(
          pendingSetup.paymentMethod === "cash"
            ? "/admin/plano-bloqueado?reason=pending_approval"
            : "/admin"
        );

        return true;
      } catch (error) {
        console.error("Erro ao provisionar barbearia pendente:", error);
        navigate("/criar-barbearia", { replace: true });
        return true;
      }
    };

    const fetch = async () => {
      const { data: isOwnerRole } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "owner" as const,
      });

      if (!active) return;

      if (isOwnerRole) {
        navigate("/owner", { replace: true });
        return;
      }

      const { data } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, role, barbershops(id, name, slug)")
        .eq("user_id", user.id);

      if (!active) return;

      const mapped = (data || []).map((d: any) => ({
        barbershop_id: d.barbershop_id,
        role: d.role,
        barbershop: d.barbershops,
      }));

      if (mapped.length === 1) {
        openLinkedBarbershop(mapped[0]);
        return;
      }

      if (mapped.length === 0) {
        const handled = await provisionPendingBarbershop();
        if (handled) return;
      }

      if (!active) return;

      setLinks(mapped);
      setStatusMessage("Carregando...");
      setLoading(false);
    };

    void fetch();

    return () => {
      active = false;
    };
  }, [authLoading, navigate, setTenant, user]);

  const handleSelect = (link: BarbershopLink) => {
    setTenant(link.barbershop.id, link.barbershop.slug, link.barbershop.name);
    if (link.role === "admin" || link.role === "staff") {
      navigate("/admin", { replace: true });
    } else {
      navigate(`/${link.barbershop.slug}`, { replace: true });
    }
  };

  const getRoleBadge = (role: string) => {
    if (role === "admin") return <Badge className="text-xs">Admin</Badge>;
    if (role === "staff") return <Badge variant="secondary" className="text-xs">Staff</Badge>;
    return <Badge variant="outline" className="text-xs">Cliente</Badge>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">{statusMessage}</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <h1 className="text-2xl font-bold text-center mb-2">Suas Barbearias</h1>
        <p className="text-sm text-muted-foreground text-center mb-8">
          Selecione a barbearia que deseja acessar
        </p>

        {links.length > 0 && (
          <div className="space-y-3 mb-6">
            {links.map((link, i) => (
              <motion.button
                key={link.barbershop_id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => handleSelect(link)}
                className="w-full flex items-center gap-4 p-5 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all text-left group"
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Store size={22} className="text-primary" />
                </div>
                <div className="flex-1">
                  <p className="font-semibold text-foreground">{link.barbershop.name}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    {getRoleBadge(link.role)}
                    <span className="text-xs text-muted-foreground">/{link.barbershop.slug}</span>
                  </div>
                </div>
                <ArrowRight size={18} className="text-muted-foreground group-hover:text-primary transition-colors" />
              </motion.button>
            ))}
          </div>
        )}

        {links.length === 0 && (
          <div className="text-center py-8 mb-6">
            <Store size={48} className="mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">
              Você ainda não está vinculado a nenhuma barbearia.
            </p>
          </div>
        )}

        <div className="space-y-3">
          <Link to="/criar-barbearia" className="block">
            <Button variant="default" className="w-full gap-2">
              <Plus className="h-4 w-4" />
              Criar nova barbearia
            </Button>
          </Link>
          <Link to="/entrar-barbearia" className="block">
            <Button variant="outline" className="w-full gap-2">
              <Search className="h-4 w-4" />
              Entrar em barbearia existente
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
};

export default SelectBarbershopPage;
