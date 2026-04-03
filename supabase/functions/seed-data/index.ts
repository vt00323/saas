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

    // Auth: accept either owner JWT or service role key in body
    const body = await req.json().catch(() => ({}));
    const admin = createClient(supabaseUrl, serviceRoleKey);

    // Verify via service role key in header or owner JWT
    const authHeader = req.headers.get("Authorization");
    if (authHeader?.startsWith("Bearer ")) {
      const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
      const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
      const { data: { user }, error: authErr } = await callerClient.auth.getUser();
      if (authErr || !user) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      const { data: ownerCheck } = await admin.from("user_roles").select("id").eq("user_id", user.id).eq("role", "owner").maybeSingle();
      if (!ownerCheck) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    } else {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const results: string[] = [];

    // ===== 1. PLANS =====
    const plans = [
      { name: "Básico", price: 49.90, is_active: true, recommended: false, has_trial: true, limits: { max_barbers: 2, max_services: 10, max_products: 20, whatsapp: false, gallery: false } },
      { name: "Profissional", price: 99.90, is_active: true, recommended: true, has_trial: true, limits: { max_barbers: 5, max_services: 30, max_products: 50, whatsapp: true, gallery: true } },
      { name: "Premium", price: 179.90, is_active: true, recommended: false, has_trial: false, limits: { max_barbers: 15, max_services: 100, max_products: 200, whatsapp: true, gallery: true } },
    ];
    const { data: insertedPlans, error: planErr } = await admin.from("plans").insert(plans).select();
    if (planErr) results.push(`Plans error: ${planErr.message}`);
    else results.push(`Plans created: ${insertedPlans.length}`);

    const profPlan = insertedPlans?.find(p => p.name === "Profissional");
    const basicPlan = insertedPlans?.find(p => p.name === "Básico");
    const premiumPlan = insertedPlans?.find(p => p.name === "Premium");

    // ===== 2. BARBERSHOPS =====
    const barbershops = [
      { name: "Barbearia Central", slug: "barbearia-central", status: "active", plan: "professional", plan_id: profPlan?.id, is_active: true },
      { name: "Corte & Estilo", slug: "corte-estilo", status: "active", plan: "basic", plan_id: basicPlan?.id, is_active: true },
      { name: "BarberKing Premium", slug: "barberking-premium", status: "active", plan: "premium", plan_id: premiumPlan?.id, is_active: true },
      { name: "Studio Barber", slug: "studio-barber", status: "trial", plan: "basic", plan_id: basicPlan?.id, is_active: true },
    ];
    const { data: shops, error: shopErr } = await admin.from("barbershops").insert(barbershops).select();
    if (shopErr) results.push(`Barbershops error: ${shopErr.message}`);
    else results.push(`Barbershops created: ${shops.length}`);

    if (!shops || shops.length === 0) {
      return new Response(JSON.stringify({ results, error: "Failed to create barbershops" }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // ===== 3. BARBERSHOP SETTINGS =====
    const addresses = [
      "Rua Augusta, 1500 - Consolação, São Paulo - SP",
      "Av. Paulista, 900 - Bela Vista, São Paulo - SP",
      "Rua Oscar Freire, 300 - Jardins, São Paulo - SP",
      "Rua Haddock Lobo, 200 - Cerqueira César, São Paulo - SP",
    ];
    const settings = shops.map((s, i) => ({
      barbershop_id: s.id,
      name: s.name,
      phone: `(11) 9${8000 + i}-${1000 + i}`,
      whatsapp: `(11) 9${8000 + i}-${1000 + i}`,
      address: addresses[i],
      description: `${s.name} - A melhor experiência em barbearia da região.`,
      about: `Bem-vindo à ${s.name}! Oferecemos os melhores cortes, barbas e tratamentos capilares com profissionais qualificados.`,
      instagram: `@${s.slug.replace(/-/g, "")}`,
      payment_methods: ["Dinheiro", "Pix", "Cartão"],
    }));
    const { error: setErr } = await admin.from("barbershop_settings").insert(settings);
    if (setErr) results.push(`Settings error: ${setErr.message}`);
    else results.push(`Settings created: ${settings.length}`);

    // ===== 4. BARBERS =====
    const barberData = [
      { name: "Carlos Silva", bio: "Especialista em degradê e cortes modernos. 8 anos de experiência.", phone: "(11) 99999-1001" },
      { name: "Rafael Santos", bio: "Barbeiro clássico, navalha e tesoura. Mestre em barbas.", phone: "(11) 99999-1002" },
      { name: "Diego Oliveira", bio: "Cortes infantis e adultos. Atendimento especial para crianças.", phone: "(11) 99999-1003" },
      { name: "Lucas Ferreira", bio: "Expert em barba, bigode e design de sobrancelha.", phone: "(11) 99999-1004" },
      { name: "André Costa", bio: "Design de sobrancelha e cortes especiais. Referência em estilo.", phone: "(11) 99999-1005" },
      { name: "Bruno Martins", bio: "Coloração, luzes e cortes criativos. Artista capilar.", phone: "(11) 99999-1006" },
      { name: "Felipe Souza", bio: "Cortes afro, tranças e dreads. Especialista em texturas.", phone: "(11) 99999-1007" },
      { name: "Thiago Lima", bio: "Penteados, cortes sociais e executivos.", phone: "(11) 99999-1008" },
    ];
    const allBarbers: any[] = [];
    shops.forEach((shop, i) => {
      const count = i === 2 ? 4 : 2;
      for (let j = 0; j < count; j++) {
        const idx = (i * 2 + j) % barberData.length;
        allBarbers.push({ barbershop_id: shop.id, ...barberData[idx], is_active: true, is_available: true });
      }
    });
    const { data: barbers, error: barberErr } = await admin.from("barbers").insert(allBarbers).select();
    if (barberErr) results.push(`Barbers error: ${barberErr.message}`);
    else results.push(`Barbers created: ${barbers?.length}`);

    // ===== 5. SERVICES =====
    const svcTemplates = [
      { name: "Corte Masculino", price: 45, duration_minutes: 30 },
      { name: "Corte + Barba", price: 65, duration_minutes: 45 },
      { name: "Barba Completa", price: 35, duration_minutes: 30 },
      { name: "Degradê", price: 50, duration_minutes: 35 },
      { name: "Corte Infantil", price: 35, duration_minutes: 25 },
      { name: "Sobrancelha", price: 20, duration_minutes: 15 },
      { name: "Hidratação Capilar", price: 40, duration_minutes: 30 },
      { name: "Coloração", price: 80, duration_minutes: 60 },
      { name: "Platinado", price: 120, duration_minutes: 90 },
      { name: "Corte Social", price: 40, duration_minutes: 25 },
      { name: "Relaxamento", price: 60, duration_minutes: 45 },
      { name: "Luzes", price: 100, duration_minutes: 75 },
    ];
    const allServices: any[] = [];
    shops.forEach((shop, i) => {
      const count = i === 2 ? 12 : (i === 0 ? 8 : 5);
      for (let j = 0; j < count; j++) {
        const t = svcTemplates[j % svcTemplates.length];
        allServices.push({ barbershop_id: shop.id, name: t.name, price: t.price + (i * 5), duration_minutes: t.duration_minutes, is_active: true });
      }
    });
    const { data: services, error: svcErr } = await admin.from("services").insert(allServices).select();
    if (svcErr) results.push(`Services error: ${svcErr.message}`);
    else results.push(`Services created: ${services?.length}`);

    // ===== 6. PRODUCTS =====
    const prodTemplates = [
      { name: "Pomada Modeladora", price: 45, stock: 20, description: "Pomada para cabelo com fixação forte" },
      { name: "Óleo para Barba", price: 35, stock: 15, description: "Óleo hidratante para barba" },
      { name: "Shampoo Anticaspa", price: 30, stock: 25, description: "Shampoo profissional anticaspa" },
      { name: "Cera Capilar", price: 40, stock: 18, description: "Cera modeladora com brilho" },
      { name: "Balm para Barba", price: 38, stock: 12, description: "Bálsamo hidratante para barba" },
      { name: "Gel de Barbear", price: 25, stock: 30, description: "Gel transparente para barbear" },
      { name: "Loção Pós-Barba", price: 32, stock: 22, description: "Loção refrescante pós-barba" },
      { name: "Pente de Madeira", price: 20, stock: 40, description: "Pente artesanal de madeira" },
    ];
    const allProducts: any[] = [];
    shops.forEach((shop, i) => {
      const count = i === 2 ? 8 : 4;
      for (let j = 0; j < count; j++) {
        const t = prodTemplates[j % prodTemplates.length];
        allProducts.push({ barbershop_id: shop.id, name: t.name, price: t.price, stock: t.stock, description: t.description, is_active: true });
      }
    });
    const { data: products, error: prodErr } = await admin.from("products").insert(allProducts).select();
    if (prodErr) results.push(`Products error: ${prodErr.message}`);
    else results.push(`Products created: ${products?.length}`);

    // ===== 7. CATEGORIES =====
    const categories = [
      { nome: "Cortes", descricao: "Todos os tipos de cortes masculinos" },
      { nome: "Barba", descricao: "Serviços de barba e bigode" },
      { nome: "Tratamentos", descricao: "Tratamentos capilares e hidratação" },
      { nome: "Coloração", descricao: "Coloração, luzes e platinado" },
      { nome: "Infantil", descricao: "Cortes e serviços infantis" },
    ];
    const { data: cats, error: catErr } = await admin.from("categories").insert(categories).select();
    if (catErr) results.push(`Categories error: ${catErr.message}`);
    else results.push(`Categories created: ${cats?.length}`);

    // ===== 8. LINK OWNER TO BARBERSHOPS =====
    // Get owner user_id from JWT
    const anonKey2 = Deno.env.get("SUPABASE_ANON_KEY")!;
    const callerClient2 = createClient(supabaseUrl, anonKey2, { global: { headers: { Authorization: authHeader! } } });
    const { data: { user: ownerUser } } = await callerClient2.auth.getUser();
    
    if (ownerUser) {
      const userBarbershops = shops.map(s => ({ user_id: ownerUser.id, barbershop_id: s.id, role: "owner" }));
      const { error: ubErr } = await admin.from("user_barbershops").insert(userBarbershops);
      if (ubErr) results.push(`User-barbershop links error: ${ubErr.message}`);
      else results.push(`Owner linked to ${shops.length} barbershops`);
    }

    // ===== 9. NOTIFICATION SETTINGS =====
    const notifTypes = ["booking_confirmation", "reminder_24h", "reminder_2h", "cancellation"];
    const allNotifs: any[] = [];
    shops.forEach(shop => {
      notifTypes.forEach(type => {
        allNotifs.push({ barbershop_id: shop.id, notification_type: type, enabled: true, hours_before: type.includes("24h") ? 24 : type.includes("2h") ? 2 : null });
      });
    });
    const { error: notifErr } = await admin.from("notification_settings").insert(allNotifs);
    if (notifErr) results.push(`Notifications error: ${notifErr.message}`);
    else results.push(`Notification settings: ${allNotifs.length}`);

    // ===== 10. APPOINTMENTS =====
    if (barbers && barbers.length > 0 && services && services.length > 0) {
      const today = new Date();
      const appointments: any[] = [];
      const guestNames = ["João Pedro", "Maria Clara", "Lucas Gabriel", "Ana Beatriz", "Pedro Henrique", "Juliana Costa", "Marcos Vinícius", "Fernanda Lima", "Ricardo Alves", "Camila Rocha"];
      shops.forEach(shop => {
        const sb = barbers.filter(b => b.barbershop_id === shop.id);
        const ss = services.filter(s => s.barbershop_id === shop.id);
        if (!sb.length || !ss.length) return;
        for (let d = 0; d < 7; d++) {
          const date = new Date(today); date.setDate(date.getDate() + d);
          const dateStr = date.toISOString().split("T")[0];
          const times = ["09:00", "09:30", "10:00", "10:30", "11:00", "14:00", "14:30", "15:00", "16:00"];
          for (let t = 0; t < 4; t++) {
            const gn = guestNames[(d * 4 + t) % guestNames.length];
            appointments.push({
              barbershop_id: shop.id,
              barber_id: sb[t % sb.length].id,
              service_id: ss[t % ss.length].id,
              appointment_date: dateStr,
              appointment_time: times[t % times.length],
              status: d < 2 ? "confirmed" : "pending",
              payment_status: d === 0 ? "paid" : "pending",
              guest_name: gn,
              guest_phone: `(11) 9${String(Math.floor(1000 + Math.random() * 9000))}-${String(Math.floor(1000 + Math.random() * 9000))}`,
            });
          }
        }
      });
      const { error: apptErr } = await admin.from("appointments").insert(appointments);
      if (apptErr) results.push(`Appointments error: ${apptErr.message}`);
      else results.push(`Appointments created: ${appointments.length}`);
    }

    // ===== 11. FINANCIAL ACCOUNTS =====
    const finTemplates = [
      { title: "Aluguel", type: "payable", amount: 3500, category: "Aluguel", recurrence: "monthly" },
      { title: "Energia Elétrica", type: "payable", amount: 450, category: "Utilidades", recurrence: "monthly" },
      { title: "Água", type: "payable", amount: 180, category: "Utilidades", recurrence: "monthly" },
      { title: "Internet", type: "payable", amount: 150, category: "Utilidades", recurrence: "monthly" },
      { title: "Fornecedor de Produtos", type: "payable", amount: 2000, category: "Fornecedores", recurrence: "monthly" },
    ];
    const allFin: any[] = [];
    const today2 = new Date();
    shops.slice(0, 2).forEach(shop => {
      finTemplates.forEach((f, i) => {
        const due = new Date(today2); due.setDate(due.getDate() + (i * 5) + 5);
        allFin.push({ barbershop_id: shop.id, ...f, due_date: due.toISOString().split("T")[0], status: i === 0 ? "pago" : "pendente" });
      });
    });
    const { error: finErr } = await admin.from("financial_accounts").insert(allFin);
    if (finErr) results.push(`Financial error: ${finErr.message}`);
    else results.push(`Financial accounts: ${allFin.length}`);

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
