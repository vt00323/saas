import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

// SECURITY LAYER 5: Security headers
const securityHeaders = {
  "X-Content-Type-Options": "nosniff",
  "Strict-Transport-Security": "max-age=31536000; includeSubDomains",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
};

const allHeaders = { ...corsHeaders, ...securityHeaders, "Content-Type": "application/json" };

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Web Push helpers using Web Crypto API
function base64UrlEncode(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlDecode(str: string): Uint8Array {
  str = str.replace(/-/g, '+').replace(/_/g, '/');
  while (str.length % 4) str += '=';
  const binary = atob(str);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

async function sendWebPush(
  subscription: { endpoint: string; p256dh_key: string; auth_key: string },
  payload: string,
  vapidPublicKey: string,
  vapidPrivateKeyJwk: string,
  vapidSubject: string,
) {
  const url = new URL(subscription.endpoint);
  const audience = `${url.protocol}//${url.host}`;

  const privateJwk = JSON.parse(vapidPrivateKeyJwk);
  
  const key = await crypto.subtle.importKey(
    'jwk',
    privateJwk,
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['sign']
  );

  const header = { typ: 'JWT', alg: 'ES256' };
  const now = Math.floor(Date.now() / 1000);
  const jwtPayload = { aud: audience, exp: now + 86400, sub: vapidSubject };

  const enc = new TextEncoder();
  const headerB64 = base64UrlEncode(enc.encode(JSON.stringify(header)).buffer);
  const payloadB64 = base64UrlEncode(enc.encode(JSON.stringify(jwtPayload)).buffer);
  const unsignedToken = `${headerB64}.${payloadB64}`;

  const signatureBuffer = await crypto.subtle.sign(
    { name: 'ECDSA', hash: 'SHA-256' },
    key,
    enc.encode(unsignedToken)
  );

  const sigBytes = new Uint8Array(signatureBuffer);
  let r: Uint8Array, s: Uint8Array;
  
  if (sigBytes.length === 64) {
    r = sigBytes.slice(0, 32);
    s = sigBytes.slice(32);
  } else {
    r = sigBytes.slice(0, 32);
    s = sigBytes.slice(32, 64);
  }

  const rawSig = new Uint8Array(64);
  rawSig.set(r, 0);
  rawSig.set(s, 32);

  const jwt = `${unsignedToken}.${base64UrlEncode(rawSig.buffer)}`;

  const localKeyPair = await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' },
    true,
    ['deriveBits']
  );

  const localPublicKey = await crypto.subtle.exportKey('raw', localKeyPair.publicKey);

  const subscriberPubKey = await crypto.subtle.importKey(
    'raw',
    base64UrlDecode(subscription.p256dh_key),
    { name: 'ECDH', namedCurve: 'P-256' },
    false,
    []
  );

  const sharedSecret = await crypto.subtle.deriveBits(
    { name: 'ECDH', public: subscriberPubKey },
    localKeyPair.privateKey,
    256
  );

  const authSecret = base64UrlDecode(subscription.auth_key);

  const ikm = await hkdf(
    new Uint8Array(sharedSecret),
    authSecret,
    concatBuffers(
      enc.encode('WebPush: info\0'),
      new Uint8Array(base64UrlDecode(subscription.p256dh_key)),
      new Uint8Array(localPublicKey)
    ),
    32
  );

  const salt = crypto.getRandomValues(new Uint8Array(16));

  const prk = await hkdf(ikm, salt, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(ikm, salt, enc.encode('Content-Encoding: nonce\0'), 12);

  const aesKey = await crypto.subtle.importKey('raw', prk, 'AES-GCM', false, ['encrypt']);
  
  const paddedPayload = concatBuffers(enc.encode(payload), new Uint8Array([2]));
  
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: nonce, tagLength: 128 },
    aesKey,
    paddedPayload
  );

  const recordSize = new ArrayBuffer(4);
  new DataView(recordSize).setUint32(0, 4096);

  const body = concatBuffers(
    salt,
    new Uint8Array(recordSize),
    new Uint8Array([65]),
    new Uint8Array(localPublicKey),
    new Uint8Array(encrypted)
  );

  const response = await fetch(subscription.endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `vapid t=${jwt}, k=${vapidPublicKey}`,
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      'TTL': '86400',
      'Urgency': 'high',
    },
    body,
  });

  return response;
}

function concatBuffers(...buffers: Uint8Array[]): Uint8Array {
  const totalLength = buffers.reduce((sum, b) => sum + b.length, 0);
  const result = new Uint8Array(totalLength);
  let offset = 0;
  for (const buffer of buffers) {
    result.set(buffer, offset);
    offset += buffer.length;
  }
  return result;
}

