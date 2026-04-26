import { motion } from "framer-motion";
import { Link } from "react-router-dom";

const Footer = () => {
  return (
    <footer className="bg-[#030303] border-t border-white/5 py-12 px-6">
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-12">
          <div className="md:col-span-2">
            <Link to="/" className="text-2xl font-[950] tracking-tighter text-white flex items-center gap-2 mb-6">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center">
                <span className="text-black text-xl italic font-black">O</span>
              </div>
              OPPS<span className="text-primary italic">EVO</span>
            </Link>
            <p className="text-zinc-500 text-sm max-w-sm leading-relaxed font-medium">
              A plataforma definitiva para barbeiros de elite que buscam escala, organização e faturamento recorde. Saia do amadorismo e evolua seu negócio hoje.
            </p>
          </div>
          
          <div>
            <h4 className="text-white font-bold uppercase tracking-widest text-xs mb-6">Legal</h4>
            <div className="flex flex-col gap-4">
              <Link to="/termos-de-uso" className="text-zinc-500 hover:text-primary text-sm transition-colors">Termos de Uso</Link>
              <Link to="/politica-de-privacidade" className="text-zinc-500 hover:text-primary text-sm transition-colors">Privacidade</Link>
              <Link to="/faq" className="text-zinc-500 hover:text-primary text-sm transition-colors">FAQ</Link>
            </div>
          </div>

          <div>
            <h4 className="text-white font-bold uppercase tracking-widest text-xs mb-6">Contato</h4>
            <div className="flex flex-col gap-4">
              <span className="text-zinc-500 text-sm">contato@oppsevo.com</span>
              <span className="text-zinc-500 text-sm">São Paulo, SP</span>
            </div>
          </div>
        </div>

        <div className="pt-12 border-t border-white/5 flex flex-col md:flex-row justify-between items-center gap-6">
          <p className="text-zinc-600 text-[10px] font-bold uppercase tracking-[0.2em]">
            © {new Date().getFullYear()} OppsEvo. A evolução do barbeiro.
          </p>
          <div className="flex gap-8">
            <span className="text-zinc-600 text-[10px] font-bold uppercase tracking-[0.2em] hover:text-white cursor-pointer transition-colors">Instagram</span>
            <span className="text-zinc-600 text-[10px] font-bold uppercase tracking-[0.2em] hover:text-white cursor-pointer transition-colors">YouTube</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
