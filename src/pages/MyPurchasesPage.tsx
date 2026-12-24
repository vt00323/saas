import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import {
  ChevronLeft, LogOut, ShoppingBag, CheckCircle, Clock,
  XCircle, AlertCircle, Eye, CreditCard
} from "lucide-react";
import { motion } from "framer-motion";

const statusConfig = {
  pendente: { icon: Clock, color: "bg-amber-500/10 text-amber-600 dark:text-amber-400", label: "Pendente" },
  pago: { icon: CheckCircle, color: "bg-green-500/10 text-green-600 dark:text-green-400", label: "Pago" },
  recusado: { icon: XCircle, color: "bg-destructive/10 text-destructive", label: "Recusado" },
  expirado: { icon: AlertCircle, color: "bg-muted text-muted-foreground", label: "Expirado" },
};

type Pedido = {
  id: string;
  product_description: string;
  amount: number;
  status: string;
  payment_method: string;
  created_at: string;
  paid_at: string | null;
};

const MyPurchasesPage = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!authLoading && !user) navigate("/login");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;

    const fetchPedidos = async () => {
      // Get user phone from profile
      const { data: profile } = await supabase
        .from("profiles")
        .select("phone")
        .eq("user_id", user.id)
        .single();

      if (!profile?.phone) {
        setLoading(false);
        return;
      }

      // Normalize: keep only digits
      const digits = profile.phone.replace(/\D/g, "");
      // Use last 8 digits to match regardless of country code / formatting
      const suffix = digits.slice(-8);

      const { data } = await supabase
        .from("pedidos")
        .select("id, product_description, amount, status, payment_method, created_at, paid_at")
        .ilike("client_phone", `%${suffix}%`)
        .order("created_at", { ascending: false });

      if (data) setPedidos(data);
      setLoading(false);
    };

    fetchPedidos();
  }, [user]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <button
          onClick={() => {
            const s = localStorage.getItem("tenant_slug");
            navigate(s ? `/${s}` : "/selecionar-barbearia");
          }}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ChevronLeft size={20} />
          <span className="text-xl font-extrabold text-gradient-gold">Barber Foundry</span>
        </button>
        <button
          onClick={async () => { await signOut(); const s = localStorage.getItem("tenant_slug"); window.location.href = s ? `/${s}` : "/"; }}
          className="text-muted-foreground hover:text-foreground"
        >
          <LogOut size={18} />
        </button>
      </header>

      <div className="max-w-2xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <h1 className="text-3xl font-extrabold">
            Minhas <span className="text-gradient-gold">Compras</span>
          </h1>
          <Button
            onClick={() => {
              const s = localStorage.getItem("tenant_slug");
              navigate(s ? `/${s}/produtos` : "/selecionar-barbearia");
            }}
            className="bg-gradient-gold text-primary-foreground hover:opacity-90"
          >
            <ShoppingBag size={16} className="mr-1" /> Loja
          </Button>
        </div>

        {pedidos.length === 0 ? (
          <div className="text-center py-20">
            <ShoppingBag size={48} className="mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground">Nenhuma compra encontrada.</p>
            <p className="text-xs text-muted-foreground mt-1">
              Certifique-se de que seu telefone está cadastrado no perfil.
            </p>
            <Button
              onClick={() => {
                const s = localStorage.getItem("tenant_slug");
                navigate(s ? `/${s}/produtos` : "/selecionar-barbearia");
              }}
              className="mt-4 bg-gradient-gold text-primary-foreground hover:opacity-90"
            >
              Ver produtos
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {pedidos.map((p, i) => {
              const cfg = statusConfig[p.status as keyof typeof statusConfig] || statusConfig.pendente;
              const Icon = cfg.icon;

              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  className="bg-card border border-border rounded-xl p-5"
                >
                  <div className="flex justify-between items-start">
                    <div className="flex-1 min-w-0">
                      <p className="font-bold truncate">{p.product_description}</p>
                      <p className="text-sm font-semibold text-primary mt-1">
                        R$ {Number(p.amount).toFixed(2)}
                      </p>
                      <div className="flex items-center gap-3 mt-2 text-xs text-muted-foreground">
                        <span>{new Date(p.created_at).toLocaleDateString("pt-BR")}</span>
                        <span className="flex items-center gap-1">
                          <CreditCard size={12} />
                          <span className="capitalize">{p.payment_method}</span>
                        </span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2 ml-3">
                      <span className={`text-xs px-2.5 py-1 rounded-full font-medium flex items-center gap-1 ${cfg.color}`}>
                        <Icon size={12} />
                        {cfg.label}
                      </span>
                      <button
                        onClick={() => navigate(`/pedido/${p.id}`)}
                        className="text-xs text-primary hover:underline flex items-center gap-1"
                      >
                        <Eye size={12} /> Ver detalhes
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyPurchasesPage;