async function hkdf(ikm: Uint8Array, salt: Uint8Array, info: Uint8Array, length: number): Promise<Uint8Array> {
  const extractKey = await crypto.subtle.importKey(
    'raw',
    salt.length > 0 ? salt : new Uint8Array(32),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const prk = new Uint8Array(await crypto.subtle.sign('HMAC', extractKey, ikm));

  const prkKey = await crypto.subtle.importKey('raw', prk, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const infoWithCounter = concatBuffers(info, new Uint8Array([1]));
  const result = new Uint8Array(await crypto.subtle.sign('HMAC', prkKey, infoWithCounter));

  return result.slice(0, length);
}

// --- AUTH HELPER ---
async function authenticateCaller(req: Request): Promise<{ userId: string | null; error?: Response }> {
  const authHeader = req.headers.get("Authorization");
  if (!authHeader?.startsWith("Bearer ")) {
    return {
      userId: null,
      error: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: allHeaders,
      }),
    };
  }

  const supabaseAuth = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_ANON_KEY")!,
    { global: { headers: { Authorization: authHeader } } }
  );

  const { data: { user: authUser }, error: authErr } = await supabaseAuth.auth.getUser();
  if (authErr || !authUser) {
    return {
      userId: null,
      error: new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: allHeaders,
      }),
    };
  }

  return { userId: authUser.id };
}

async function validateTenantAccess(supabase: any, userId: string, barbershopId: string): Promise<boolean> {
  const { data: userShops } = await supabase.rpc("get_user_barbershop_ids", { _user_id: userId });
  const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: userId });
  return isOwner || (Array.isArray(userShops) && userShops.includes(barbershopId));
}

/**
 * Get VAPID keys - prioritize env secret, fallback to database.
 * SECURITY: Private key is read from VAPID_PRIVATE_KEY env var first (preferred).
 */
async function getVapidKeys(supabase: any): Promise<{ public_key: string; private_key: string } | null> {
  const envPrivateKey = Deno.env.get("VAPID_PRIVATE_KEY");
  const envPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");

  if (envPrivateKey && envPublicKey) {
    return { public_key: envPublicKey, private_key: envPrivateKey };
  }

  // Fallback to database RPC (legacy - will be removed after migration)
  const { data: vapidKeys } = await supabase.rpc("get_vapid_keys_for_push");
  return vapidKeys;
}

