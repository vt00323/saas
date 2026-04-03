import { useEffect, useState } from "react";
import { useNavigate, Outlet } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { useIsOwner } from "@/hooks/useIsOwner";
import OwnerSidebar from "./OwnerSidebar";

const OwnerLayout = () => {
  const { user, loading: authLoading, isApproved } = useAuth();
  const { isOwner, loading: ownerLoading } = useIsOwner();
  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    if (!authLoading && !ownerLoading) {
      if (!user) { navigate("/owner/login"); return; }
      if (!isApproved) { navigate("/owner/login"); return; }
      if (!isOwner) { navigate("/"); return; }
    }
  }, [user, isOwner, isApproved, authLoading, ownerLoading, navigate]);

  if (authLoading || ownerLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <p className="text-muted-foreground">Carregando...</p>
      </div>
    );
  }

  if (!isOwner) return null;

  return (
    <div className="h-screen bg-background flex overflow-hidden">
      <OwnerSidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />
      <main className="flex-1 h-screen overflow-y-auto">
        <div className="p-6 pt-16 md:pt-8 md:p-8 max-w-7xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
};

export default OwnerLayout;
