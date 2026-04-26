import Navbar from "@/components/Navbar";
import HeroSection from "@/components/HeroSection";
import TestimonialsSection from "@/components/TestimonialsSection";
import FeaturesSection from "@/components/FeaturesSection";
import HowItWorksSection from "@/components/HowItWorksSection";
import PlansSection from "@/components/PlansSection";
import FAQSection from "@/components/FAQSection";
import CTASection from "@/components/CTASection";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";
import CursorTrail from "@/components/CursorTrail";

const Index = () => {
  return (
    <div className="min-h-screen bg-[#030303] selection:bg-primary selection:text-black">
      <CursorTrail />
      <Navbar />
      <main>
        <HeroSection />
        
        {/* Social Proof Section - Moved up */}
        <div className="bg-[#050505] py-12 border-y border-white/5">
          <div className="max-w-7xl mx-auto px-4 flex flex-wrap justify-center items-center gap-8 md:gap-16 opacity-30 grayscale hover:grayscale-0 transition-all duration-500">
            <span className="text-xl md:text-2xl font-black italic tracking-tighter">VOGUE BARBER</span>
            <span className="text-xl md:text-2xl font-black italic tracking-tighter">ELITE CUTS</span>
            <span className="text-xl md:text-2xl font-black italic tracking-tighter">GOLDEN SCISSORS</span>
            <span className="text-xl md:text-2xl font-black italic tracking-tighter">MASTER BARBERS</span>
            <span className="text-xl md:text-2xl font-black italic tracking-tighter">URBAN STYLE</span>
          </div>
        </div>

        <HowItWorksSection />
        <FeaturesSection />
        <TestimonialsSection />
        <PlansSection />
        <FAQSection />
        <CTASection />
      </main>
      <Footer />
      <WhatsAppButton />
    </div>
  );
};

export default Index;
