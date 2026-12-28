import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import type { SocialProviders } from "@/lib/socialSignIn";

type Props = {
  providers?: SocialProviders;
  checking: boolean;
  configurationError: boolean;
  busy: boolean;
  pendingProvider: "google" | "apple" | null;
  onSignIn: (provider: "google" | "apple") => void;
  onRetry: () => void;
};

export default function SocialSignInButtons({ providers, checking, configurationError, busy, pendingProvider, onSignIn, onRetry }: Props) {
  return (
    <div className="space-y-2.5">
      <Button type="button" variant="outline" className="auth-google w-full h-10 justify-center gap-2.5 rounded-lg text-sm font-medium" disabled={busy || checking || !providers?.google} onClick={() => onSignIn("google")}>
        {pendingProvider === "google" ? <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" /> : (
          <svg aria-hidden="true" className="h-[18px] w-[18px] shrink-0" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">
            <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
            <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
            <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
            <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
          </svg>
        )}
        Continuar com Google
      </Button>
      <Button type="button" variant="outline" className="auth-apple w-full h-10 justify-center gap-2.5 rounded-lg" disabled={busy || checking || !providers?.apple} onClick={() => onSignIn("apple")}>
        {pendingProvider === "apple" && <Loader2 className="h-[18px] w-[18px] animate-spin" aria-hidden="true" />}
        Continuar com Apple
      </Button>
      {configurationError ? (
        <div className="text-center text-xs text-muted-foreground" role="status">
          Não foi possível verificar os métodos de entrada.
          <button type="button" onClick={onRetry} className="ml-1 text-primary underline">Tentar novamente</button>
        </div>
      ) : !checking && (!providers?.google || !providers?.apple) ? (
        <p className="text-center text-xs leading-relaxed text-muted-foreground" role="status">
          {!providers?.google && !providers?.apple ? "Google e Apple aguardam ativação." : !providers?.google ? "Google aguarda ativação." : "Apple aguarda ativação."} Use e-mail e senha.
        </p>
      ) : null}
    </div>
  );
}
