import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { Cookie, X, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";

const CONSENT_KEY = "cookie_consent";
const CONSENT_DATE_KEY = "cookie_consent_date";

type ConsentValue = "accepted" | "rejected";

const CookieConsent = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const consent = localStorage.getItem(CONSENT_KEY);
    if (!consent) {
      // Show after a short delay for better UX
      const timer = setTimeout(() => setVisible(true), 1500);
      return () => clearTimeout(timer);
    }
  }, []);

  const handleConsent = (value: ConsentValue) => {
    localStorage.setItem(CONSENT_KEY, value);
    localStorage.setItem(CONSENT_DATE_KEY, new Date().toISOString());
    setVisible(false);
  };

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          initial={{ y: 100, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 100, opacity: 0 }}
          transition={{ type: "spring", damping: 25, stiffness: 200 }}
          className="fixed bottom-0 left-0 right-0 z-[9998] p-4 sm:p-6"
        >
          <div className="max-w-4xl mx-auto bg-card border border-border rounded-2xl shadow-2xl shadow-black/30 backdrop-blur-sm overflow-hidden">
            {/* Top accent bar */}
            <div className="h-1 bg-gradient-to-r from-primary via-primary/60 to-primary" />

            <div className="p-5 sm:p-6">
              <div className="flex items-start gap-4">
                {/* Icon */}
                <div className="hidden sm:flex items-center justify-center w-12 h-12 rounded-xl bg-primary/10 shrink-0">
                  <Cookie className="w-6 h-6 text-primary" />
                </div>

                {/* Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <Cookie className="w-5 h-5 text-primary sm:hidden" />
                    <h3 className="text-sm font-bold text-foreground">
                      Sua privacidade importa
                    </h3>
                  </div>

                  <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed mb-1">
                    Utilizamos cookies e armazenamento local apenas para manter sua sessão segura e salvar suas preferências.{" "}
                    <span className="font-medium text-foreground/80">Não usamos cookies de rastreamento ou publicidade.</span>
                  </p>

                  <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-4">
                    <Shield className="w-3.5 h-3.5 text-primary/70" />
                    <span>Em conformidade com a LGPD (Lei nº 13.709/2018)</span>
                  </div>

                  {/* Actions */}
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                    <Button
                      onClick={() => handleConsent("accepted")}
                      size="sm"
                      className="font-semibold text-xs sm:text-sm px-6"
                    >
                      Aceitar todos
                    </Button>

                    <Button
                      onClick={() => handleConsent("rejected")}
                      variant="outline"
                      size="sm"
                      className="font-medium text-xs sm:text-sm px-6"
                    >
                      Apenas essenciais
                    </Button>

                    <Link
                      to="/politica-de-privacidade"
                      className="text-xs text-muted-foreground hover:text-primary transition-colors underline underline-offset-2 text-center sm:text-left sm:ml-2"
                    >
                      Política de Privacidade
                    </Link>
                  </div>
                </div>

                {/* Close button */}
                <button
                  onClick={() => handleConsent("rejected")}
                  className="shrink-0 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors"
                  aria-label="Fechar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default CookieConsent;
