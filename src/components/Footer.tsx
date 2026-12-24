import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="border-t border-border py-10 sm:py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl font-semibold text-foreground">OppsEvo</p>
            <p className="text-xs text-muted-foreground mt-1">Gestão para barbearias brasileiras.</p>
          </div>

          <nav className="flex flex-wrap items-center gap-4 sm:gap-6">
            <Link to="/faq" className="text-sm text-muted-foreground hover:text-foreground transition-colors">FAQ</Link>
            <Link to="/termos-de-uso" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Termos de Uso</Link>
            <Link to="/politica-de-privacidade" className="text-sm text-muted-foreground hover:text-foreground transition-colors">Privacidade</Link>
          </nav>

          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} OppsEvo. Feito no Brasil.
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
