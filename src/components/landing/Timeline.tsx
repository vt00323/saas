import { motion } from "framer-motion";

const steps = [
  {
    number: "01",
    title: "Crie sua conta",
    description: "Em menos de 2 minutos você configura o perfil da sua barbearia e os serviços que oferece."
  },
  {
    number: "02",
    title: "Divulgue seu link",
    description: "Coloque seu link exclusivo na bio do Instagram e no status do WhatsApp para seus clientes."
  },
  {
    number: "03",
    title: "Gerencie com facilidade",
    description: "Acompanhe sua agenda lotar e receba notificações em tempo real. Gestão no seu bolso."
  }
];

const Timeline = () => {
  return (
    <section className="py-24 bg-background relative overflow-hidden">
      <div className="container mx-auto px-6">
        <div className="grid lg:grid-cols-2 gap-20 items-center">
          <div>
            <h2 className="text-4xl md:text-5xl font-black tracking-tight mb-8">
              Sua barbearia no <span className="text-primary">piloto automático.</span>
            </h2>
            <div className="space-y-12">
              {steps.map((step, index) => (
                <motion.div 
                  key={index}
                  initial={{ opacity: 0, x: -20 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: index * 0.2 }}
                  className="flex gap-6"
                >
                  <div className="text-6xl font-black text-primary/10 select-none">
                    {step.number}
                  </div>
                  <div>
                    <h3 className="text-xl font-bold mb-2">{step.title}</h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {step.description}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
          
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            className="relative"
          >
            <div className="absolute inset-0 bg-primary/20 blur-[120px] rounded-full" />
            <div className="relative aspect-square rounded-[3rem] overflow-hidden border border-white/10 shadow-2xl">
              <img 
                src="https://images.unsplash.com/photo-1585747860715-2ba37e788b70?auto=format&fit=crop&q=80&w=2074" 
                alt="Process" 
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent" />
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Timeline;