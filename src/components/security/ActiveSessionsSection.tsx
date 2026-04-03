import { useState, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Monitor, Smartphone, Laptop, Globe, LogOut, Loader2 } from "lucide-react";
import { generateDeviceFingerprint } from "@/lib/deviceFingerprint";

type SessionInfo = {
  id: string;
  userAgent: string;
  deviceLabel: string;
  fingerprintShort: string;
  lastActive: string;
  isCurrent: boolean;
};

function parseUserAgent(ua: string): { label: string; icon: "desktop" | "mobile" | "tablet" } {
  const lower = ua.toLowerCase();
  let browser = "Navegador";
  if (lower.includes("chrome") && !lower.includes("edg")) browser = "Chrome";
  else if (lower.includes("firefox")) browser = "Firefox";
  else if (lower.includes("safari") && !lower.includes("chrome")) browser = "Safari";
  else if (lower.includes("edg")) browser = "Edge";

  let os = "";
  let icon: "desktop" | "mobile" | "tablet" = "desktop";
  if (lower.includes("iphone")) { os = "iPhone"; icon = "mobile"; }
  else if (lower.includes("ipad")) { os = "iPad"; icon = "tablet"; }
  else if (lower.includes("android")) { os = "Android"; icon = "mobile"; }
  else if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("mac")) os = "macOS";
  else if (lower.includes("linux")) os = "Linux";

  return { label: os ? `${browser} no ${os}` : browser, icon };
}

const ActiveSessionsSection = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [sessions, setSessions] = useState<SessionInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [revokingAll, setRevokingAll] = useState(false);
  const [currentFingerprint, setCurrentFingerprint] = useState("");

  useEffect(() => {
    if (!user) return;

    const loadSessions = async () => {
      setLoading(true);
      try {
        // Get current device fingerprint
        let fp = "";
        try { fp = await generateDeviceFingerprint(); } catch { /* best effort */ }
        setCurrentFingerprint(fp);

        // Fetch login sessions from security_logs
        const { data: loginLogs } = await supabase
          .from("security_logs")
          .select("*")
          .eq("user_id", user.id)
          .eq("action", "login_success")
          .order("created_at", { ascending: false })
          .limit(20);

        if (!loginLogs) {
          setSessions([]);
          setLoading(false);
          return;
        }

        // Deduplicate by fingerprint (keep most recent per device)
        const seen = new Map<string, SessionInfo>();
        for (const log of loginLogs) {
          const meta = (log.metadata || {}) as Record<string, unknown>;
          const fingerprint = String(meta.device_fingerprint || "unknown");
          if (seen.has(fingerprint)) continue;

          const ua = String(meta.user_agent || navigator.userAgent);
          const { label } = parseUserAgent(ua);

          seen.set(fingerprint, {
            id: log.id,
            userAgent: ua,
            deviceLabel: label,
            fingerprintShort: fingerprint.slice(0, 8),
            lastActive: log.created_at,
            isCurrent: fp ? fingerprint === fp : false,
          });
        }

        setSessions(Array.from(seen.values()));
      } catch {
        // best effort
      }
      setLoading(false);
    };

    loadSessions();
  }, [user]);

  const handleRevoke = async (sessionId: string) => {
    setRevoking(sessionId);
    try {
      // Sign out from other sessions using Supabase auth scope
      await supabase.auth.signOut({ scope: "others" });

      // Log the revocation
      await supabase.rpc("record_login_attempt" as any, {
        _email: user?.email || "",
        _success: true,
        _ip: null,
        _user_agent: "session_revoked",
        _device_fingerprint: currentFingerprint,
      });

      setSessions((prev) => prev.filter((s) => s.id === sessionId || s.isCurrent));
      toast({ title: "Sessão encerrada" });
    } catch {
      toast({ title: "Erro ao encerrar sessão", variant: "destructive" });
    }
    setRevoking(null);
  };

  const handleRevokeAll = async () => {
    setRevokingAll(true);
    try {
      await supabase.auth.signOut({ scope: "others" });
      setSessions((prev) => prev.filter((s) => s.isCurrent));
      toast({ title: "Todas as outras sessões foram encerradas." });
    } catch {
      toast({ title: "Erro ao encerrar sessões", variant: "destructive" });
    }
    setRevokingAll(false);
  };

  const DeviceIcon = ({ type }: { type: string }) => {
    if (type === "mobile") return <Smartphone className="h-5 w-5" />;
    if (type === "tablet") return <Laptop className="h-5 w-5" />;
    return <Monitor className="h-5 w-5" />;
  };

  if (loading) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Globe className="h-5 w-5 text-primary" />
            Sessões Ativas
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-center py-4">
            <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle className="text-base flex items-center gap-2">
          <Globe className="h-5 w-5 text-primary" />
          Sessões Ativas
        </CardTitle>
        {sessions.filter((s) => !s.isCurrent).length > 0 && (
          <Button variant="outline" size="sm" onClick={handleRevokeAll} disabled={revokingAll}>
            {revokingAll ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <LogOut className="h-3 w-3 mr-1" />}
            Encerrar outras
          </Button>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        {sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhuma sessão registrada.</p>
        ) : (
          sessions.map((session) => {
            const { icon } = parseUserAgent(session.userAgent);
            return (
              <div
                key={session.id}
                className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border"
              >
                <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <DeviceIcon type={icon} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-medium truncate">{session.deviceLabel}</p>
                    {session.isCurrent && (
                      <Badge className="bg-green-500/10 text-green-600 border-green-500/20 text-[10px]">
                        Este dispositivo
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    ID: {session.fingerprintShort} · {new Date(session.lastActive).toLocaleString("pt-BR")}
                  </p>
                </div>
                {!session.isCurrent && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRevoke(session.id)}
                    disabled={revoking === session.id}
                    className="text-destructive hover:text-destructive shrink-0"
                  >
                    {revoking === session.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LogOut className="h-4 w-4" />
                    )}
                  </Button>
                )}
              </div>
            );
          })
        )}
      </CardContent>
    </Card>
  );
};

export default ActiveSessionsSection;
