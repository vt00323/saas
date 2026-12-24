import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t border-border py-12 sm:py-16 px-5 sm:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="grid sm:grid-cols-2 lg:grid-cols-12 gap-8 mb-10">
          <div className="lg:col-span-5">
            <p className="font-display text-2xl tracking-tight mb-2">Barber Foundry</p>
            <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
              Gestão completa para barbearias brasileiras. Um produto da Source Foundry.
            </p>
          </div>

          <nav className="lg:col-span-3 flex flex-col gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/60 mb-1">Produto</span>
            <a href="#recursos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Recursos</a>
            <a href="#planos" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Planos</a>
            <a href="#faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">FAQ</a>
          </nav>

          <nav className="lg:col-span-4 flex flex-col gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-muted-foreground/60 mb-1">Legal</span>
            <Link to="/termos-de-uso" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Termos de Uso</Link>
            <Link to="/politica-de-privacidade" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Política de Privacidade</Link>
            <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Central de ajuda</Link>
          </nav>
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pt-6 border-t border-border">
          <p className="font-mono text-[11px] text-muted-foreground">
            © {new Date().getFullYear()} Source Foundry · Barber Foundry
          </p>
          <p className="font-mono text-[11px] text-muted-foreground">
            Feito no Brasil
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
