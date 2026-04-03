import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useTenant } from "@/contexts/TenantContext";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  Search, History, Plus, Edit2, Trash2, LogIn, LogOut,
  CalendarDays, User, Scissors, Package, CreditCard, Settings, RefreshCw
} from "lucide-react";

type ActivityLog = {
  id: string;
  user_name: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  description: string;
  created_at: string;
};

const ACTION_ICONS: Record<string, React.ElementType> = {
  create: Plus,
  update: Edit2,
  delete: Trash2,
  login: LogIn,
  logout: LogOut,
};

const ACTION_COLORS: Record<string, string> = {
  create: "bg-green-600/20 text-green-700 dark:text-green-400 border-green-600/30",
  update: "bg-blue-600/20 text-blue-700 dark:text-blue-400 border-blue-600/30",
  delete: "bg-red-600/20 text-red-700 dark:text-red-400 border-red-600/30",
  login: "bg-purple-600/20 text-purple-700 dark:text-purple-400 border-purple-600/30",
  logout: "bg-gray-600/20 text-gray-700 dark:text-gray-400 border-gray-600/30",
};

const ACTION_LABELS: Record<string, string> = {
  create: "Criação",
  update: "Edição",
  delete: "Exclusão",
  login: "Login",
  logout: "Logout",
};

const ENTITY_ICONS: Record<string, React.ElementType> = {
  appointment: CalendarDays,
  barber: User,
  service: Scissors,
  product: Package,
  comanda: CreditCard,
  settings: Settings,
  recurring: RefreshCw,
  financial: CreditCard,
};

const ENTITY_LABELS: Record<string, string> = {
  appointment: "Agendamento",
  barber: "Profissional",
  service: "Serviço",
  product: "Produto",
  comanda: "Comanda",
  settings: "Configurações",
  recurring: "Agend. Recorrente",
  financial: "Conta Financeira",
  blocked_time: "Bloqueio",
  work_schedule: "Expediente",
  client: "Cliente",
};

const AdminLogsPage = () => {
  const { barbershopId } = useTenant();
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filterAction, setFilterAction] = useState("all");
  const [filterEntity, setFilterEntity] = useState("all");

  useEffect(() => {
    const fetchLogs = async () => {
      if (!barbershopId) { setLoading(false); return; }
      const { data } = await supabase
        .from("activity_logs")
        .select("*")
        .eq("barbershop_id", barbershopId)
        .order("created_at", { ascending: false })
        .limit(200);
      if (data) setLogs(data as ActivityLog[]);
      setLoading(false);
    };
    fetchLogs();
  }, [barbershopId]);

  const filtered = logs.filter(log => {
    const matchSearch = log.description.toLowerCase().includes(search.toLowerCase()) ||
      (log.user_name || "").toLowerCase().includes(search.toLowerCase());
    const matchAction = filterAction === "all" || log.action === filterAction;
    const matchEntity = filterEntity === "all" || log.entity_type === filterEntity;
    return matchSearch && matchAction && matchEntity;
  });

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMin < 1) return "Agora mesmo";
    if (diffMin < 60) return `${diffMin}min atrás`;
    if (diffHours < 24) return `${diffHours}h atrás`;
    return date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "2-digit", hour: "2-digit", minute: "2-digit" });
  };

  if (loading) return <div className="flex items-center justify-center h-64 text-muted-foreground">Carregando...</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Logs de Atividades</h1>
        <p className="text-muted-foreground text-sm">Registro de todas as ações realizadas no sistema.</p>
      </div>

      {/* Filters */}
      <div className="flex gap-3 flex-wrap">
        <div className="relative flex-1 max-w-sm">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar..." className="pl-9" />
        </div>
        <Select value={filterAction} onValueChange={setFilterAction}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Ação" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas Ações</SelectItem>
            <SelectItem value="create">Criação</SelectItem>
            <SelectItem value="update">Edição</SelectItem>
            <SelectItem value="delete">Exclusão</SelectItem>
            <SelectItem value="login">Login</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filterEntity} onValueChange={setFilterEntity}>
          <SelectTrigger className="w-44"><SelectValue placeholder="Entidade" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas Entidades</SelectItem>
            <SelectItem value="appointment">Agendamentos</SelectItem>
            <SelectItem value="barber">Profissionais</SelectItem>
            <SelectItem value="service">Serviços</SelectItem>
            <SelectItem value="product">Produtos</SelectItem>
            <SelectItem value="comanda">Comandas</SelectItem>
            <SelectItem value="financial">Financeiro</SelectItem>
            <SelectItem value="settings">Configurações</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Logs Timeline */}
      <div className="space-y-2">
        {filtered.length === 0 && (
          <div className="bg-card border border-border rounded-xl p-8 text-center text-muted-foreground">
            <History size={32} className="mx-auto mb-2 opacity-50" />
            <p>Nenhum log encontrado</p>
            <p className="text-xs mt-1">As atividades serão registradas conforme o uso do sistema.</p>
          </div>
        )}
        {filtered.map(log => {
          const ActionIcon = ACTION_ICONS[log.action] || Edit2;
          const EntityIcon = ENTITY_ICONS[log.entity_type] || Settings;
          const actionColor = ACTION_COLORS[log.action] || ACTION_COLORS.update;

          return (
            <div key={log.id} className="bg-card border border-border rounded-xl p-4 flex items-start gap-3">
              <div className={`p-2 rounded-lg ${actionColor} shrink-0`}>
                <ActionIcon size={16} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm">{log.description}</p>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <span className="text-xs text-muted-foreground">{log.user_name || "Sistema"}</span>
                  <span className="text-xs text-muted-foreground">·</span>
                  <Badge variant="outline" className="text-xs gap-1">
                    <EntityIcon size={10} />
                    {ENTITY_LABELS[log.entity_type] || log.entity_type}
                  </Badge>
                  <span className="text-xs text-muted-foreground">·</span>
                  <span className="text-xs text-muted-foreground">{formatDate(log.created_at)}</span>
                </div>
              </div>
              <Badge className={`text-xs shrink-0 ${actionColor}`}>
                {ACTION_LABELS[log.action] || log.action}
              </Badge>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default AdminLogsPage;
