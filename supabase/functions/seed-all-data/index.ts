import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const admin = createClient(supabaseUrl, serviceRoleKey);

    const results: string[] = [];

    // Get existing barbershops, barbers, services, products
    const { data: shops } = await admin.from("barbershops").select("id, name, slug").eq("is_active", true);
    if (!shops?.length) {
      return new Response(JSON.stringify({ error: "No barbershops found" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const { data: barbers } = await admin.from("barbers").select("id, barbershop_id, name");
    const { data: services } = await admin.from("services").select("id, barbershop_id, name, price, duration_minutes");
    const { data: products } = await admin.from("products").select("id, barbershop_id, name, price");

    // ===== 1. APPOINTMENTS =====
    const { count: apptCount } = await admin.from("appointments").select("id", { count: "exact", head: true });
    if (!apptCount || apptCount === 0) {
      const today = new Date();
      const appointments: any[] = [];
      const guestNames = ["João Pedro", "Maria Clara", "Lucas Gabriel", "Ana Beatriz", "Pedro Henrique",
        "Juliana Costa", "Marcos Vinícius", "Fernanda Lima", "Ricardo Alves", "Camila Rocha",
        "Bruno Oliveira", "Isabela Santos", "Felipe Souza", "Larissa Ferreira", "Thiago Lima"];

      for (const shop of shops) {
        const sb = barbers?.filter(b => b.barbershop_id === shop.id) || [];
        const ss = services?.filter(s => s.barbershop_id === shop.id) || [];
        if (!sb.length || !ss.length) continue;

        // Past appointments (last 14 days)
        for (let d = -14; d < 0; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() + d);
          const dateStr = date.toISOString().split("T")[0];
          const times = ["09:00", "09:30", "10:00", "11:00", "14:00", "15:00", "16:00"];
          for (let t = 0; t < 3; t++) {
            const idx = Math.abs(d * 3 + t) % guestNames.length;
            appointments.push({
              barbershop_id: shop.id,
              barber_id: sb[t % sb.length].id,
              service_id: ss[t % ss.length].id,
              appointment_date: dateStr,
              appointment_time: times[t],
              status: "completed",
              payment_status: "paid",
              guest_name: guestNames[idx],
              guest_phone: `(11) 9${String(8000 + idx)}-${String(1000 + idx)}`,
            });
          }
        }

        // Future appointments (next 7 days)
        for (let d = 0; d < 7; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() + d);
          const dateStr = date.toISOString().split("T")[0];
          const times = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"];
          for (let t = 0; t < 4; t++) {
            const idx = (d * 4 + t) % guestNames.length;
            appointments.push({
              barbershop_id: shop.id,
              barber_id: sb[t % sb.length].id,
              service_id: ss[t % ss.length].id,
              appointment_date: dateStr,
              appointment_time: times[t],
              status: d === 0 ? "confirmed" : "pending",
              payment_status: d === 0 && t < 2 ? "paid" : "pending",
              guest_name: guestNames[idx],
              guest_phone: `(11) 9${String(8000 + idx)}-${String(1000 + idx)}`,
            });
          }
        }
      }

      const { error: apptErr } = await admin.from("appointments").insert(appointments);
      results.push(apptErr ? `Appointments error: ${apptErr.message}` : `Appointments created: ${appointments.length}`);
    } else {
      results.push(`Appointments already exist: ${apptCount}`);
    }

    // ===== 2. COMANDAS =====
    const { count: cmdCount } = await admin.from("comandas").select("id", { count: "exact", head: true });
    if (!cmdCount || cmdCount === 0) {
      const clientNames = ["João Pedro", "Maria Clara", "Lucas Gabriel", "Ana Beatriz", "Pedro Henrique",
        "Bruno Oliveira", "Isabela Santos", "Felipe Souza"];

      for (const shop of shops) {
        const sb = barbers?.filter(b => b.barbershop_id === shop.id) || [];
        const ss = services?.filter(s => s.barbershop_id === shop.id) || [];
        const sp = products?.filter(p => p.barbershop_id === shop.id) || [];
        if (!sb.length || !ss.length) continue;

        // Closed comandas (past)
        for (let i = 0; i < 5; i++) {
          const closedAt = new Date();
          closedAt.setDate(closedAt.getDate() - (i + 1));
          const svc = ss[i % ss.length];
          const prod = sp.length > 0 ? sp[i % sp.length] : null;
          const total = (svc?.price || 45) + (prod ? prod.price : 0);

          const { data: comanda, error: cmdErr } = await admin.from("comandas").insert({
            barbershop_id: shop.id,
            barber_id: sb[i % sb.length].id,
            client_name: clientNames[i % clientNames.length],
            client_phone: `(11) 9${8100 + i}-${2000 + i}`,
            status: "fechada",
            payment_method: ["Pix", "Dinheiro", "Cartão"][i % 3],
            total,
            discount: i === 2 ? 10 : 0,
            opened_at: new Date(closedAt.getTime() - 3600000).toISOString(),
            closed_at: closedAt.toISOString(),
          }).select().single();

          if (cmdErr) { results.push(`Comanda error: ${cmdErr.message}`); continue; }

          // Items
          const items: any[] = [
            { comanda_id: comanda.id, item_type: "service", item_id: svc.id, item_name: svc.name, unit_price: svc.price, quantity: 1, subtotal: svc.price },
          ];
          if (prod) {
            items.push({ comanda_id: comanda.id, item_type: "product", item_id: prod.id, item_name: prod.name, unit_price: prod.price, quantity: 1, subtotal: prod.price });
          }
          await admin.from("comanda_items").insert(items);
        }

        // Open comandas (today)
        for (let i = 0; i < 2; i++) {
          const svc = ss[(i + 5) % ss.length];
          const { data: comanda } = await admin.from("comandas").insert({
            barbershop_id: shop.id,
            barber_id: sb[i % sb.length].id,
            client_name: clientNames[(i + 5) % clientNames.length],
            client_phone: `(11) 9${8200 + i}-${3000 + i}`,
            status: "aberta",
            total: svc?.price || 45,
          }).select().single();

          if (comanda) {
            await admin.from("comanda_items").insert({
              comanda_id: comanda.id, item_type: "service", item_id: svc.id,
              item_name: svc.name, unit_price: svc.price, quantity: 1, subtotal: svc.price,
            });
          }
        }
      }
      results.push("Comandas created for all barbershops");
    } else {
      results.push(`Comandas already exist: ${cmdCount}`);
    }

    // ===== 3. FINANCIAL ACCOUNTS =====
    const { count: finCount } = await admin.from("financial_accounts").select("id", { count: "exact", head: true });
    if (!finCount || finCount === 0) {
      const today = new Date();
      const payables = [
        { title: "Aluguel", amount: 3500, category: "Aluguel", recurrence: "monthly" },
        { title: "Energia Elétrica", amount: 450, category: "Utilidades", recurrence: "monthly" },
        { title: "Água", amount: 180, category: "Utilidades", recurrence: "monthly" },
        { title: "Internet", amount: 150, category: "Utilidades", recurrence: "monthly" },
        { title: "Fornecedor Produtos", amount: 2000, category: "Fornecedores", recurrence: "monthly" },
        { title: "Manutenção Equipamentos", amount: 350, category: "Manutenção", recurrence: "none" },
      ];
      const receivables = [
        { title: "Receita Cortes - Semana", amount: 2800, category: "Serviços" },
        { title: "Venda de Produtos", amount: 650, category: "Produtos" },
        { title: "Pacote Mensal Cliente VIP", amount: 500, category: "Pacotes" },
      ];

      const allFin: any[] = [];
      for (const shop of shops) {
        payables.forEach((p, i) => {
          const due = new Date(today);
          due.setDate(due.getDate() + (i * 5) + 3);
          allFin.push({
            barbershop_id: shop.id, type: "payable", ...p,
            due_date: due.toISOString().split("T")[0],
            status: i < 2 ? "pago" : "pendente",
            paid_date: i < 2 ? new Date(today.getTime() - 86400000 * (i + 1)).toISOString().split("T")[0] : null,
          });
        });
        receivables.forEach((r, i) => {
          const due = new Date(today);
          due.setDate(due.getDate() - (i * 3));
          allFin.push({
            barbershop_id: shop.id, type: "receivable", ...r, recurrence: "none",
            due_date: due.toISOString().split("T")[0],
            status: i === 0 ? "pago" : "pendente",
            paid_date: i === 0 ? due.toISOString().split("T")[0] : null,
          });
        });
      }

      const { error: finErr } = await admin.from("financial_accounts").insert(allFin);
      results.push(finErr ? `Financial error: ${finErr.message}` : `Financial accounts created: ${allFin.length}`);
    } else {
      results.push(`Financial accounts already exist: ${finCount}`);
    }

    // ===== 4. NOTIFICATION SETTINGS =====
    const { count: notifCount } = await admin.from("notification_settings").select("id", { count: "exact", head: true });
    if (!notifCount || notifCount === 0) {
      const notifTypes = ["booking_confirmation", "reminder_24h", "reminder_2h", "cancellation"];
      const allNotifs: any[] = [];
      for (const shop of shops) {
        notifTypes.forEach(type => {
          allNotifs.push({
            barbershop_id: shop.id, notification_type: type, enabled: true,
            hours_before: type.includes("24h") ? 24 : type.includes("2h") ? 2 : null,
          });
        });
      }
      const { error: notifErr } = await admin.from("notification_settings").insert(allNotifs);
      results.push(notifErr ? `Notifications error: ${notifErr.message}` : `Notification settings: ${allNotifs.length}`);
    }

    return new Response(JSON.stringify({ success: true, results }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
