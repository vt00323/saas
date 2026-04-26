import { motion } from "framer-motion";

const HeroMockups = () => {
  return (
    <div className="relative w-full max-w-[600px] mx-auto perspective-1000">
      <motion.div
        initial={{ rotateY: 10, rotateX: 5, rotateZ: -1 }}
        animate={{ rotateY: -1, rotateX: 2, rotateZ: -0.5 }}
        transition={{ 
          duration: 4, 
          repeat: Infinity, 
          repeatType: "reverse", 
          ease: "easeInOut" 
        }}
        className="relative z-10 rounded-2xl overflow-hidden border border-white/10 shadow-[0_50px_100px_-20px_rgba(15,23,42,0.3)] bg-card"
      >
        <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none" />
        <img 
          src="https://pub-bb2e103a32db4e198524a2e9ed8f35b4.r2.dev/4ad3ce9e-329e-4043-b7fe-35c18588a488/id-preview-d611320e--0c6fc4ea-cbc7-4a59-8713-eb99f526af7e.lovable.app-1775647309822.png" 
          alt="OppsEvo Dashboard"
          className="w-full h-auto"
        />
      </motion.div>
      
      {/* Decorative background elements for depth */}
      <div className="absolute -top-10 -right-10 w-40 h-40 bg-primary/20 blur-3xl rounded-full" />
      <div className="absolute -bottom-10 -left-10 w-40 h-40 bg-blue-500/10 blur-3xl rounded-full" />
    </div>
  );
};

export default HeroMockups;