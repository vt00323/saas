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
    <div className="min-h-screen bg-background selection:bg-foreground selection:text-background">
      <CursorTrail />
      <Navbar />
      <main>
        <HeroSection />
        
        {/* Simplified Logo Cloud for realism */}
        <div className="py-12 border-y border-border/50 bg-secondary/20">
          <div className="max-w-7xl mx-auto px-6 overflow-hidden">
            <div className="flex flex-wrap justify-center items-center gap-12 md:gap-24 opacity-40 grayscale hover:grayscale-0 transition-all duration-700">
              {["VOGUE", "ELITE", "GOLDEN", "MASTER", "URBAN"].map((name) => (
                <span key={name} className="text-xl font-black tracking-tighter italic">{name} BARBER</span>
              ))}
            </div>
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