async function getVapidPublicKey(supabase: any): Promise<string | null> {
  const envPublicKey = Deno.env.get("VAPID_PUBLIC_KEY");
  if (envPublicKey) return envPublicKey;
  
  const { data: pubKey } = await supabase.rpc("get_vapid_public_key");
  return pubKey;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: { ...corsHeaders, ...securityHeaders } });
  }

  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

  try {
    const { action, ...params } = await req.json();

    switch (action) {
      case "get-vapid-key": {
        // Public action — no auth needed (returns only public key)
        let publicKey = await getVapidPublicKey(supabase);

        if (!publicKey) {
          // Auto-generate VAPID keys if none exist
          const keyPair = await crypto.subtle.generateKey(
            { name: 'ECDSA', namedCurve: 'P-256' },
            true,
            ['sign', 'verify']
          );
          const publicRaw = await crypto.subtle.exportKey('raw', keyPair.publicKey);
          const privateJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);

          publicKey = base64UrlEncode(publicRaw);
          const privateKey = JSON.stringify(privateJwk);

          await supabase.from("vapid_keys").insert({
            public_key: publicKey,
            private_key: privateKey,
          });

          return new Response(JSON.stringify({ publicKey }), { headers: allHeaders });
        }

        return new Response(JSON.stringify({ publicKey }), { headers: allHeaders });
      }

      case "vapid-status": {
        // Owner-only: check if VAPID keys are configured
        const { userId, error: authError } = await authenticateCaller(req);
        if (authError || !userId) return authError!;

        const { data: isOwner } = await supabase.rpc("is_owner", { _user_id: userId });
        if (!isOwner) {
          return new Response(JSON.stringify({ error: "Sem permissão" }), { status: 403, headers: allHeaders });
        }

        const envPub = Deno.env.get("VAPID_PUBLIC_KEY");
        const envPriv = Deno.env.get("VAPID_PRIVATE_KEY");
        const hasEnvKeys = !!(envPub && envPriv);

        const { data: dbKeys } = await supabase.from("vapid_keys").select("id, public_key, created_at").order("created_at", { ascending: false }).limit(1);
        const hasDbKeys = dbKeys && dbKeys.length > 0;

        const { count: subCount } = await supabase.from("push_subscriptions").select("id", { count: "exact", head: true });

        return new Response(JSON.stringify({
          configured: hasEnvKeys || hasDbKeys,
          source: hasEnvKeys ? "env" : hasDbKeys ? "database" : "none",
          public_key_preview: hasEnvKeys ? envPub!.slice(0, 20) + "..." : hasDbKeys ? dbKeys[0].public_key.slice(0, 20) + "..." : null,
          created_at: hasDbKeys ? dbKeys[0].created_at : null,
          total_subscriptions: subCount || 0,
        }), { headers: allHeaders });
      }

      case "vapid-generate": {
        // Owner-only: generate new VAPID keys
        const { userId: ownerId, error: ownerAuthError } = await authenticateCaller(req);
        if (ownerAuthError || !ownerId) return ownerAuthError!;

        const { data: ownerCheck } = await supabase.rpc("is_owner", { _user_id: ownerId });
        if (!ownerCheck) {
          return new Response(JSON.stringify({ error: "Sem permissão" }), { status: 403, headers: allHeaders });
        }

        // Generate new keys
        const newKeyPair = await crypto.subtle.generateKey(
          { name: 'ECDSA', namedCurve: 'P-256' },
          true,
          ['sign', 'verify']
        );
        const newPublicRaw = await crypto.subtle.exportKey('raw', newKeyPair.publicKey);
        const newPrivateJwk = await crypto.subtle.exportKey('jwk', newKeyPair.privateKey);

        const newPublicKey = base64UrlEncode(newPublicRaw);
        const newPrivateKey = JSON.stringify(newPrivateJwk);

        // Delete old keys and insert new
        await supabase.from("vapid_keys").delete().neq("id", "00000000-0000-0000-0000-000000000000");
        await supabase.from("vapid_keys").insert({ public_key: newPublicKey, private_key: newPrivateKey });

        // Clear old subscriptions (they won't work with new keys)
        await supabase.from("push_subscriptions").delete().neq("id", "00000000-0000-0000-0000-000000000000");

        return new Response(JSON.stringify({
          success: true,
          public_key_preview: newPublicKey.slice(0, 20) + "...",
          message: "Chaves VAPID geradas. Assinaturas push anteriores foram invalidadas.",
        }), { headers: allHeaders });
      }

      case "send-to-user": {
        // Authenticated: send push to a specific barber in a barbershop
        const { userId: senderId, error: senderAuth } = await authenticateCaller(req);
        if (senderAuth || !senderId) return senderAuth!;

        const { barberId: targetBarberId, barbershopId: targetShopId, title: pushTitle, body: pushBody, url: pushUrl } = params;

        if (!targetBarberId || !UUID_REGEX.test(targetBarberId)) {
          return new Response(JSON.stringify({ error: "barberId inválido" }), { status: 400, headers: allHeaders });
        }
        if (!targetShopId || !UUID_REGEX.test(targetShopId)) {
          return new Response(JSON.stringify({ error: "barbershopId inválido" }), { status: 400, headers: allHeaders });
        }

        const hasAccess = await validateTenantAccess(supabase, senderId, targetShopId);
        if (!hasAccess) {
          return new Response(JSON.stringify({ error: "Sem permissão" }), { status: 403, headers: allHeaders });
        }

        // Get VAPID keys
        const keys = await getVapidKeys(supabase);
        if (!keys) {
          return new Response(JSON.stringify({ skipped: true, reason: "VAPID keys not configured" }), { headers: allHeaders });
        }

        const { data: subs } = await supabase.from("push_subscriptions").select("*")
          .eq("barber_id", targetBarberId).eq("barbershop_id", targetShopId);

        if (!subs || subs.length === 0) {
          return new Response(JSON.stringify({ success: false, reason: "no_subscriptions" }), { headers: allHeaders });
        }

        const payload = JSON.stringify({
          title: String(pushTitle || "BarberBook").slice(0, 200),
          body: String(pushBody || "").slice(0, 500),
          url: pushUrl || "/",
        });

        const results = [];
        for (const sub of subs) {
          try {
            const resp = await sendWebPush(sub, payload, keys.public_key, keys.private_key, 'mailto:admin@barberbook.app');
            if (resp.status === 410 || resp.status === 404) {
              await supabase.from("push_subscriptions").delete().eq("id", sub.id);
              results.push({ status: 'expired_removed' });
            } else if (resp.ok || resp.status === 201) {
              results.push({ status: 'sent' });
            } else {
              results.push({ status: 'failed' });
            }
          } catch {
            results.push({ status: 'error' });
          }
        }

        return new Response(JSON.stringify({ success: true, results }), { headers: allHeaders });
      }

      case "subscribe": {
        const { userId, error: authError } = await authenticateCaller(req);
        if (authError || !userId) return authError!;

        const { barbershopId, barberId, endpoint, p256dhKey, authKey } = params;

        if (!barberId || !UUID_REGEX.test(barberId)) {
          return new Response(JSON.stringify({ error: "barberId inválido" }), {
            status: 400, headers: allHeaders,
          });
        }
        if (!barbershopId || !UUID_REGEX.test(barbershopId)) {
          return new Response(JSON.stringify({ error: "barbershopId inválido" }), {
            status: 400, headers: allHeaders,
          });
        }
        if (!endpoint || typeof endpoint !== "string" || !endpoint.startsWith("https://")) {
          return new Response(JSON.stringify({ error: "endpoint inválido" }), {
            status: 400, headers: allHeaders,
          });
        }

        const hasTenantAccess = await validateTenantAccess(supabase, userId, barbershopId);
        if (!hasTenantAccess) {
          return new Response(JSON.stringify({ error: "Sem permissão" }), {
            status: 403, headers: allHeaders,
          });
        }

        const { error } = await supabase.from("push_subscriptions").upsert({
          barber_id: barberId,
          barbershop_id: barbershopId,
          endpoint,
          p256dh_key: p256dhKey,
          auth_key: authKey,
        }, { onConflict: 'endpoint' });

        if (error) throw error;

        return new Response(JSON.stringify({ success: true }), { headers: allHeaders });
      }

      case "send": {
        const { userId, error: authError } = await authenticateCaller(req);
        if (authError || !userId) return authError!;

        const { barberId, barbershopId, title, body: msgBody } = params;

        if (!barberId || !UUID_REGEX.test(barberId)) {
          return new Response(JSON.stringify({ error: "barberId inválido" }), {
            status: 400, headers: allHeaders,
          });
        }
        if (!barbershopId || !UUID_REGEX.test(barbershopId)) {
          return new Response(JSON.stringify({ error: "barbershopId inválido" }), {
            status: 400, headers: allHeaders,
          });
        }

        const hasSendAccess = await validateTenantAccess(supabase, userId, barbershopId);
        if (!hasSendAccess) {
          return new Response(JSON.stringify({ error: "Sem permissão" }), {
            status: 403, headers: allHeaders,
          });
        }

        // Get VAPID keys - env vars first, then database fallback
        const vapidKeys = await getVapidKeys(supabase);
        if (!vapidKeys) {
          return new Response(JSON.stringify({ skipped: true, reason: "VAPID keys not configured" }), {
            headers: allHeaders,
          });
        }

        const { data: subscriptions } = await supabase
          .from("push_subscriptions")
          .select("*")
          .eq("barber_id", barberId)
          .eq("barbershop_id", barbershopId);

        if (!subscriptions || subscriptions.length === 0) {
          return new Response(JSON.stringify({ success: false, reason: "no_subscriptions" }), {
            headers: allHeaders,
          });
        }

        const pushPayload = JSON.stringify({
          title: String(title || "").slice(0, 200),
          body: String(msgBody || "").slice(0, 500),
        });
        const results = [];

        for (const sub of subscriptions) {
          try {
            const response = await sendWebPush(
              sub,
              pushPayload,
              vapidKeys.public_key,
              vapidKeys.private_key,
              'mailto:admin@barberbook.app'
            );

            if (response.status === 410 || response.status === 404) {
              await supabase.from("push_subscriptions").delete().eq("id", sub.id);
              results.push({ endpoint: sub.endpoint, status: 'expired_removed' });
            } else if (response.ok || response.status === 201) {
              results.push({ endpoint: sub.endpoint, status: 'sent' });
            } else {
              results.push({ endpoint: sub.endpoint, status: 'failed' });
            }
          } catch {
            results.push({ endpoint: sub.endpoint, status: 'error' });
          }
        }

        return new Response(JSON.stringify({ success: true, results }), { headers: allHeaders });
      }

      default:
        return new Response(JSON.stringify({ error: "Invalid action" }), {
          status: 400, headers: allHeaders,
        });
    }
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    return new Response(JSON.stringify({ error: errorMessage }), {
      status: 500, headers: allHeaders,
    });
  }
});
