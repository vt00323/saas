import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { User, Session } from "@supabase/supabase-js";
import { clearStoredRouteAccessState } from "./TenantContext";
import { clearSupabaseAuthStorage } from "@/lib/authStorage";

export type AppRole = "admin" | "owner" | "staff" | "user" | "moderator";

type AuthContextType = {
  user: User | null;
  session: Session | null;
  loading: boolean;
  isAdmin: boolean;
  isStaff: boolean;
  roles: AppRole[];
  profileStatus: string | null;
  isApproved: boolean;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  session: null,
  loading: true,
  isAdmin: false,
  isStaff: false,
  roles: [],
  profileStatus: null,
  isApproved: false,
  signOut: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [roles, setRoles] = useState<AppRole[]>([]);
  const [profileStatus, setProfileStatus] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    let accessMonitorInterval: number | null = null;

    const clearDerivedAuthState = () => {
      setIsAdmin(false);
      setIsStaff(false);
      setRoles([]);
      setProfileStatus(null);
    };

    const stopAccessMonitor = () => {
      if (accessMonitorInterval !== null) {
        window.clearInterval(accessMonitorInterval);
        accessMonitorInterval = null;
      }
    };

    const blockAndSignOut = async (reason: string = "inactive_profile") => {
      stopAccessMonitor();
      clearStoredRouteAccessState();
      localStorage.setItem("auth_blocked_reason", reason);
      setSession(null);
      setUser(null);
      clearDerivedAuthState();

      try {
        await supabase.auth.signOut({ scope: "global" });
      } finally {
        clearSupabaseAuthStorage();
      }

      if (typeof window !== "undefined" && window.location.pathname !== "/login") {
        window.location.assign("/login");
      }
    };

    const fetchAccessState = async (userId: string, options?: { silent?: boolean }) => {
      const silent = options?.silent === true;
      if (!silent && isMounted) setLoading(true);

      try {
        const [rolesRes, profileRes] = await Promise.all([
          supabase
            .from("user_roles")
            .select("role")
            .eq("user_id", userId),
          supabase
            .from("profiles")
            .select("status")
            .eq("user_id", userId)
            .maybeSingle(),
        ]);

        if (!isMounted) return;

        const status = profileRes.data?.status ?? null;
        setProfileStatus(status);

        if (profileRes.error) {
          clearDerivedAuthState();
          await blockAndSignOut();
          return;
        }

        if (status === "disabled") {
          clearDerivedAuthState();
          setProfileStatus(status);
          await blockAndSignOut("disabled_profile");
          return;
        }

        // Pending users stay signed in so RequireApproval can show
        // the waiting-for-approval screen on protected routes.
        if (status === "pending" || status === "pending_approval") {
          clearDerivedAuthState();
          setProfileStatus(status);
          if (!silent && isMounted) setLoading(false);
          return;
        }


        if (rolesRes.error || !rolesRes.data) {
          setIsAdmin(false);
          setIsStaff(false);
          setRoles([]);
          return;
        }

        const userRoles = rolesRes.data.map((r) => r.role as AppRole);
        setRoles(userRoles);
        setIsAdmin(userRoles.includes("admin") || userRoles.includes("owner"));
        setIsStaff(userRoles.includes("staff"));
      } catch {
        if (isMounted) {
          clearDerivedAuthState();
        }
      } finally {
        if (!silent && isMounted) setLoading(false);
      }
    };

    const startAccessMonitor = (userId: string) => {
      stopAccessMonitor();
      accessMonitorInterval = window.setInterval(() => {
        void fetchAccessState(userId, { silent: true });
      }, 5000);
    };

    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        if (!isMounted) return;
        if (currentSession?.user) {
          setLoading(true);
        }
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          startAccessMonitor(currentSession.user.id);
          void fetchAccessState(currentSession.user.id);
        } else {
          stopAccessMonitor();
          clearDerivedAuthState();
          setLoading(false);
        }
      }
    );

    const initializeAuth = async () => {
      try {
        const { data: { session: currentSession } } = await supabase.auth.getSession();
        if (!isMounted) return;
        setSession(currentSession);
        setUser(currentSession?.user ?? null);

        if (currentSession?.user) {
          startAccessMonitor(currentSession.user.id);
          await fetchAccessState(currentSession.user.id);
        } else {
          clearDerivedAuthState();
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    void initializeAuth();

    return () => {
      isMounted = false;
      stopAccessMonitor();
      subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    setSession(null);
    setUser(null);
    setIsAdmin(false);
    setIsStaff(false);
    setRoles([]);
    setProfileStatus(null);
    localStorage.removeItem("auth_blocked_reason");
    clearStoredRouteAccessState();

    try {
      await supabase.auth.signOut({ scope: 'local' });
    } finally {
      clearSupabaseAuthStorage();
    }
  };

  return (
    <AuthContext.Provider value={{
      user,
      session,
      loading,
      isAdmin,
      isStaff,
      roles,
      profileStatus,
      isApproved: profileStatus === "active",
      signOut,
    }}>
      {children}
    </AuthContext.Provider>
  );
};
