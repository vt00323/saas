import { Link } from "react-router-dom";
import { CalendarDays, Users, Scissors, UserCheck, ChevronRight, Zap, Settings } from "lucide-react";

const actions = [
  { icon: CalendarDays, label: "Ver minha agenda", desc: "Gerencie seus agendamentos", path: "/admin/agendamentos", iconBg: "bg-blue-500" },
  { icon: Users, label: "Profissionais", desc: "Gerencie sua equipe", path: "/admin/barbeiros", iconBg: "bg-purple-500" },
  { icon: Scissors, label: "Serviços", desc: "Gerencie seus serviços", path: "/admin/servicos", iconBg: "bg-blue-600" },
  { icon: UserCheck, label: "Clientes", desc: "Gerencie seus clientes", path: "/admin/clientes", iconBg: "bg-green-500" },
  { icon: Settings, label: "Configurar Conta", desc: "Dados da sua conta e acesso", path: "/admin/configuracao-conta", iconBg: "bg-amber-500" },
];

const QuickActions = () => {
  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-2 mb-4">
        <Zap size={20} className="text-primary" />
        <h2 className="text-lg font-bold">Ações Rápidas</h2>
      </div>
      <div className="space-y-1">
        {actions.map((a) => (
          <Link
            key={a.path}
            to={a.path}
            className="flex items-center gap-3 p-3 rounded-lg hover:bg-secondary/50 transition-colors group"
          >
            <div className={`p-2.5 rounded-full ${a.iconBg} text-white`}>
              <a.icon size={18} />
            </div>
            <div className="flex-1">
              <p className="font-semibold text-sm">{a.label}</p>
              <p className="text-xs text-muted-foreground">{a.desc}</p>
            </div>
            <ChevronRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" />
          </Link>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
