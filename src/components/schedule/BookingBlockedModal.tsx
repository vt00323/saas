import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Ban } from "lucide-react";
import { motion } from "framer-motion";

interface BookingBlockedModalProps {
  open: boolean;
  onClose: () => void;
  message: string | null;
  shopName: string;
  logoUrl: string | null;
}

const BookingBlockedModal = ({ open, onClose, message, shopName, logoUrl }: BookingBlockedModalProps) => {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-md text-center space-y-6">
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.3 }}>
          {logoUrl ? (
            <img src={logoUrl} alt={shopName} className="w-20 h-20 rounded-full object-cover mx-auto border-2 border-border" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-muted flex items-center justify-center mx-auto border-2 border-border">
              <Ban size={32} className="text-muted-foreground" />
            </div>
          )}
        </motion.div>

        <div className="space-y-2">
          <h2 className="text-xl font-bold">{shopName}</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            {message || "Os agendamentos estão temporariamente indisponíveis. Tente novamente mais tarde."}
          </p>
        </div>

        <Button onClick={onClose} className="w-full bg-gradient-gold text-primary-foreground hover:opacity-90">
          Entendi
        </Button>
      </DialogContent>
    </Dialog>
  );
};

export default BookingBlockedModal;
