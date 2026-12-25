import { Link } from "react-router-dom";
import { CalendarDays, Users, Scissors, UserCheck, ChevronRight, Zap } from "lucide-react";

const actions = [
  { icon: CalendarDays, label: "Ver minha agenda", desc: "Gerencie seus agendamentos", path: "/admin/agendamentos" },
  { icon: Users, label: "Profissionais", desc: "Gerencie sua equipe", path: "/admin/barbeiros" },
  { icon: Scissors, label: "Serviços", desc: "Gerencie seus serviços", path: "/admin/servicos" },
  { icon: UserCheck, label: "Clientes", desc: "Gerencie seus clientes", path: "/admin/clientes" },
];

const QuickActions = () => {
  return (
    <div className="bg-card rounded-xl border border-border p-5">
      <div className="flex items-center gap-2 mb-4">
        <Zap size={20} className="text-primary" />
        <h2 className="text-lg font-bold">Ações Rápidas</h2>
      </div>
      <div className="flex flex-wrap gap-2">
        {actions.map((a) => (
          <Link
            key={a.path}
            to={a.path}
            title={a.desc}
            className="flex items-center gap-2 px-3 py-2.5 rounded-lg bg-secondary/40 border border-border hover:border-primary/30 hover:bg-primary/5 transition-colors group"
          >
            <a.icon size={16} className="text-primary shrink-0" />
            <span className="font-medium text-xs">{a.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
};

export default QuickActions;
