import { useState, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { getBarbershopUrl, getSchedulingUrl, getProductsUrl, isReservedSlug } from "@/lib/barbershopUrls";
import NotFound from "@/pages/NotFound";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { Calendar, Clock, Scissors, User, UserPlus, CreditCard, QrCode, Banknote, ChevronLeft, CalendarDays, Package, PowerOff } from "lucide-react";
import { DayPicker as DayPickerCalendar } from "react-day-picker";
import { ptBR } from "date-fns/locale";
import PublicHeader from "@/components/PublicHeader";
import PublicSideMenu from "@/components/PublicSideMenu";
import type { MenuItem } from "@/components/PublicSideMenu";
import { useTenantBranding } from "@/hooks/useTenantBranding";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { motion } from "framer-motion";
import type { Tables } from "@/integrations/supabase/types";
import PaymentStep from "@/components/payment/PaymentStep";
import BookingBlockedModal from "@/components/schedule/BookingBlockedModal";

type Barber = Tables<"barbers">;
type Service = Tables<"services">;

const formatPhone = (value: string) => {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
};

const fallbackTimeSlots = [
  "08:00", "08:30", "09:00", "09:30", "10:00", "10:30",
  "11:00", "11:30", "13:00", "13:30", "14:00", "14:30",
  "15:00", "15:30", "16:00", "16:30", "17:00", "17:30",
  "18:00", "18:30", "19:00",
];

function generateDynamicSlots(
  schedules: { start_time: string; end_time: string; lunch_start: string | null; lunch_end: string | null }[],
  durationMinutes: number
): string[] {
  if (!schedules.length) return fallbackTimeSlots;
  const slots: string[] = [];
  for (const sched of schedules) {
    const [sh, sm] = sched.start_time.split(":").map(Number);
    const [eh, em] = sched.end_time.split(":").map(Number);
    const startMin = sh * 60 + sm;
    const endMin = eh * 60 + em;
    let lunchStartMin = -1, lunchEndMin = -1;
    if (sched.lunch_start && sched.lunch_end) {
      const [lsh, lsm] = sched.lunch_start.split(":").map(Number);
      const [leh, lem] = sched.lunch_end.split(":").map(Number);
      lunchStartMin = lsh * 60 + lsm;
      lunchEndMin = leh * 60 + lem;
    }
    for (let m = startMin; m + durationMinutes <= endMin; m += 30) {
      if (lunchStartMin >= 0 && m >= lunchStartMin && m < lunchEndMin) continue;
      const hh = String(Math.floor(m / 60)).padStart(2, "0");
      const mm = String(m % 60).padStart(2, "0");
      slots.push(`${hh}:${mm}`);
    }
  }
  return [...new Set(slots)].sort();
}

const SchedulePage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [barbers, setBarbers] = useState<Barber[]>([]);
  const [services, setServices] = useState<Service[]>([]);
  const [selectedBarber, setSelectedBarber] = useState<string | null>(null);
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(1);

  const branding = useTenantBranding(slug);

  // Guest info
  const [guestName, setGuestName] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestBirthDate, setGuestBirthDate] = useState("");
  const [wantCreateAccount, setWantCreateAccount] = useState(false);
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPassword, setGuestPassword] = useState("");
  const [clientFound, setClientFound] = useState(false);
  const [searchingClient, setSearchingClient] = useState(false);
  const [foundClientPhone, setFoundClientPhone] = useState<string | null>(null);
  const [clientConfirmState, setClientConfirmState] = useState<"idle" | "asking" | "verifying" | "confirmed" | "declined">("idle");
  const [verifyDigits, setVerifyDigits] = useState("");
  const [verifyError, setVerifyError] = useState(false);
  const [askBirthDate, setAskBirthDate] = useState(false);
  const [tempDate, setTempDate] = useState<Date | undefined>(new Date());
  const [createdAppointmentId, setCreatedAppointmentId] = useState<string | null>(null);
  const [shopId, setShopId] = useState<string | null>(null);
  const [paymentMethod, setPaymentMethod] = useState<"pix" | "cartao" | "debito" | "dinheiro" | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dynamicTimeSlots, setDynamicTimeSlots] = useState<string[]>(fallbackTimeSlots);
  const [blockedSlots, setBlockedSlots] = useState<string[]>([]);
  const [blockedReasons, setBlockedReasons] = useState<{ time: string; reason: string }[]>([]);
  const [dayBlockNotice, setDayBlockNotice] = useState<string | null>(null);
  const [recentlyFreedSlots, setRecentlyFreedSlots] = useState<string[]>([]);
  const [bookingBlocked, setBookingBlocked] = useState(false);
  const [blockingMessage, setBlockingMessage] = useState<string | null>(null);
  const [showBlockedModal, setShowBlockedModal] = useState(false);
  const [advancePaymentEnabled, setAdvancePaymentEnabled] = useState(false);
  const [advancePaymentType, setAdvancePaymentType] = useState("none");
  const [advancePaymentValue, setAdvancePaymentValue] = useState<number | null>(null);
  const [mpPublicKey, setMpPublicKey] = useState<string | undefined>(undefined);
  const [hasIntegration, setHasIntegration] = useState(false);


  // Pre-fill guest info from user profile if logged in
  useEffect(() => {
    if (user) {
      const meta = user.user_metadata;
      if (meta?.full_name) setGuestName(meta.full_name);
      if (meta?.phone) setGuestPhone(formatPhone(meta.phone));

      // Also fetch phone from profiles table if not in metadata
      const fetchProfile = async () => {
        const { data } = await supabase
          .from("profiles")
          .select("full_name, phone")
          .eq("user_id", user.id)
          .maybeSingle();
        if (data) {
          if (data.full_name && !meta?.full_name) setGuestName(data.full_name);
          if (data.phone && !meta?.phone) setGuestPhone(formatPhone(data.phone));
        }
      };
      fetchProfile();
    }
  }, [user]);

  // Lookup client by name in past appointments
  useEffect(() => {
    if (user || guestName.trim().length < 3) {
      setClientFound(false);
      setFoundClientPhone(null);
      setClientConfirmState("idle");
      return;
    }
    const timeout = setTimeout(async () => {
      if (!shopId) return;
      setSearchingClient(true);
      const { data } = await supabase.rpc("check_returning_guest" as any, {
        _barbershop_id: shopId,
        _guest_name: guestName.trim(),
      });
      const result = data as { found: boolean; masked_phone?: string } | null;
      if (result && result.found && result.masked_phone) {
        setFoundClientPhone(result.masked_phone);
        setClientConfirmState("asking");
      } else {
        setClientFound(false);
        setFoundClientPhone(null);
        setClientConfirmState("idle");
      }
      setSearchingClient(false);
    }, 500);
    return () => clearTimeout(timeout);
  }, [guestName, user]);

  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    if (isReservedSlug(slug)) {
      setNotFound(true);
      return;
    }
    const fetchData = async () => {
      // Find barbershop by slug (uses RPC to hide billing/plan fields)
      const { data: shopRaw } = await supabase.rpc("get_public_barbershop" as any, { _slug: slug });
      const shop = shopRaw as any;

      if (!shop) {
        setNotFound(true);
        return;
      }
      setShopId(shop.id);

      localStorage.setItem("tenant_slug", slug);

      // Check if tenant is blocked
      if (shop.status === "blocked" || shop.status === "canceled") {
        toast({ title: "Agendamentos indisponíveis", description: "Agendamentos temporariamente indisponíveis no momento.", variant: "destructive" });
        navigate(getBarbershopUrl(slug));
        return;
      }

      // Check booking blocked
      if (shop.booking_blocked) {
        setBookingBlocked(true);
        setBlockingMessage(shop.blocking_message || null);
        setShowBlockedModal(true);
      }

      // Advance payment config
      setAdvancePaymentEnabled(shop.advance_payment_enabled ?? false);
      setAdvancePaymentType(shop.advance_payment_type ?? "none");
      setAdvancePaymentValue(shop.advance_payment_value ?? null);

      // Use RPC for barbers (hides phone)
      const [{ data: barbersData }, { data: s }, { data: intResult }] = await Promise.all([
        supabase.rpc("get_public_barbers" as any, { _barbershop_id: shop.id }),
        supabase.from("services").select("*").eq("is_active", true).eq("barbershop_id", shop.id),
        supabase.rpc("get_public_integration_config" as any, { _barbershop_id: shop.id, _type: "mercado_pago" }),
      ]);

      // Set MP integration state from safe RPC (no access_token exposed)
      if (intResult && (intResult as any)?.configured) {
        setHasIntegration(true);
        const pk = (intResult as any)?.public_key;
        if (pk) setMpPublicKey(pk);
      }

      const b = barbersData as any[] || [];
      if (b.length) {
        setBarbers(b);
        setAskBirthDate(b.some((barber: any) => barber.ask_birth_date));
      }
      if (s) setServices(s);
    };
    fetchData();
  }, [slug]);


  // Fetch work schedules and booked slots when barber + date change
  useEffect(() => {
    if (selectedBarber && selectedDate && shopId) {
      const fetchData = async () => {
        const dayOfWeek = new Date(selectedDate + "T12:00:00").getDay();
        const [slotsRes, schedulesRes, blockedRpcRes] = await Promise.all([
          supabase.rpc("get_booked_slots" as any, {
            _barbershop_id: shopId,
            _barber_id: selectedBarber,
            _appointment_date: selectedDate,
            _include_cancelled: true,
          }),
          supabase
            .from("work_schedules")
            .select("start_time, end_time, lunch_start, lunch_end")
            .eq("barbershop_id", shopId)
            .eq("barber_id", selectedBarber)
            .eq("day_of_week", dayOfWeek)
            .eq("is_active", true),
          supabase.rpc("get_public_blocked_times" as any, {
            _barber_id: selectedBarber,
            _barbershop_id: shopId,
          }),
        ]);

        // Parse blocked times from RPC
        const blockedData = (blockedRpcRes.data as any[] || []).filter((bt: any) => {
          const blockStart = bt.blocked_date;
          const blockEnd = bt.end_date || bt.blocked_date;
          return selectedDate >= blockStart && selectedDate <= blockEnd;
        });
        const blockedRes = { data: blockedData };

        if (slotsRes.data) {
          const booked = slotsRes.data
            .filter((s: { appointment_time: string; is_cancelled: boolean }) => !s.is_cancelled)
            .map((s: { appointment_time: string }) => s.appointment_time.slice(0, 5));
          setBookedSlots(booked);
        }

        // Process blocked times
        const blocked: string[] = [];
        const reasons: { time: string; reason: string }[] = [];
        let dayNotice: string | null = null;

        if (blockedRes.data) {
          for (const bt of blockedRes.data as any[]) {
            if (bt.all_day) {
              dayNotice = bt.name || "Horário indisponível neste dia";
              blocked.push("ALL_DAY");
            } else if (bt.start_time && bt.end_time) {
              const [sh, sm] = bt.start_time.split(":").map(Number);
              const [eh, em] = bt.end_time.split(":").map(Number);
              const startMin = sh * 60 + sm;
              const endMin = eh * 60 + em;
              for (let m = startMin; m < endMin; m += 30) {
                const hh = String(Math.floor(m / 60)).padStart(2, "0");
                const mm = String(m % 60).padStart(2, "0");
                const slot = `${hh}:${mm}`;
                blocked.push(slot);
                if (bt.name) {
                  reasons.push({ time: slot, reason: bt.name || "" });
                }
              }
            }
          }
        }

        setBlockedSlots(blocked);
        setBlockedReasons(reasons);
        setDayBlockNotice(dayNotice);

        // Recently freed slots from cancellations (from the same RPC call)
        if (slotsRes.data) {
          const freed = slotsRes.data
            .filter((s: { appointment_time: string; is_cancelled: boolean }) => s.is_cancelled)
            .map((s: { appointment_time: string }) => s.appointment_time.slice(0, 5));
          setRecentlyFreedSlots(freed);
        } else {
          setRecentlyFreedSlots([]);
        }

        const duration = services.find(s => s.id === selectedService)?.duration_minutes || 30;
        let slots: string[] = [];
        
        if (schedulesRes.data && schedulesRes.data.length > 0) {
          slots = generateDynamicSlots(schedulesRes.data, duration);
        } else {
          // Check if barber has ANY schedule. If they do, and none for today, they are closed.
          // Otherwise, if they have no schedules at all, show fallback.
          const { count } = await supabase
            .from("work_schedules")
            .select("*", { count: 'exact', head: true })
            .eq("barber_id", selectedBarber)
            .eq("is_active", true);
            
          if (count === 0) {
            slots = [...fallbackTimeSlots];
          } else {
            slots = [];
          }
        }

        // Filter past times if date is today (with 30min minimum advance)
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        
        if (selectedDate === todayStr) {
          const currentMinutes = now.getHours() * 60 + now.getMinutes() + 30; // +30min buffer
          slots = slots.filter(slot => {
            const [h, m] = slot.split(":").map(Number);
            return h * 60 + m > currentMinutes;
          });
        }

        // Also filter past dates entirely
        if (selectedDate < todayStr) {
          slots = [];
        }

        setDynamicTimeSlots(slots);
      };
      fetchData();
    }
  }, [selectedBarber, selectedDate, selectedService, services, shopId]);

  const createAppointment = async (): Promise<string | null> => {
    if (submitting) return null;
    if (!selectedBarber || !selectedService || !selectedDate || !selectedTime) return null;
    if (!user && (!guestName.trim() || !guestPhone.trim())) return null;
    setSubmitting(true);

    // If user wants to create account, sign up first
    if (!user && wantCreateAccount && guestEmail && guestPassword) {
      const { error: signUpError } = await supabase.auth.signUp({
        email: guestEmail,
        password: guestPassword,
        options: {
          data: { full_name: guestName, phone: guestPhone },
          emailRedirectTo: window.location.origin,
        },
      });
      if (signUpError) {
        toast({ title: "Erro ao criar conta", description: signUpError.message, variant: "destructive" });
      } else {
        toast({ title: "Conta criada!", description: "Verifique seu e-mail para confirmar." });
      }
    }

    // Save birth date to profile if provided and user is logged in
    if (guestBirthDate && user) {
      await supabase.from("profiles").update({ birth_date: guestBirthDate }).eq("user_id", user.id);
    }

    const { data: rpcResult, error } = await supabase.rpc("create_appointment_secure" as any, {
      _barbershop_id: shopId!,
      _barber_id: selectedBarber,
      _service_id: selectedService,
      _appointment_date: selectedDate,
      _appointment_time: selectedTime,
      _user_id: user?.id || null,
      _guest_name: user ? null : guestName.trim(),
      _guest_phone: user ? null : guestPhone.trim(),
    });

    if (error) {
      const msg = error.message?.includes("horário") || error.message?.includes("reservado")
        ? error.message
        : "Erro ao criar agendamento. Tente novamente.";
      toast({ title: "Erro", description: msg, variant: "destructive" });
      setSubmitting(false);
      return null;
    }

    const appointmentId = (rpcResult as any)?.appointment_id || null;

    // Notify barber via WhatsApp (fire and forget)
    const serviceData = services.find(s => s.id === selectedService);
    const clientName = user ? guestName || user.user_metadata?.full_name || "Cliente" : guestName || "Cliente";

    import("@/services/whatsapp").then(({ onBookingCreated }) => {
      onBookingCreated({
        barberId: selectedBarber!,
        clientName,
        serviceName: serviceData?.name || "",
        appointmentDate: selectedDate!,
        appointmentTime: selectedTime!,
        appointmentId: appointmentId || undefined,
      });
    }).catch(() => {});

    // Send Web Push notification
    const formattedDate = new Date(selectedDate + "T12:00:00").toLocaleDateString("pt-BR");
    supabase.functions.invoke("push-notifications", {
      body: {
        action: "send",
        barberId: selectedBarber,
        barbershopId: shopId,
        title: "📅 Novo agendamento!",
        body: `Cliente: ${clientName}\nServiço: ${serviceData?.name || ""}\nData: ${formattedDate} às ${selectedTime}`,
      },
    }).catch(() => {});

    // Notify CLIENT via WhatsApp about booking creation (fire and forget)
    const clientPhone = user ? (await supabase.from("profiles").select("phone").eq("user_id", user.id).single()).data?.phone : guestPhone || null;
    const barberData = barbers.find(b => b.id === selectedBarber);
    if (appointmentId && shopId) {
      import("@/services/whatsapp/clientNotifications").then(({ notifyClientBookingCreated }) => {
        notifyClientBookingCreated({
          appointmentId,
          barbershopId: shopId!,
          clientPhone: clientPhone || null,
          clientName,
          serviceName: serviceData?.name || "",
          barberName: barberData?.name || "",
          appointmentDate: selectedDate!,
          appointmentTime: selectedTime!,
        });
      }).catch(() => {});
    }

    return appointmentId;
  };

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const selectedServiceData = services.find((s) => s.id === selectedService);

  // Calculate advance payment amount
  const calculateAdvanceAmount = (servicePrice: number) => {
    if (!advancePaymentEnabled || advancePaymentType === "none") return { payNow: servicePrice, remaining: 0 };
    if (advancePaymentType === "half") return { payNow: servicePrice / 2, remaining: servicePrice / 2 };
    if (advancePaymentType === "percentage" && advancePaymentValue) {
      const pct = Math.min(100, Math.max(1, advancePaymentValue));
      const payNow = (servicePrice * pct) / 100;
      return { payNow, remaining: servicePrice - payNow };
    }
    if (advancePaymentType === "fixed" && advancePaymentValue) {
      const payNow = Math.min(servicePrice, advancePaymentValue);
      return { payNow, remaining: servicePrice - payNow };
    }
    return { payNow: servicePrice, remaining: 0 };
  };

  const advanceInfo = selectedServiceData ? calculateAdvanceAmount(Number(selectedServiceData.price)) : null;

  if (notFound) {
    return <NotFound />;
  }

  if (authLoading) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-foreground">Carregando...</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <PublicHeader shopName={branding.name} logoUrl={branding.logoUrl} onMenuOpen={() => setMenuOpen(true)} slug={slug} />
      <PublicSideMenu
        open={menuOpen}
        onClose={() => setMenuOpen(false)}
        shopName={branding.name}
        logoUrl={branding.logoUrl}

        menuItems={[
          { label: "Voltar à Barbearia", icon: <ChevronLeft size={18} className="text-muted-foreground" />, onClick: () => navigate(getBarbershopUrl(slug!)) },
          { label: "Agendar", icon: <CalendarDays size={18} className="text-primary" />, onClick: () => {} },
          { label: "Produtos", icon: <Package size={18} className="text-muted-foreground" />, onClick: () => navigate(getProductsUrl(slug!)) },
        ] as MenuItem[]}
        slug={slug}
      />

      <div className="max-w-2xl mx-auto px-6 py-10">
        <h1 className="text-3xl font-extrabold mb-2">
          Agendar <span className="text-gradient-gold">Horário</span>
        </h1>
        {!user && (
          <p className="text-sm text-muted-foreground mb-6">
            Agende sem precisar criar uma conta. Ou{" "}
            <button onClick={() => navigate(`/login?redirect=/${slug}/agendar`)} className="text-primary hover:underline font-semibold">entre</button>{" "}
            para ver seus agendamentos.
          </p>
        )}

        {/* Progress */}
        {(() => {
          const totalSteps = 7;
          return (
            <div className="flex gap-2 mb-8">
              {Array.from({ length: totalSteps }, (_, i) => i + 1).map((s) => (
                <div key={s} className={`h-1.5 flex-1 rounded-full transition-colors ${step >= s ? "bg-gradient-gold" : "bg-muted"}`} />
              ))}
            </div>
          );
        })()}

        {/* Step 1: User Info */}
        {step === 1 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold mb-1 flex items-center gap-2">
                <UserPlus size={20} className="text-primary" /> Seus Dados
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Informe seus dados para o agendamento.{" "}
                {!user && "Se quiser, crie uma conta para acompanhar seus horários."}
              </p>

              <div className="space-y-4">
                <div>
                  <Label htmlFor="guestName">Nome completo *</Label>
                  <Input
                    id="guestName"
                    placeholder="Seu nome"
                    value={guestName}
                    onChange={(e) => { setGuestName(e.target.value.slice(0, 100)); setClientFound(false); setFoundClientPhone(null); setClientConfirmState("idle"); setGuestPhone(""); }}
                    maxLength={100}
                    className="mt-1"
                  />
                  {searchingClient && <p className="text-xs text-muted-foreground mt-1">Buscando cliente...</p>}
                </div>

                {/* Client identification block */}
                {clientConfirmState === "asking" && foundClientPhone && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-lg border bg-card text-card-foreground space-y-4">
                    <p className="text-sm font-medium">Encontramos um cadastro com esse nome. Este é você?</p>
                    <div className="flex flex-col gap-2">
                      <Button
                        onClick={() => {
                          setClientConfirmState("verifying");
                          setVerifyDigits("");
                          setVerifyError(false);
                        }}
                      >
                        Sim, sou eu
                      </Button>
                      <Button
                        variant="outline"
                        onClick={() => {
                          setClientConfirmState("declined");
                          setFoundClientPhone(null);
                          setGuestPhone("");
                        }}
                      >
                        Não, sou outra pessoa
                      </Button>
                    </div>
                  </motion.div>
                )}

                {clientConfirmState === "verifying" && foundClientPhone && (
                  <motion.div initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} className="p-4 rounded-lg border bg-card text-card-foreground space-y-4">
                    <p className="text-sm font-medium">Para confirmar sua identidade, digite os últimos 3 dígitos do seu WhatsApp.</p>
                    <div className="flex items-center justify-center gap-2">
                      <Input
                        type="tel"
                        maxLength={3}
                        placeholder="000"
                        value={verifyDigits}
                        onChange={(e) => { setVerifyDigits(e.target.value.replace(/\D/g, "").slice(0, 3)); setVerifyError(false); }}
                        className="w-24 text-center tracking-widest"
                      />
                      <Button
                        size="sm"
                        disabled={verifyDigits.length < 3}
                        onClick={() => {
                          const last3 = foundClientPhone!.replace(/\D/g, "").slice(-3);
                          if (verifyDigits === last3) {
                            setGuestPhone(formatPhone(foundClientPhone!));
                            setClientConfirmState("confirmed");
                          } else {
                            setVerifyError(true);
                          }
                        }}
                        
                      >
                        Confirmar
                      </Button>
                    </div>
                    {verifyError && (
                      <div className="space-y-1">
                        <p className="text-xs text-destructive">Dígitos incorretos. Tente novamente.</p>
                        <button
                          type="button"
                          className="text-xs text-primary hover:underline"
                          onClick={() => {
                            setClientConfirmState("declined");
                            setFoundClientPhone(null);
                            setGuestPhone("");
                            setVerifyDigits("");
                            setVerifyError(false);
                          }}
                        >
                          Continuar como novo cliente
                        </button>
                      </div>
                    )}
                  </motion.div>
                )}

                {clientConfirmState === "confirmed" && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400">✓ Cliente identificado! WhatsApp preenchido.</p>
                )}

                <div>
                  <Label htmlFor="guestPhone">WhatsApp *</Label>
                  <Input
                    id="guestPhone"
                    placeholder="(11) 99999-9999"
                    value={guestPhone}
                    onChange={(e) => setGuestPhone(formatPhone(e.target.value))}
                    maxLength={15}
                    className="mt-1"
                  />
                </div>

                {askBirthDate && (
                  <div>
                    <Label htmlFor="guestBirthDate">Data de nascimento</Label>
                    <Input
                      id="guestBirthDate"
                      type="date"
                      value={guestBirthDate}
                      onChange={(e) => setGuestBirthDate(e.target.value)}
                      className="mt-1"
                    />
                  </div>
                )}

                {!user && wantCreateAccount && (
                  <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="space-y-4">
                    <div>
                      <Label htmlFor="guestEmail">E-mail *</Label>
                      <Input
                        id="guestEmail"
                        type="email"
                        placeholder="seu@email.com"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="guestPassword">Senha *</Label>
                      <Input
                        id="guestPassword"
                        type="password"
                        placeholder="Mínimo 8 caracteres"
                        value={guestPassword}
                        onChange={(e) => setGuestPassword(e.target.value)}
                        minLength={8}
                        className="mt-1"
                      />
                    </div>
                  </motion.div>
                )}

                {!user && clientConfirmState !== "confirmed" && (
                  <div
                    className="flex items-start gap-3 p-4 rounded-xl border border-border bg-muted/30 cursor-pointer"
                    onClick={() => setWantCreateAccount(!wantCreateAccount)}
                  >
                    <div className={`w-5 h-5 rounded border mt-0.5 flex-shrink-0 flex items-center justify-center transition-colors ${
                      wantCreateAccount ? "bg-primary border-primary" : "border-muted-foreground/40"
                    }`}>
                      {wantCreateAccount && <span className="text-primary-foreground text-xs font-bold">✓</span>}
                    </div>
                    <div>
                      <p className="font-semibold text-sm flex items-center gap-1">
                        <UserPlus size={16} /> Criar conta (opcional)
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Para ver seus agendamentos e não precisar informar seus dados novamente
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <Button variant="outline" onClick={() => navigate(getBarbershopUrl(slug!))} className="flex-1 border-border text-foreground hover:bg-muted">
                  Voltar
                </Button>
                <Button
                  onClick={() => setStep(2)}
                  disabled={!guestName.trim() || !guestPhone.trim() || (!user && wantCreateAccount && (!guestEmail.trim() || !guestPassword.trim()))}
                  className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90"
                >
                  Continuar
                </Button>
              </div>
            </div>
          </motion.div>
        )}

        {/* Step 2: Barber */}
        {step === 2 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <User size={20} className="text-primary" /> Escolha o Barbeiro
            </h2>
            <div className="grid gap-3">
              {barbers.map((b) => {
                // Check if barber is unavailable (client-side auto-reopen check)
                const isUnavailable = !b.is_available && (!b.unavailable_until || new Date(b.unavailable_until) > new Date());

                return (
                  <button
                    key={b.id}
                    onClick={() => {
                      if (isUnavailable) return;
                      setSelectedBarber(b.id);
                      setStep(3);
                    }}
                    disabled={isUnavailable}
                    className={`flex items-center gap-4 p-4 rounded-xl border transition-colors text-left ${
                      isUnavailable
                        ? "border-border bg-muted/50 opacity-60 cursor-not-allowed"
                        : selectedBarber === b.id
                          ? "border-primary bg-primary/10"
                          : "border-border bg-card hover:border-primary/30"
                    }`}
                  >
                    <div className={`w-12 h-12 rounded-full flex items-center justify-center text-primary-foreground font-bold ${
                      isUnavailable ? "bg-muted-foreground/40" : "bg-gradient-gold"
                    }`}>
                      {isUnavailable ? <PowerOff size={20} /> : b.name[0]}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold">{b.name}</p>
                      {b.bio && !isUnavailable && <p className="text-sm text-muted-foreground">{b.bio}</p>}
                      {isUnavailable && (
                        <div className="space-y-0.5">
                          <p className="text-sm text-destructive font-medium">
                            {b.unavailable_message || "Temporariamente indisponível"}
                          </p>
                          {b.unavailable_until && (
                            <p className="text-xs text-muted-foreground">
                              Retorna em {new Date(b.unavailable_until).toLocaleDateString("pt-BR")} às {new Date(b.unavailable_until).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
            <Button variant="outline" onClick={() => setStep(1)} className="mt-4 border-border text-foreground hover:bg-muted">Voltar</Button>
          </motion.div>
        )}

        {/* Step 3: Service */}
        {step === 3 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Scissors size={20} className="text-primary" /> Escolha o Serviço
            </h2>
            <div className="grid gap-3">
              {services.map((s) => {
                const hasPhoto = !!s.photo_url;
                return (
                  <button
                    key={s.id}
                    onClick={() => setSelectedService(s.id)}
                    className={`rounded-xl border transition-colors text-left overflow-hidden ${
                      selectedService === s.id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/30"
                    }`}
                  >
                    <div className="flex items-center p-4 gap-3">
                      {hasPhoto && (
                        <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-lg flex-shrink-0 overflow-hidden">
                          <img
                            src={s.photo_url!}
                            alt={s.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold truncate">{s.name}</p>
                        {s.description && <p className="text-sm text-muted-foreground truncate">{s.description}</p>}
                        <p className="text-xs text-muted-foreground mt-1">{s.duration_minutes} min</p>
                      </div>
                      <span className="font-bold text-primary whitespace-nowrap ml-2">R$ {Number(s.price).toFixed(2)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={() => setStep(2)} className="flex-1 border-border text-foreground hover:bg-muted">Voltar</Button>
              <Button
                onClick={() => setStep(4)}
                disabled={!selectedService}
                className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90"
              >
                Próximo
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 4: Date */}
        {step === 4 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Calendar size={20} className="text-primary" /> Escolha a Data
            </h2>
            <div className="flex justify-center">
              <DayPickerCalendar
                mode="single"
                selected={tempDate}
                onSelect={(date: Date | undefined) => setTempDate(date)}
                disabled={(date: Date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
                locale={ptBR}
                className="p-3 pointer-events-auto bg-card border border-border rounded-xl w-full max-w-sm"
                classNames={{
                  months: "flex flex-col w-full",
                  month: "space-y-4 w-full",
                  caption: "flex justify-center pt-1 relative items-center",
                  caption_label: "text-sm font-medium",
                  nav: "space-x-1 flex items-center",
                  nav_button: "h-7 w-7 bg-transparent p-0 opacity-50 hover:opacity-100 inline-flex items-center justify-center rounded-md border border-border",
                  nav_button_previous: "absolute left-1",
                  nav_button_next: "absolute right-1",
                  table: "w-full border-collapse",
                  head_row: "flex w-full",
                  head_cell: "text-muted-foreground rounded-md flex-1 font-normal text-[0.8rem] text-center",
                  row: "flex w-full mt-2",
                  cell: "flex-1 text-center text-sm p-0 relative",
                  day: "h-9 w-9 mx-auto p-0 font-normal rounded-full hover:bg-primary/20 transition-colors inline-flex items-center justify-center",
                  day_selected: "bg-primary text-primary-foreground hover:bg-primary hover:text-primary-foreground focus:bg-primary focus:text-primary-foreground",
                  day_today: "ring-1 ring-primary text-foreground",
                  day_outside: "text-muted-foreground opacity-50",
                  day_disabled: "text-muted-foreground opacity-30",
                  day_hidden: "invisible",
                }}
              />
            </div>
            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={() => setStep(3)} className="flex-1 border-border text-foreground hover:bg-muted">Voltar</Button>
              <Button
                onClick={() => {
                  if (tempDate) {
                    const yyyy = tempDate.getFullYear();
                    const mm = String(tempDate.getMonth() + 1).padStart(2, "0");
                    const dd = String(tempDate.getDate()).padStart(2, "0");
                    setSelectedDate(`${yyyy}-${mm}-${dd}`);
                    setSelectedTime(null);
                    setStep(5);
                  }
                }}
                disabled={!tempDate}
                className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90"
              >
                Confirmar Data
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 5: Time */}
        {step === 5 && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
              <Clock size={20} className="text-primary" /> Escolha o Horário
            </h2>

            {/* Day block notice */}
            {dayBlockNotice && (
              <div className="mb-4 p-3 rounded-lg border border-destructive/30 bg-destructive/10 text-sm">
                <p className="font-semibold text-destructive">⚠️ Aviso para este dia:</p>
                <p className="text-foreground mt-1">{dayBlockNotice}</p>
              </div>
            )}

            {/* Recently freed slots notice */}
            {recentlyFreedSlots.length > 0 && !blockedSlots.includes("ALL_DAY") && (
              <div className="mb-4 p-3 rounded-lg border border-primary/30 bg-primary/5 text-sm">
                <p className="font-semibold text-primary">🔓 Horários recém liberados:</p>
                <p className="text-muted-foreground mt-1">{recentlyFreedSlots.join(", ")}</p>
              </div>
            )}

            {blockedSlots.includes("ALL_DAY") ? (
              <p className="text-center text-muted-foreground py-8">Nenhum horário disponível neste dia.</p>
            ) : dynamicTimeSlots.length === 0 ? (
              <p className="text-center text-muted-foreground py-8">Nenhum horário disponível para esta data.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {dynamicTimeSlots.map((time) => {
                  const isBooked = bookedSlots.includes(time);
                  const isBlocked = blockedSlots.includes(time);
                  const isUnavailable = isBooked || isBlocked;
                  const isRecentlyFreed = recentlyFreedSlots.includes(time) && !isUnavailable;
                  return (
                    <button
                      key={time}
                      disabled={isUnavailable}
                      onClick={() => setSelectedTime(time)}
                      className={`p-3 rounded-lg text-sm font-medium transition-colors relative ${
                        isUnavailable
                          ? "bg-muted text-muted-foreground cursor-not-allowed line-through"
                          : selectedTime === time
                          ? "bg-gradient-gold text-primary-foreground"
                          : isRecentlyFreed
                          ? "border-2 border-primary bg-primary/10 hover:border-primary/60"
                          : "border border-border bg-card hover:border-primary/30"
                      }`}
                    >
                      {time}
                      {isRecentlyFreed && (
                        <span className="absolute -top-1 -right-1 w-2 h-2 rounded-full bg-primary" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
            <div className="flex gap-3 mt-4">
              <Button variant="outline" onClick={() => setStep(4)} className="flex-1 border-border text-foreground hover:bg-muted">Voltar</Button>
              <Button
                onClick={() => setStep(6)}
                disabled={!selectedTime}
                className="flex-1 bg-gradient-gold text-primary-foreground hover:opacity-90"
              >
                Próximo
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 6: Summary + Payment Method Selection */}
        {step === 6 && selectedServiceData && advanceInfo && (
          <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
            <div className="bg-card border border-border rounded-xl p-6">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <CreditCard size={20} className="text-primary" /> Resumo e Pagamento
              </h2>

              <div className="space-y-1 text-sm text-muted-foreground mb-4">
                {!user && <p>Cliente: <span className="text-foreground">{guestName}</span></p>}
                <p>Barbeiro: <span className="text-foreground">{barbers.find((b) => b.id === selectedBarber)?.name}</span></p>
                <p>Serviço: <span className="text-foreground">{selectedServiceData.name}</span></p>
                <p>Data: <span className="text-foreground">{new Date(selectedDate + "T12:00:00").toLocaleDateString("pt-BR")}</span></p>
                <p>Horário: <span className="text-foreground">{selectedTime}</span></p>
                <p>Valor total: <span className="text-foreground font-bold">R$ {Number(selectedServiceData.price).toFixed(2)}</span></p>
              </div>

              {/* Advance payment info */}
              {advancePaymentEnabled && advancePaymentType !== "none" && advanceInfo.remaining > 0 && (
                <div className="rounded-lg border border-primary/30 bg-primary/5 p-4 mb-6 space-y-1">
                  <p className="text-sm font-semibold text-primary flex items-center gap-1.5"><CreditCard size={14} /> Pagamento antecipado obrigatório</p>
                  <p className="text-sm text-foreground">
                    Pagar agora: <span className="font-bold">R$ {advanceInfo.payNow.toFixed(2)}</span>
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Restante na barbearia: R$ {advanceInfo.remaining.toFixed(2)}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Para confirmar seu horário, é necessário pagar {advancePaymentType === "half" ? "50%" : advancePaymentType === "percentage" ? `${advancePaymentValue}%` : `R$ ${advancePaymentValue?.toFixed(2)}`} antecipadamente.
                  </p>
                </div>
              )}

              <h3 className="font-semibold mb-3">Escolha a forma de pagamento</h3>
              <div className="grid gap-3">
                {[
                  { id: "pix" as const, label: "Pix", desc: "Pagamento instantâneo via QR Code", bgColor: "bg-green-500/20", iconColor: "text-green-500", Icon: QrCode },
                  { id: "cartao" as const, label: "Cartão de Crédito", desc: "Pagamento com cartão de crédito", bgColor: "bg-blue-500/20", iconColor: "text-blue-500", Icon: CreditCard },
                  { id: "debito" as const, label: "Cartão de Débito", desc: "Pagamento com cartão de débito", bgColor: "bg-violet-500/20", iconColor: "text-violet-500", Icon: CreditCard },
                  ...(!(advancePaymentEnabled && advancePaymentType !== "none" && advanceInfo.remaining > 0) ? [
                    { id: "dinheiro" as const, label: "Dinheiro", desc: "Pagamento presencial na barbearia", bgColor: "bg-amber-500/20", iconColor: "text-amber-500", Icon: Banknote },
                  ] : []),
                ].map((m) => (
                  <button
                    key={m.id}
                    onClick={() => {
                      setPaymentMethod(m.id);
                      setStep(7);
                    }}
                    className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary/30 transition-all text-left group"
                  >
                    <div className={`w-12 h-12 rounded-full ${m.bgColor} flex items-center justify-center shrink-0 group-hover:scale-110 transition-transform`}>
                      <m.Icon className={`w-6 h-6 ${m.iconColor}`} />
                    </div>
                    <div>
                      <p className="font-semibold">{m.label}</p>
                      <p className="text-sm text-muted-foreground">{m.desc}</p>
                    </div>
                  </button>
                ))}
              </div>

              <Button variant="outline" onClick={() => setStep(5)} className="mt-4 border-border text-foreground hover:bg-muted">
                Voltar
              </Button>
            </div>
          </motion.div>
        )}

        {/* Step 7: Payment Processing */}
        {step === 7 && selectedServiceData && advanceInfo && (
          <PaymentStep
            amount={advancePaymentEnabled && advancePaymentType !== "none" && advanceInfo.remaining > 0 ? advanceInfo.payNow : Number(selectedServiceData.price)}
            productDescription={selectedServiceData.name}
            clientName={guestName || user?.user_metadata?.full_name || "Cliente"}
            clientPhone={guestPhone}
            appointmentId={createdAppointmentId || undefined}
            barbershopId={shopId || undefined}
            mpPublicKey={mpPublicKey}
            hasIntegration={hasIntegration}
            hideCash={advancePaymentEnabled && advancePaymentType !== "none" && advanceInfo.remaining > 0}
            preSelectedMethod={paymentMethod}
            onComplete={async (pedidoId, status) => {
              const appointmentId = await createAppointment();
              if (appointmentId) {
                setCreatedAppointmentId(appointmentId);
                await supabase.from("pedidos").update({ appointment_id: appointmentId }).eq("id", pedidoId);
                // Update appointment with payment amounts
                if (advancePaymentEnabled && advancePaymentType !== "none" && advanceInfo.remaining > 0) {
                  await supabase.from("appointments").update({
                    paid_amount: advanceInfo.payNow,
                    remaining_amount: advanceInfo.remaining,
                    payment_status: status === "pago" ? "partial" : "pending",
                  } as any).eq("id", appointmentId);
                } else if (status === "pago") {
                  await supabase.from("appointments").update({
                    paid_amount: Number(selectedServiceData.price),
                    remaining_amount: 0,
                    payment_status: "paid",
                  } as any).eq("id", appointmentId);
                }
              }
              if (status === "pago") {
                toast({ title: "Pagamento confirmado!", description: "Obrigado pelo pagamento." });
              }
              navigate(`/pedido/${pedidoId}`);
            }}
            onBack={() => {
              setPaymentMethod(null);
              setStep(6);
            }}
          />
        )}
      </div>

      {/* Booking Blocked Modal */}
      <BookingBlockedModal
        open={showBlockedModal}
        onClose={() => {
          setShowBlockedModal(false);
          if (bookingBlocked) navigate(getBarbershopUrl(slug!));
        }}
        message={blockingMessage}
        shopName={branding.name}
        logoUrl={branding.logoUrl}

      />
    </div>
  );
};

export default SchedulePage;
