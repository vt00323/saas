import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const headers = { ...corsHeaders, "Content-Type": "application/json" };

// Simple rate limiter using in-memory map (per isolate)
const rateLimits = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_WINDOW = 60_000; // 1 minute
const RATE_LIMIT_MAX = 10; // 10 requests per minute per IP/barbershop

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = rateLimits.get(key);
  if (!entry || now > entry.resetAt) {
    rateLimits.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count++;
  return true;
}

// Validation helpers
function isValidUUID(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}

function sanitizeString(s: unknown, maxLen: number): string | null {
  if (typeof s !== "string") return null;
  const trimmed = s.trim().slice(0, maxLen);
  return trimmed.length > 0 ? trimmed : null;
}

function sanitizePhone(s: unknown): string | null {
  if (typeof s !== "string") return null;
  const digits = s.replace(/\D/g, "").slice(0, 15);
  return digits.length >= 10 ? digits : null;
}

function sanitizeEmail(s: unknown): string | null {
  if (typeof s !== "string" || !s.trim()) return null;
  const email = s.trim().toLowerCase().slice(0, 255);
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

  try {
    const body = await req.json();

    // --- Validate required fields ---
    const clientName = sanitizeString(body.client_name, 200);
    const clientPhone = sanitizePhone(body.client_phone);
    const productDescription = sanitizeString(body.product_description, 500);
    const paymentMethod = sanitizeString(body.payment_method, 20);
    const barbershopId = typeof body.barbershop_id === "string" && isValidUUID(body.barbershop_id) ? body.barbershop_id : null;

    if (!clientName) {
      return new Response(JSON.stringify({ error: "client_name é obrigatório (máx 200 caracteres)" }), { status: 400, headers });
    }
    if (!clientPhone) {
      return new Response(JSON.stringify({ error: "client_phone inválido (mínimo 10 dígitos)" }), { status: 400, headers });
    }
    if (!productDescription) {
      return new Response(JSON.stringify({ error: "product_description é obrigatório" }), { status: 400, headers });
    }
    if (!paymentMethod || !["pix", "cartao", "debito", "dinheiro"].includes(paymentMethod)) {
      return new Response(JSON.stringify({ error: "payment_method inválido" }), { status: 400, headers });
    }
    if (!barbershopId) {
      return new Response(JSON.stringify({ error: "barbershop_id inválido" }), { status: 400, headers });
    }

    const amount = typeof body.amount === "number" ? body.amount : parseFloat(body.amount);
    if (isNaN(amount) || amount <= 0 || amount > 999999) {
      return new Response(JSON.stringify({ error: "amount inválido (deve ser > 0 e < 999999)" }), { status: 400, headers });
    }

    // Optional fields
    const clientEmail = sanitizeEmail(body.client_email);
    const appointmentId = typeof body.appointment_id === "string" && isValidUUID(body.appointment_id) ? body.appointment_id : null;

    // --- Rate limit check ---
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const rateLimitKey = `${clientIp}:${barbershopId}`;
    if (!checkRateLimit(rateLimitKey)) {
      return new Response(JSON.stringify({ error: "Muitas requisições. Tente novamente em 1 minuto." }), { status: 429, headers });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // --- Verify barbershop is active ---
    const { data: shop, error: shopErr } = await supabase
      .from("barbershops")
      .select("id, is_active, status, deleted_at")
      .eq("id", barbershopId)
      .single();

    if (shopErr || !shop || !shop.is_active || shop.deleted_at) {
      return new Response(JSON.stringify({ error: "Barbearia não encontrada ou inativa" }), { status: 404, headers });
    }

    // --- Create pedido ---
    const { data: pedido, error: insertErr } = await supabase
      .from("pedidos")
      .insert({
        barbershop_id: barbershopId,
        client_name: clientName,
        client_phone: clientPhone,
        client_email: clientEmail,
        product_description: productDescription,
        payment_method: paymentMethod,
        amount: Math.round(amount * 100) / 100,
        appointment_id: appointmentId,
        status: "pendente",
      })
      .select("id")
      .single();

    if (insertErr) {
      console.error("Insert error:", insertErr.message);
      return new Response(JSON.stringify({ error: "Erro ao criar pedido" }), { status: 500, headers });
    }

    return new Response(JSON.stringify({
      success: true,
      pedido_id: pedido.id,
    }), { status: 201, headers });

  } catch (err) {
    console.error("create-pedido error:", String(err));
    return new Response(JSON.stringify({ error: "Requisição inválida" }), { status: 400, headers });
  }
});
