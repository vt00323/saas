import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t border-border/50 py-12 sm:py-16 px-4 sm:px-6 bg-muted/20">
      <div className="max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 sm:gap-6">
          <motion.span
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            whileHover={{ scale: 1.05 }}
            className="text-base sm:text-lg md:text-xl font-extrabold text-gradient-gold cursor-default"
          >
            OppsEvo SaaS
          </motion.span>

          <motion.nav
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="flex flex-wrap items-center justify-center gap-4 sm:gap-6"
          >
            <Link to="/faq" className="text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors">
              FAQ
            </Link>
            <Link to="/termos-de-uso" className="text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors">
              Termos de Uso
            </Link>
            <Link to="/politica-de-privacidade" className="text-xs sm:text-sm text-muted-foreground hover:text-primary transition-colors">
              Política de Privacidade
            </Link>
          </motion.nav>

          <motion.p
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-[10px] sm:text-xs text-muted-foreground text-center"
          >
            © {new Date().getFullYear()} OppsEvo SaaS. Todos os direitos reservados.
          </motion.p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
