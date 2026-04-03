import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { Download, Trash2, FileText, Loader2, AlertTriangle } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useQuery } from "@tanstack/react-query";

const LgpdSection = () => {
  const { user, signOut } = useAuth();
  const { toast } = useToast();
  const [exportLoading, setExportLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const { data: exportRequests } = useQuery({
    queryKey: ["data-export-requests", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("data_export_requests")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(5);
      return data || [];
    },
    enabled: !!user,
  });

  const { data: consentHistory } = useQuery({
    queryKey: ["consent-logs", user?.id],
    queryFn: async () => {
      if (!user) return [];
      const { data } = await supabase
        .from("consent_logs")
        .select("*")
        .eq("user_id", user.id)
        .order("accepted_at", { ascending: false })
        .limit(10);
      return data || [];
    },
    enabled: !!user,
  });

  const handleExportData = async () => {
    if (!user) return;
    setExportLoading(true);
    try {
      const { error } = await supabase.from("data_export_requests").insert({
        user_id: user.id,
        status: "pending",
      });
      if (error) throw error;
      toast({
        title: "Solicitação enviada! 📦",
        description: "Seus dados serão preparados em breve. Verifique esta seção novamente em alguns minutos.",
      });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setExportLoading(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleteLoading(true);
    try {
      const { error } = await supabase.rpc("request_account_deletion" as any, {
        _user_id: user.id,
      });
      if (error) throw error;
      toast({
        title: "Conta excluída",
        description: "Seus dados foram anonimizados conforme a LGPD.",
      });
      await signOut();
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-5 w-5 text-primary" />
            Privacidade e Dados (LGPD)
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Você tem o direito de acessar, exportar e solicitar a exclusão dos seus dados pessoais.
          </p>

          {/* Export Data */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-muted/50">
            <div>
              <p className="font-medium text-sm">Exportar meus dados</p>
              <p className="text-xs text-muted-foreground">
                Receba um arquivo com todas as suas informações
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleExportData}
              disabled={exportLoading}
            >
              {exportLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4 mr-1" />
              )}
              Exportar
            </Button>
          </div>

          {/* Export History */}
          {exportRequests && exportRequests.length > 0 && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-muted-foreground">Solicitações recentes:</p>
              {exportRequests.map((req: any) => (
                <div key={req.id} className="flex items-center justify-between text-xs p-2 bg-muted/30 rounded">
                  <span className="capitalize">{req.status}</span>
                  <span className="text-muted-foreground">
                    {new Date(req.created_at).toLocaleDateString("pt-BR")}
                  </span>
                  {req.status === "ready" && req.download_url && (
                    <a href={req.download_url} target="_blank" rel="noopener noreferrer" className="text-primary underline">
                      Baixar
                    </a>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Delete Account */}
          <div className="flex items-center justify-between p-3 rounded-lg bg-destructive/5 border border-destructive/20">
            <div>
              <p className="font-medium text-sm text-destructive">Excluir minha conta</p>
              <p className="text-xs text-muted-foreground">
                Seus dados serão anonimizados permanentemente
              </p>
            </div>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" size="sm">
                  <Trash2 className="h-4 w-4 mr-1" />
                  Excluir
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-destructive" />
                    Excluir conta permanentemente?
                  </AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação é irreversível. Seus dados pessoais (nome, telefone, email)
                    serão substituídos por "[removido]" e não poderão ser recuperados.
                    Seus agendamentos e histórico serão mantidos de forma anônima.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteAccount}
                    disabled={deleteLoading}
                    className="bg-destructive text-destructive-foreground"
                  >
                    {deleteLoading ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
                    Sim, excluir minha conta
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>

          {/* Consent History */}
          {consentHistory && consentHistory.length > 0 && (
            <div className="space-y-1 pt-2 border-t border-border">
              <p className="text-xs font-medium text-muted-foreground">Histórico de consentimento:</p>
              {consentHistory.map((c: any) => (
                <div key={c.id} className="flex items-center justify-between text-xs p-2 bg-muted/30 rounded">
                  <span>Termos v{c.terms_version}</span>
                  <span className="text-muted-foreground">
                    {new Date(c.accepted_at).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default LgpdSection;
