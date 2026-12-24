import { motion } from "framer-motion";
import AdminDemoPanel from "@/components/AdminDemoPanel";

const ProductShowcase = () => (
  <section id="produto" className="py-20 sm:py-28 px-5 sm:px-8 border-t border-border">
    <div className="max-w-7xl mx-auto">
      <div className="grid lg:grid-cols-12 gap-8 mb-10 sm:mb-12 items-end">
        <div className="lg:col-span-7">
          <p className="font-mono text-xs tracking-[0.2em] uppercase text-primary mb-4">04 · Produto</p>
          <h2 className="font-display text-3xl sm:text-4xl md:text-5xl leading-[1.05] tracking-tight">Explore o seu próximo painel.</h2>
        </div>
        <p className="lg:col-span-5 text-base text-muted-foreground leading-relaxed">
          Navegue pela agenda, acompanhe o financeiro e veja as comandas no visual do sistema. Todos os dados abaixo são fictícios.
        </p>
      </div>
      <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-60px" }} transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }} className="w-full min-w-0">
        <AdminDemoPanel initialView="agenda" />
      </motion.div>
    </div>
  </section>
);

export default ProductShowcase;
