
-- ============================================================
-- PART 1: Fix pedidos RLS — add tenant isolation
-- ============================================================

-- Drop weak policies
DROP POLICY IF EXISTS "Admins can update pedidos" ON public.pedidos;
DROP POLICY IF EXISTS "Admins can delete pedidos" ON public.pedidos;

-- Tenant-isolated update
CREATE POLICY "Tenant admins can update pedidos" ON public.pedidos
FOR UPDATE TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);

-- Tenant-isolated delete
CREATE POLICY "Tenant admins can delete pedidos" ON public.pedidos
FOR DELETE TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);

-- ============================================================
-- PART 2: Fix admin_plans RLS — add tenant isolation
-- ============================================================

DROP POLICY IF EXISTS "Admins can manage plans" ON public.admin_plans;

CREATE POLICY "Tenant admins can manage admin_plans" ON public.admin_plans
FOR ALL TO authenticated
USING (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
)
WITH CHECK (
  barbershop_id IN (SELECT get_user_barbershop_ids(auth.uid()))
  OR has_role(auth.uid(), 'owner'::app_role)
);

-- ============================================================
-- PART 3: Fix log_table_activity trigger to capture barbershop_id
-- ============================================================

CREATE OR REPLACE FUNCTION public.log_table_activity()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _action TEXT;
  _entity_id TEXT;
  _description TEXT;
  _entity_type TEXT;
  _barbershop_id UUID;
BEGIN
  _entity_type := TG_TABLE_NAME;
  
  -- Extract barbershop_id from the record
  IF TG_OP = 'DELETE' THEN
    BEGIN
      EXECUTE format('SELECT ($1).%I', 'barbershop_id') INTO _barbershop_id USING OLD;
    EXCEPTION WHEN undefined_column THEN
      _barbershop_id := NULL;
    END;
  ELSE
    BEGIN
      EXECUTE format('SELECT ($1).%I', 'barbershop_id') INTO _barbershop_id USING NEW;
    EXCEPTION WHEN undefined_column THEN
      _barbershop_id := NULL;
    END;
  END IF;

  -- Skip logging if no barbershop_id (cannot isolate)
  IF _barbershop_id IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
  END IF;
  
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

  INSERT INTO public.activity_logs (action, entity_type, entity_id, description, barbershop_id)
  VALUES (_action, _entity_type, _entity_id, _description, _barbershop_id);

  IF TG_OP = 'DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
END;
$function$;
