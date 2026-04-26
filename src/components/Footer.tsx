import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

const Footer = () => {
  return (
    <footer className="bg-background border-t border-border py-20 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 mb-20">
          <div className="md:col-span-5">
            <Link to="/" className="text-3xl font-black text-gradient-primary mb-6 inline-block">
              OppsEvo
            </Link>
            <p className="text-lg text-muted-foreground font-medium leading-relaxed max-w-sm mb-8">
              Transformando a gestão de barbearias com tecnologia de ponta e design focado em conversão.
            </p>
            <div className="flex gap-4">
              {/* Placeholder social icons with premium look */}
              {[1, 2, 3].map(i => (
                <div key={i} className="w-10 h-10 rounded-xl bg-secondary flex items-center justify-center hover:bg-primary hover:text-primary-foreground transition-all duration-300 cursor-pointer">
                  <div className="w-5 h-5 bg-current opacity-20 rounded-sm" />
                </div>
              ))}
            </div>
          </div>
          
          <div className="md:col-span-2">
            <h4 className="text-sm font-black uppercase tracking-widest text-foreground mb-8">Produto</h4>
            <ul className="space-y-4">
              <li><a href="#recursos" className="text-muted-foreground hover:text-primary transition-colors font-medium">Recursos</a></li>
              <li><a href="#planos" className="text-muted-foreground hover:text-primary transition-colors font-medium">Preços</a></li>
              <li><a href="#como-funciona" className="text-muted-foreground hover:text-primary transition-colors font-medium">Como Funciona</a></li>
            </ul>
          </div>
          
          <div className="md:col-span-2">
            <h4 className="text-sm font-black uppercase tracking-widest text-foreground mb-8">Empresa</h4>
            <ul className="space-y-4">
              <li><Link to="/termos-de-uso" className="text-muted-foreground hover:text-primary transition-colors font-medium">Termos</Link></li>
              <li><Link to="/politica-de-privacidade" className="text-muted-foreground hover:text-primary transition-colors font-medium">Privacidade</Link></li>
              <li><Link to="/faq" className="text-muted-foreground hover:text-primary transition-colors font-medium">Suporte</Link></li>
            </ul>
          </div>
          
          <div className="md:col-span-3">
            <h4 className="text-sm font-black uppercase tracking-widest text-foreground mb-8">Newsletter</h4>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground font-medium">Receba dicas de gestão e novidades.</p>
              <div className="flex gap-2">
                <input type="email" placeholder="Seu e-mail" className="bg-secondary border-none rounded-xl px-4 py-3 text-sm flex-1 focus:ring-2 focus:ring-primary/20 transition-all" />
                <button className="bg-primary text-primary-foreground p-3 rounded-xl hover:opacity-90 transition-opacity">
                  <ArrowRight size={20} />
                </button>
              </div>
            </div>
          </div>
        </div>
        
        <div className="pt-10 border-t border-border flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-sm text-muted-foreground font-medium">
            © {new Date().getFullYear()} OppsEvo SaaS. Desenvolvido para o futuro das barbearias.
          </p>
          <div className="flex gap-8">
            <span className="text-xs font-bold text-muted-foreground/40 uppercase tracking-tighter">Status: Online</span>
            <span className="text-xs font-bold text-muted-foreground/40 uppercase tracking-tighter">Versão 2.4.0</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
