import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Copy, Download, KeyRound } from "lucide-react";

type BackupCodesDisplayProps = {
  codes: string[];
  onClose: () => void;
};

const BackupCodesDisplay = ({ codes, onClose }: BackupCodesDisplayProps) => {
  const { toast } = useToast();
  const [confirmed, setConfirmed] = useState(false);

  const copyAll = () => {
    navigator.clipboard.writeText(codes.join("\n"));
    toast({ title: "Códigos copiados!" });
  };

  const downloadTxt = () => {
    const content = `Barber Foundry — Códigos de Backup 2FA\nGerados em: ${new Date().toLocaleString("pt-BR")}\n\n${codes.map((c, i) => `${i + 1}. ${c}`).join("\n")}\n\nCada código pode ser usado apenas uma vez.\nGuarde em local seguro.`;
    const blob = new Blob([content], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "oppsevo-backup-codes.txt";
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: "Download iniciado!" });
  };

  return (
    <Card className="border-primary/30">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-primary" />
          Códigos de Backup
          <Badge className="bg-amber-500/10 text-amber-600 border-amber-500/20">Importante</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Guarde esses códigos em um lugar seguro. Cada código pode ser usado apenas uma vez caso
          você perca acesso ao seu app autenticador.
        </p>

        <div className="grid grid-cols-2 gap-2 bg-muted/50 rounded-lg p-4">
          {codes.map((code, i) => (
            <div key={i} className="font-mono text-sm text-center py-1.5 px-2 bg-background rounded border border-border">
              {code}
            </div>
          ))}
        </div>

        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={copyAll} className="flex-1">
            <Copy className="h-4 w-4 mr-1" />
            Copiar todos
          </Button>
          <Button variant="outline" size="sm" onClick={downloadTxt} className="flex-1">
            <Download className="h-4 w-4 mr-1" />
            Baixar .txt
          </Button>
        </div>

        <div className="border-t border-border pt-4">
          <label className="flex items-center gap-2 text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="rounded border-border"
            />
            Confirmo que salvei os códigos em local seguro
          </label>
          <Button onClick={onClose} disabled={!confirmed} className="w-full mt-3">
            Entendi, fechar
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default BackupCodesDisplay;
