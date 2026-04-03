import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Store, ArrowRight, Plus, Search } from "lucide-react";
import { motion } from "framer-motion";
import { Badge } from "@/components/ui/badge";

type BarbershopLink = {
  barbershop_id: string;
  role: string;
  barbershop: { id: string; name: string; slug: string };
};

const SelectBarbershopPage = () => {
  const { user } = useAuth();
  const { setTenant } = useTenant();
  const navigate = useNavigate();
  const [links, setLinks] = useState<BarbershopLink[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      // If user is owner, redirect to owner panel — they don't need barbershop selection
      const { data: isOwnerRole } = await supabase.rpc("has_role", {
        _user_id: user.id,
        _role: "owner" as const,
      });
      if (isOwnerRole) {
        navigate("/owner", { replace: true });
        return;
      }

      const { data } = await supabase
        .from("user_barbershops")
        .select("barbershop_id, role, barbershops(id, name, slug)")
        .eq("user_id", user.id);

      const mapped = (data || []).map((d: any) => ({
        barbershop_id: d.barbershop_id,
        role: d.role,
        barbershop: d.barbershops,
      }));
      setLinks(mapped);
      setLoading(false);
    };
    fetch();
  }, [user, navigate]);

  const handleSelect = (link: BarbershopLink) => {
    setTenant(link.barbershop.id, link.barbershop.slug, link.barbershop.name);
    if (link.role === "admin" || link.role === "staff") {
      navigate("/admin");
    } else {
      navigate(`/${link.barbershop.slug}`);
    }
  };

  const getRoleBadge = (role: string) => {
    if (role === "admin") return <Badge className="bg-primary/20 text-primary border-primary/30 text-xs">Admin</Badge>;
    if (role === "staff") return <Badge className="bg-amber-500/20 text-amber-500 border-amber-500/30 text-xs">Staff</Badge>;
    return <Badge variant="outline" className="text-xs">Cliente</Badge>;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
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
