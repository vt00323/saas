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
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;

    // Verify caller is owner
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const callerClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: authHeader } } });
    const { data: { user }, error: authErr } = await callerClient.auth.getUser();
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const admin = createClient(supabaseUrl, serviceRoleKey);
    const { data: ownerCheck } = await admin.from("user_roles").select("id").eq("user_id", user.id).eq("role", "owner").maybeSingle();
    if (!ownerCheck) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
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
    const settings = shops.map(s => ({
      barbershop_id: s.id,
      name: s.name,
      phone: "(11) 99999-0001",
      whatsapp: "(11) 99999-0001",
      address: "Rua Principal, 123 - Centro",
      description: `${s.name} - A melhor experiência em barbearia.`,
      about: `Bem-vindo à ${s.name}! Oferecemos os melhores cortes e serviços para você.`,
      instagram: `@${s.slug.replace(/-/g, "")}`,
      payment_methods: ["Dinheiro", "Pix", "Cartão"],
    }));
    const { error: setErr } = await admin.from("barbershop_settings").insert(settings);
    if (setErr) results.push(`Settings error: ${setErr.message}`);
    else results.push(`Settings created: ${settings.length}`);

    // ===== 4. BARBERS =====
    const barberNames = [
      ["Carlos Silva", "Especialista em degradê e cortes modernos", "(11) 99999-1001"],
      ["Rafael Santos", "Barbeiro clássico, navalha e tesoura", "(11) 99999-1002"],
      ["Diego Oliveira", "Cortes infantis e adultos", "(11) 99999-1003"],
      ["Lucas Ferreira", "Expert em barba e bigode", "(11) 99999-1004"],
      ["André Costa", "Design de sobrancelha e cortes especiais", "(11) 99999-1005"],
      ["Bruno Martins", "Coloração e cortes criativos", "(11) 99999-1006"],
      ["Felipe Souza", "Cortes afro e tranças", "(11) 99999-1007"],
      ["Thiago Lima", "Penteados e cortes sociais", "(11) 99999-1008"],
    ];
    const allBarbers: any[] = [];
    shops.forEach((shop, i) => {
      const count = i === 2 ? 4 : 2; // premium gets 4 barbers
      for (let j = 0; j < count; j++) {
        const idx = (i * 2 + j) % barberNames.length;
        allBarbers.push({
          barbershop_id: shop.id,
          name: barberNames[idx][0],
          bio: barberNames[idx][1],
          phone: barberNames[idx][2],
          is_active: true,
          is_available: true,
        });
      }
    });
    const { data: barbers, error: barberErr } = await admin.from("barbers").insert(allBarbers).select();
    if (barberErr) results.push(`Barbers error: ${barberErr.message}`);
    else results.push(`Barbers created: ${barbers?.length}`);

    // ===== 5. SERVICES =====
    const serviceTemplates = [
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
        const tmpl = serviceTemplates[j % serviceTemplates.length];
        allServices.push({
          barbershop_id: shop.id,
          name: tmpl.name,
          price: tmpl.price + (i * 5),
          duration_minutes: tmpl.duration_minutes,
          is_active: true,
        });
      }
    });
    const { data: services, error: svcErr } = await admin.from("services").insert(allServices).select();
    if (svcErr) results.push(`Services error: ${svcErr.message}`);
    else results.push(`Services created: ${services?.length}`);

    // ===== 6. PRODUCTS =====
    const productTemplates = [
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
        const tmpl = productTemplates[j % productTemplates.length];
        allProducts.push({
          barbershop_id: shop.id,
          name: tmpl.name,
          price: tmpl.price,
          stock: tmpl.stock,
          description: tmpl.description,
          is_active: true,
        });
      }
    });
    const { data: products, error: prodErr } = await admin.from("products").insert(allProducts).select();
    if (prodErr) results.push(`Products error: ${prodErr.message}`);
    else results.push(`Products created: ${products?.length}`);

    // ===== 7. CATEGORIES =====
    const categories = [
      { nome: "Cortes", descricao: "Cortes de cabelo masculino" },
      { nome: "Barba", descricao: "Serviços de barba" },
      { nome: "Tratamentos", descricao: "Tratamentos capilares" },
      { nome: "Coloração", descricao: "Coloração e luzes" },
      { nome: "Produtos", descricao: "Produtos para cabelo e barba" },
    ];
    const { data: cats, error: catErr } = await admin.from("categories").insert(categories).select();
    if (catErr) results.push(`Categories error: ${catErr.message}`);
    else results.push(`Categories created: ${cats?.length}`);

    // ===== 8. LINK OWNER TO ALL BARBERSHOPS =====
    const userBarbershops = shops.map(s => ({
      user_id: user.id,
      barbershop_id: s.id,
      role: "owner",
    }));
    const { error: ubErr } = await admin.from("user_barbershops").insert(userBarbershops);
    if (ubErr) results.push(`User-barbershop links error: ${ubErr.message}`);
    else results.push(`Owner linked to ${shops.length} barbershops`);

    // ===== 9. NOTIFICATION SETTINGS =====
    const notifTypes = ["booking_confirmation", "reminder_24h", "reminder_2h", "cancellation"];
    const allNotifs: any[] = [];
    shops.forEach(shop => {
      notifTypes.forEach(type => {
        allNotifs.push({
          barbershop_id: shop.id,
          notification_type: type,
          enabled: true,
          hours_before: type.includes("24h") ? 24 : type.includes("2h") ? 2 : null,
        });
      });
    });
    const { error: notifErr } = await admin.from("notification_settings").insert(allNotifs);
    if (notifErr) results.push(`Notifications error: ${notifErr.message}`);
    else results.push(`Notification settings created: ${allNotifs.length}`);

    // ===== 10. SAMPLE APPOINTMENTS (for shops with barbers and services) =====
    if (barbers && barbers.length > 0 && services && services.length > 0) {
      const today = new Date();
      const appointments: any[] = [];
      shops.forEach(shop => {
        const shopBarbers = barbers.filter(b => b.barbershop_id === shop.id);
        const shopServices = services.filter(s => s.barbershop_id === shop.id);
        if (shopBarbers.length === 0 || shopServices.length === 0) return;

        for (let d = 0; d < 5; d++) {
          const date = new Date(today);
          date.setDate(date.getDate() + d);
          const dateStr = date.toISOString().split("T")[0];
          const times = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00"];
          
          for (let t = 0; t < Math.min(3, times.length); t++) {
            appointments.push({
              barbershop_id: shop.id,
              barber_id: shopBarbers[t % shopBarbers.length].id,
              service_id: shopServices[t % shopServices.length].id,
              appointment_date: dateStr,
              appointment_time: times[t],
              status: d === 0 ? "confirmed" : "pending",
              payment_status: "pending",
              guest_name: `Cliente ${d * 3 + t + 1}`,
              guest_phone: `(11) 9${Math.floor(1000 + Math.random() * 9000)}-${Math.floor(1000 + Math.random() * 9000)}`,
            });
          }
        }
      });
      const { error: apptErr } = await admin.from("appointments").insert(appointments);
      if (apptErr) results.push(`Appointments error: ${apptErr.message}`);
      else results.push(`Appointments created: ${appointments.length}`);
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
