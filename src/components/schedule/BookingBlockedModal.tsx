import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldOff, CalendarOff, Clock, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

interface BookingBlockedModalProps {
  open: boolean;
  onClose: () => void;
  message: string | null;
  shopName: string;
  logoUrl: string | null;
}

const BookingBlockedModal = ({ open, onClose, message, shopName, logoUrl }: BookingBlockedModalProps) => {
  const initials = shopName.split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md p-0 overflow-hidden border-none bg-transparent shadow-none">
        <motion.div
          initial={{ scale: 0.9, opacity: 0, y: 20 }}
          animate={{ scale: 1, opacity: 1, y: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 25 }}
          className="bg-card rounded-2xl border border-border overflow-hidden"
        >
          {/* Header gradient */}
          <div className="relative bg-gradient-to-br from-destructive/20 via-destructive/10 to-background px-6 pt-8 pb-12">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-destructive/80 via-destructive/60 to-orange-400/60" />
            
            {/* Animated warning icon */}
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ delay: 0.15, type: "spring", stiffness: 400, damping: 15 }}
              className="mx-auto w-16 h-16 rounded-2xl bg-destructive/15 border border-destructive/30 flex items-center justify-center"
            >
              <motion.div
                animate={{ y: [0, -3, 0] }}
                transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
              >
                <CalendarOff size={28} className="text-destructive" />
              </motion.div>
            </motion.div>
          </div>

          {/* Shop identity */}
          <div className="px-6 -mt-6 relative z-10">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ delay: 0.2, type: "spring" }}
              className="mx-auto w-12 h-12 rounded-xl ring-4 ring-card overflow-hidden flex items-center justify-center bg-primary/10 border border-primary/20"
            >
              {logoUrl ? (
                <img src={logoUrl} alt={shopName} className="w-full h-full object-cover" />
              ) : (
                <span className="text-sm font-bold text-primary">{initials}</span>
              )}
            </motion.div>
          </div>

          {/* Content */}
          <div className="px-6 pt-3 pb-6 text-center space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-lg font-bold text-foreground">{shopName}</h2>
              <div className="flex items-center justify-center gap-1.5">
                <ShieldOff size={14} className="text-destructive" />
                <span className="text-sm font-medium text-destructive">Agendamentos Pausados</span>
              </div>
            </div>

            {/* Message card */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3 }}
              className="bg-muted/50 rounded-xl p-4 border border-border/50"
            >
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-500/10 flex items-center justify-center shrink-0 mt-0.5">
                  <AlertTriangle size={16} className="text-orange-500" />
                </div>
                <p className="text-sm text-muted-foreground text-left leading-relaxed">
                  {message || "Os agendamentos estão temporariamente indisponíveis. Tente novamente mais tarde."}
                </p>
              </div>
            </motion.div>

            {/* Tip */}
            <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
              <Clock size={12} />
              A agenda será reaberta em breve
            </p>

            <Button
              onClick={onClose}
              className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90 font-semibold py-5"
            >
              Entendi
            </Button>
          </div>
        </motion.div>
      </DialogContent>
    </Dialog>
  );
};

export default BookingBlockedModal;
