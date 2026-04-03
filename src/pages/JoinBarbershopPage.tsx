import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useTenant } from "@/contexts/TenantContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { ArrowLeft, Search, Store, ArrowRight } from "lucide-react";
import { toast } from "sonner";
import { motion } from "framer-motion";

type BarbershopResult = {
  id: string;
  name: string;
  slug: string;
};

const JoinBarbershopPage = () => {
  const { user } = useAuth();
  const { setTenant } = useTenant();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [allBarbershops, setAllBarbershops] = useState<BarbershopResult[]>([]);
  const [filtered, setFiltered] = useState<BarbershopResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState<string | null>(null);

  // Load all active barbershops on mount
  useEffect(() => {
    const fetchAll = async () => {
      const { data } = await supabase
        .from("barbershops")
        .select("id, name, slug")
        .eq("is_active", true)
        .is("deleted_at", null)
        .order("name")
        .limit(50);
      const list = (data || []) as BarbershopResult[];
      setAllBarbershops(list);
      setFiltered(list);
      setLoading(false);
    };
    fetchAll();
  }, []);

  // Filter locally as user types
  useEffect(() => {
    if (!search.trim()) {
      setFiltered(allBarbershops);
    } else {
      const q = search.trim().toLowerCase();
      setFiltered(allBarbershops.filter(b => b.name.toLowerCase().includes(q) || b.slug.toLowerCase().includes(q)));
    }
  }, [search, allBarbershops]);

  const handleJoin = async (barbershop: BarbershopResult) => {
    if (!user) return;
    setJoining(barbershop.id);
    try {
      const { data: existing } = await supabase
        .from("user_barbershops")
        .select("id")
        .eq("user_id", user.id)
        .eq("barbershop_id", barbershop.id)
        .maybeSingle();

      if (existing) {
        setTenant(barbershop.id, barbershop.slug, barbershop.name);
        toast.info("Você já está vinculado a esta barbearia");
        navigate(`/${barbershop.slug}`);
        return;
      }

      const { error } = await supabase
        .from("user_barbershops")
        .insert({ user_id: user.id, barbershop_id: barbershop.id, role: "client" });

      if (error) throw error;

      setTenant(barbershop.id, barbershop.slug, barbershop.name);
      toast.success(`Vinculado à ${barbershop.name}!`);
      navigate(`/${barbershop.slug}`);
    } catch (err: any) {
      toast.error(err.message || "Erro ao vincular");
    } finally {
      setJoining(null);
    }
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-6">
      <div className="w-full max-w-md">
        <Link to="/selecionar-barbearia" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground mb-6">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>

        <Card className="p-8">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Search className="h-6 w-6 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Entrar em uma Barbearia</h1>
              <p className="text-xs text-muted-foreground">
                Escolha uma barbearia para se vincular
              </p>
            </div>
          </div>

          {/* Search/filter input */}
          <div className="mb-4">
            <Label htmlFor="search">Filtrar por nome</Label>
            <div className="flex gap-2 mt-1">
              <Input
                id="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Buscar barbearia..."
              />
              <Button type="button" size="sm" variant="outline" className="shrink-0 px-3" disabled>
                <Search className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {/* Barbershop list */}
          <div className="space-y-3 max-h-[400px] overflow-y-auto">
            {loading ? (
              <p className="text-sm text-muted-foreground text-center py-4">Carregando barbearias...</p>
            ) : filtered.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Nenhuma barbearia encontrada.
              </p>
            ) : (
              filtered.map((b, i) => (
                <motion.button
                  key={b.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => handleJoin(b)}
                  disabled={joining !== null}
                  className="w-full flex items-center gap-3 p-4 rounded-xl border border-border bg-card hover:border-primary/50 hover:bg-primary/5 transition-all text-left group disabled:opacity-50"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Store className="h-5 w-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-foreground truncate">{b.name}</p>
                    <p className="text-xs text-muted-foreground">/{b.slug}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-primary transition-colors shrink-0" />
                </motion.button>
              ))
            )}
          </div>
        </Card>
      </div>
    </div>
  );
};

export default JoinBarbershopPage;
