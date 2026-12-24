import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import { Shield, ShieldCheck, Copy, Loader2, KeyRound } from "lucide-react";
import BackupCodesDisplay from "./BackupCodesDisplay";

type TwoFactorSetupProps = {
  isRequired?: boolean;
};

const TwoFactorSetup = ({ isRequired = false }: TwoFactorSetupProps) => {
  const { toast } = useToast();
  const [step, setStep] = useState<"idle" | "enrolling" | "verify" | "done">("idle");
  const [qrUri, setQrUri] = useState("");
  const [factorId, setFactorId] = useState("");
  const [verifyCode, setVerifyCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(false);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [showBackupCodes, setShowBackupCodes] = useState(false);

  // Check current MFA status
  const checkMfaStatus = async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    if (data?.totp && data.totp.length > 0) {
      const verified = data.totp.some((f) => f.status === "verified");
      setMfaEnabled(verified);
      if (verified) setStep("done");
    }
  };

  useState(() => {
    checkMfaStatus();
  });

  const handleEnroll = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "Barber Foundry Authenticator",
      });
      if (error) throw error;
      setQrUri(data.totp.uri);
      setFactorId(data.id);
      setStep("enrolling");
    } catch (err: any) {
      toast({
        title: "Erro ao iniciar 2FA",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const generateBackupCodes = (): string[] => {
    const codes: string[] = [];
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const array = new Uint8Array(64);
    crypto.getRandomValues(array);
    for (let i = 0; i < 8; i++) {
      let code = "";
      for (let j = 0; j < 8; j++) {
        code += chars[array[i * 8 + j] % chars.length];
        if (j === 3) code += "-";
      }
      codes.push(code);
    }
    return codes;
  };

  const handleVerify = async () => {
    if (verifyCode.length !== 6) return;
    setLoading(true);
    try {
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId });
      if (challengeError) throw challengeError;

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId,
        challengeId: challenge.id,
        code: verifyCode,
      });
      if (verifyError) throw verifyError;

      // Generate backup codes on successful 2FA activation
      const codes = generateBackupCodes();
      setBackupCodes(codes);
      setShowBackupCodes(true);

      setMfaEnabled(true);
      setStep("done");
      toast({ title: "2FA ativado com sucesso! 🔐" });
    } catch (err: any) {
      toast({
        title: "Código inválido",
        description: "Verifique o código do app autenticador e tente novamente.",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleRegenerateBackup = () => {
    const codes = generateBackupCodes();
    setBackupCodes(codes);
    setShowBackupCodes(true);
    toast({ title: "Novos códigos de backup gerados!" });
  };

  const handleUnenroll = async () => {
    if (isRequired) {
      toast({
        title: "2FA obrigatório",
        description: "Administradores e owners devem manter o 2FA ativado.",
        variant: "destructive",
      });
      return;
    }
    setLoading(true);
    try {
      const { data } = await supabase.auth.mfa.listFactors();
      const factor = data?.totp?.[0];
      if (factor) {
        await supabase.auth.mfa.unenroll({ factorId: factor.id });
      }
      setMfaEnabled(false);
      setStep("idle");
      toast({ title: "2FA desativado" });
    } catch (err: any) {
      toast({ title: "Erro", description: err.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copiado!" });
  };

  if (showBackupCodes && backupCodes.length > 0) {
    return (
      <BackupCodesDisplay codes={backupCodes} onClose={() => setShowBackupCodes(false)} />
    );
  }

  if (step === "done" || mfaEnabled) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-green-500" />
            Autenticação em Dois Fatores
            <Badge className="bg-green-500/10 text-green-600 border-green-500/20">Ativo</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-sm text-muted-foreground">
            Sua conta está protegida com autenticação em dois fatores via app autenticador.
          </p>
          <div className="flex gap-2 flex-wrap">
            <Button variant="outline" size="sm" onClick={handleRegenerateBackup} disabled={loading}>
              <KeyRound className="h-4 w-4 mr-1" />
              Gerar novos códigos de backup
            </Button>
            {!isRequired && (
              <Button variant="outline" size="sm" onClick={handleUnenroll} disabled={loading}>
                Desativar 2FA
              </Button>
            )}
          </div>
          {isRequired && (
            <p className="text-xs text-amber-500">
              ⚠️ 2FA é obrigatório para sua role. Não pode ser desativado.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Autenticação em Dois Fatores
          {isRequired && (
            <Badge variant="destructive" className="text-xs">Obrigatório</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {step === "idle" && (
          <>
            <p className="text-sm text-muted-foreground">
              Proteja sua conta com um app autenticador (Google Authenticator, Authy, etc).
              {isRequired && " Este recurso é obrigatório para administradores e owners."}
            </p>
            <Button onClick={handleEnroll} disabled={loading} className="w-full">
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : <Shield className="h-4 w-4 mr-2" />}
              Ativar 2FA
            </Button>
          </>
        )}

        {step === "enrolling" && (
          <>
            <p className="text-sm text-muted-foreground">
              1. Abra seu app autenticador (Google Authenticator, Authy, etc)
            </p>
            <p className="text-sm text-muted-foreground">
              2. Escaneie o QR Code ou copie a chave abaixo:
            </p>

            {/* QR Code via Google Charts API */}
            <div className="flex justify-center bg-white rounded-lg p-4">
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrUri)}`}
                alt="QR Code para 2FA"
                className="w-48 h-48"
              />
            </div>

            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={qrUri}
                className="text-xs font-mono"
              />
              <Button variant="outline" size="icon" onClick={() => copyToClipboard(qrUri)}>
                <Copy className="h-4 w-4" />
              </Button>
            </div>

            <div className="space-y-2">
              <Label>3. Digite o código de 6 dígitos do app:</Label>
              <Input
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="000000"
                maxLength={6}
                className="text-center text-2xl tracking-widest font-mono"
              />
            </div>

            <Button
              onClick={handleVerify}
              disabled={loading || verifyCode.length !== 6}
              className="w-full"
            >
              {loading ? <Loader2 className="h-4 w-4 mr-2 animate-spin" /> : null}
              Verificar e Ativar
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
};

export default TwoFactorSetup;
