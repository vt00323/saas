import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t border-border py-16 px-6 bg-background">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          <div className="md:col-span-2">
            <Link to="/" className="text-2xl font-black tracking-tighter text-foreground flex items-center gap-2 mb-6">
              OPPS<span className="opacity-40 italic">EVO</span>
            </Link>
            <p className="text-muted-foreground text-sm max-w-sm leading-relaxed font-medium">
              Evoluindo a gestão das barbearias brasileiras através de tecnologia minimalista e eficiente.
            </p>
          </div>
          
          <div>
            <h4 className="text-foreground font-bold text-xs uppercase tracking-widest mb-6">Legal</h4>
            <div className="flex flex-col gap-4">
              <Link to="/termos-de-uso" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">Termos de Uso</Link>
              <Link to="/politica-de-privacidade" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">Privacidade</Link>
              <Link to="/faq" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">FAQ</Link>
            </div>
          </div>

          <div>
            <h4 className="text-foreground font-bold text-xs uppercase tracking-widest mb-6">Social</h4>
            <div className="flex flex-col gap-4">
              <a href="#" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">Instagram</a>
              <a href="#" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">YouTube</a>
              <a href="#" className="text-muted-foreground hover:text-foreground text-sm transition-colors font-medium">Suporte</a>
            </div>
          </div>
        </div>

        <div className="pt-8 border-t border-border flex flex-col md:flex-row justify-between items-center gap-6 text-xs font-bold text-muted-foreground/60 uppercase tracking-widest">
          <p>© {new Date().getFullYear()} OppsEvo. Todos os direitos reservados.</p>
          <p className="italic opacity-50">Feito para barbeiros que buscam o topo.</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
