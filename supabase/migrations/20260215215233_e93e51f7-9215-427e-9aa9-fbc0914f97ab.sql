
-- Função de log automático via trigger
CREATE OR REPLACE FUNCTION public.log_table_activity()
RETURNS TRIGGER AS $$
DECLARE
  _action TEXT;
  _entity_id TEXT;
  _description TEXT;
  _entity_type TEXT;
BEGIN
  _entity_type := TG_TABLE_NAME;
  
  IF TG_OP = 'INSERT' THEN
    _action := 'create';
    _entity_id := NEW.id::TEXT;
    _description := 'Novo registro criado em ' || TG_TABLE_NAME;
    
    IF TG_TABLE_NAME = 'products' THEN _description := 'Produto criado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'services' THEN _description := 'Serviço criado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'barbers' THEN _description := 'Profissional criado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'appointments' THEN _description := 'Agendamento criado para ' || NEW.appointment_date || ' às ' || NEW.appointment_time;
    ELSIF TG_TABLE_NAME = 'comandas' THEN _description := 'Comanda aberta para: ' || NEW.client_name;
    ELSIF TG_TABLE_NAME = 'blocked_times' THEN _description := 'Bloqueio criado: ' || COALESCE(NEW.name, NEW.blocked_date::TEXT);
    ELSIF TG_TABLE_NAME = 'work_schedules' THEN _description := 'Expediente criado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'financial_accounts' THEN _description := 'Conta criada: ' || NEW.title;
    ELSIF TG_TABLE_NAME = 'recurring_appointments' THEN _description := 'Agendamento recorrente criado para: ' || NEW.client_name;
    END IF;
    
  ELSIF TG_OP = 'UPDATE' THEN
    _action := 'update';
    _entity_id := NEW.id::TEXT;
    _description := 'Registro atualizado em ' || TG_TABLE_NAME;
    
    IF TG_TABLE_NAME = 'products' THEN _description := 'Produto atualizado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'services' THEN _description := 'Serviço atualizado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'barbers' THEN _description := 'Profissional atualizado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'appointments' THEN 
      IF OLD.status IS DISTINCT FROM NEW.status THEN
        _description := 'Agendamento ' || NEW.status || ': ' || NEW.appointment_date;
      ELSE
        _description := 'Agendamento atualizado: ' || NEW.appointment_date;
      END IF;
    ELSIF TG_TABLE_NAME = 'comandas' THEN
      IF OLD.status = 'aberta' AND NEW.status = 'fechada' THEN
        _description := 'Comanda fechada: ' || NEW.client_name || ' - R$ ' || NEW.total;
      ELSE
        _description := 'Comanda atualizada: ' || NEW.client_name;
      END IF;
    ELSIF TG_TABLE_NAME = 'barbershop_settings' THEN _description := 'Configurações da barbearia atualizadas'; _entity_type := 'settings';
    ELSIF TG_TABLE_NAME = 'financial_accounts' THEN
      IF OLD.status = 'pendente' AND NEW.status = 'pago' THEN
        _description := 'Conta paga: ' || NEW.title || ' - R$ ' || NEW.amount;
      ELSE
        _description := 'Conta atualizada: ' || NEW.title;
      END IF;
    ELSIF TG_TABLE_NAME = 'work_schedules' THEN _description := 'Expediente atualizado: ' || NEW.name;
    ELSIF TG_TABLE_NAME = 'recurring_appointments' THEN
      IF OLD.is_active IS DISTINCT FROM NEW.is_active THEN
        _description := 'Agendamento recorrente ' || CASE WHEN NEW.is_active THEN 'ativado' ELSE 'pausado' END || ': ' || NEW.client_name;
      ELSE
        _description := 'Agendamento recorrente atualizado: ' || NEW.client_name;
      END IF;
    END IF;
    
  ELSIF TG_OP = 'DELETE' THEN
    _action := 'delete';
    _entity_id := OLD.id::TEXT;
    _description := 'Registro excluído de ' || TG_TABLE_NAME;
    
    IF TG_TABLE_NAME = 'products' THEN _description := 'Produto excluído: ' || OLD.name;
    ELSIF TG_TABLE_NAME = 'services' THEN _description := 'Serviço excluído: ' || OLD.name;
    ELSIF TG_TABLE_NAME = 'barbers' THEN _description := 'Profissional excluído: ' || OLD.name;
    ELSIF TG_TABLE_NAME = 'appointments' THEN _description := 'Agendamento excluído: ' || OLD.appointment_date;
    ELSIF TG_TABLE_NAME = 'comandas' THEN _description := 'Comanda excluída: ' || OLD.client_name;
    ELSIF TG_TABLE_NAME = 'blocked_times' THEN _description := 'Bloqueio excluído: ' || COALESCE(OLD.name, OLD.blocked_date::TEXT);
    ELSIF TG_TABLE_NAME = 'work_schedules' THEN _description := 'Expediente excluído: ' || OLD.name;
    ELSIF TG_TABLE_NAME = 'financial_accounts' THEN _description := 'Conta excluída: ' || OLD.title;
    ELSIF TG_TABLE_NAME = 'recurring_appointments' THEN _description := 'Agendamento recorrente excluído: ' || OLD.client_name;
    END IF;
  END IF;

  INSERT INTO public.activity_logs (action, entity_type, entity_id, description)
  VALUES (_action, _entity_type, _entity_id, _description);

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Permitir que qualquer autenticado insira logs (o trigger roda como SECURITY DEFINER)
CREATE POLICY "Authenticated can insert activity logs via trigger" ON public.activity_logs FOR INSERT WITH CHECK (true);

-- Triggers para todas as tabelas relevantes
CREATE TRIGGER log_products_activity AFTER INSERT OR UPDATE OR DELETE ON public.products FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_services_activity AFTER INSERT OR UPDATE OR DELETE ON public.services FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_barbers_activity AFTER INSERT OR UPDATE OR DELETE ON public.barbers FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_appointments_activity AFTER INSERT OR UPDATE OR DELETE ON public.appointments FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_comandas_activity AFTER INSERT OR UPDATE OR DELETE ON public.comandas FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_blocked_times_activity AFTER INSERT OR UPDATE OR DELETE ON public.blocked_times FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_work_schedules_activity AFTER INSERT OR UPDATE OR DELETE ON public.work_schedules FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_settings_activity AFTER UPDATE ON public.barbershop_settings FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_financial_activity AFTER INSERT OR UPDATE OR DELETE ON public.financial_accounts FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
CREATE TRIGGER log_recurring_activity AFTER INSERT OR UPDATE OR DELETE ON public.recurring_appointments FOR EACH ROW EXECUTE FUNCTION public.log_table_activity();
