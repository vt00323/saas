import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { ChevronLeft, LogOut, User, Save, Loader2 } from "lucide-react";
import { motion } from "framer-motion";
import TwoFactorSetup from "@/components/security/TwoFactorSetup";
import LgpdSection from "@/components/security/LgpdSection";
import ActiveSessionsSection from "@/components/security/ActiveSessionsSection";

const MyProfilePage = () => {
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [birthDate, setBirthDate] = useState("");

  useEffect(() => {
    if (!authLoading && !user) navigate("/login");
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!user) return;
    setEmail(user.email || "");
    const fetchProfile = async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name, phone, birth_date")
        .eq("user_id", user.id)
        .single();
      if (data) {
        setFullName(data.full_name || "");
        setPhone(data.phone || "");
        setBirthDate(data.birth_date || "");
      }
      setLoading(false);
    };
    fetchProfile();
  }, [user]);

  const handleSave = async () => {
    if (!user) return;
    setSaving(true);

    // Update email if changed
    if (email.trim() && email.trim() !== user.email) {
      const { error: emailError } = await supabase.auth.updateUser({ email: email.trim() });
      if (emailError) {
        toast({ title: "Erro ao atualizar e-mail", description: emailError.message, variant: "destructive" });
        setSaving(false);
        return;
      }
      toast({ title: "📧 Confirmação enviada!", description: "Verifique seu novo e-mail para confirmar a alteração." });
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName.trim(),
        phone: phone.trim(),
        birth_date: birthDate || null,
      })
      .eq("user_id", user.id);

    if (error) {
      toast({ title: "Erro ao salvar", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Perfil atualizado! ✅" });
    }
    setSaving(false);
  };

  if (authLoading || loading) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-foreground">Carregando...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border px-6 py-4 flex items-center justify-between">
        <button onClick={() => {
          const s = localStorage.getItem("tenant_slug");
          navigate(s ? `/${s}` : "/selecionar-barbearia");
        }} className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
          <ChevronLeft size={20} />
          <span className="text-xl font-extrabold text-gradient-gold">OppsEvo SaaS</span>
        </button>
        <button onClick={async () => { await signOut(); const s = localStorage.getItem("tenant_slug"); window.location.href = s ? `/${s}` : "/"; }} className="text-muted-foreground hover:text-foreground">
          <LogOut size={18} />
        </button>
      </header>

      <div className="max-w-md mx-auto px-6 py-10">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex flex-col items-center mb-8">
            <div className="w-20 h-20 rounded-full bg-primary/20 flex items-center justify-center mb-3">
              <User size={36} className="text-primary" />
            </div>
            <h1 className="text-2xl font-extrabold">Meu Perfil</h1>
            <p className="text-sm text-muted-foreground">{user?.email}</p>
          </div>

          <div className="space-y-5 bg-card border border-border rounded-xl p-6">
            <div className="space-y-2">
              <Label htmlFor="name">Nome completo</Label>
              <Input id="name" value={fullName} onChange={e => setFullName(e.target.value)} placeholder="Seu nome" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="phone">Telefone / WhatsApp</Label>
              <Input id="phone" value={phone} onChange={e => setPhone(e.target.value)} placeholder="(00) 00000-0000" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="email">E-mail</Label>
              <Input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="seu@email.com" />
            </div>

            <div className="space-y-2">
              <Label htmlFor="birthdate">Data de nascimento</Label>
              <Input id="birthdate" type="date" className="h-10 min-h-[40px] max-h-[40px] py-0 appearance-none" value={birthDate} onChange={e => setBirthDate(e.target.value)} />
            </div>

            <Button onClick={handleSave} disabled={saving} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90">
              {saving ? <Loader2 size={16} className="mr-2 animate-spin" /> : <Save size={16} className="mr-2" />}
              Salvar alterações
            </Button>
          </div>

          <div className="flex gap-3 mt-6">
            <Button variant="outline" className="flex-1" onClick={() => navigate("/meus-agendamentos")}>
              Meus agendamentos
            </Button>
            <Button variant="outline" className="flex-1" onClick={() => {
              const s = localStorage.getItem("tenant_slug");
              navigate(s ? `/${s}/agendar` : "/selecionar-barbearia");
            }}>
              Novo agendamento
            </Button>
          </div>

          {/* 2FA Section */}
          <div className="mt-6">
            <TwoFactorSetup isRequired={false} />
          </div>

          {/* Active Sessions Section */}
          <div className="mt-6">
            <ActiveSessionsSection />
          </div>

          {/* LGPD Section */}
          <div className="mt-6">
            <LgpdSection />
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default MyProfilePage;
