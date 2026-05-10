
import React, { useState, useEffect } from 'react';
import { 
  ArrowLeft, Users, Fuel, Settings, ShieldCheck, 
  MapPin, CheckCircle2, Star, Calendar, Info, Zap, Cog, Sparkles, CreditCard, Disc, BrainCircuit, Bot
} from 'lucide-react';
import { Car, City } from '../types';
import { api } from '../services/api';
import { askGemini } from '../services/geminiService';

interface CarDetailsProps {
  car: Car;
  pickupCity?: City;
  onBack: () => void;
  onBook: (dynamicPrice: number | null) => void;
}

const CarAdvisor = ({ car }: { car: Car }) => {
  const [advice, setAdvice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const getAdvice = async () => {
    setLoading(true);
    try {
      const response = await askGemini(`Give me a short, helpful tip or advice about renting a ${car.name} for a trip. Keep it under 50 words.`);
      setAdvice(response);
    } catch (error) {
      setAdvice("Sorry, I couldn't get advice right now.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="neural-card p-8 rounded-[2.5rem] bg-[var(--surface-elevated)] border border-[var(--glass-border)] mt-12">
      <div className="flex items-center gap-4 mb-6">
        <Bot className="text-amber-500" size={24} />
        <h4 className="text-xs font-black text-[var(--text-primary)] uppercase tracking-[0.4em]">Gemini Car Advisor</h4>
      </div>
      {advice ? (
        <p className="text-sm text-[var(--text-secondary)] leading-relaxed">{advice}</p>
      ) : (
        <button 
          onClick={getAdvice}
          disabled={loading}
          className="text-xs font-black text-amber-500 uppercase tracking-widest hover:text-amber-400 transition-colors"
        >
          {loading ? 'Thinking...' : 'Get Advice'}
        </button>
      )}
    </div>
  );
};

const CarDetails: React.FC<CarDetailsProps> = ({ car, pickupCity, onBack, onBook }) => {
  const [scrolled, setScrolled] = useState(false);
  const [dynamicPrice, setDynamicPrice] = useState<number | null>(null);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          setScrolled(window.scrollY > 40);
          ticking = false;
        });
        ticking = true;
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Fetch dynamic price using AI microservice logic
    const fetchPrice = async () => {
      // Simulate demand based on car type
      const demand = car.type === 'SUV' ? 80 : 40;
      const isWeekend = new Date().getDay() === 0 || new Date().getDay() === 6;
      const availability = 10; // Mock availability
      const price = await api.getDynamicPrice(demand, isWeekend, availability);
      setDynamicPrice(price);
    };
    fetchPrice();
  }, [car]);

  // Dynamic Sub-header positioning
  const subHeaderTop = scrolled ? 'top-32 md:top-28' : 'top-40 md:top-44';

  return (
    <div className="min-h-screen bg-transparent pb-32">
      {/* Sticky Sub-header */}
      <div className={`backdrop-blur-xl bg-[var(--bg-deep)]/90 border-b border-[var(--glass-border)] py-5 md:py-6 fixed ${subHeaderTop} left-0 right-0 z-40 transition-all duration-500 shadow-lg`}>
        <div className="max-w-7xl mx-auto px-6 flex justify-between items-center">
          <button 
            onClick={onBack}
            className="flex items-center text-[var(--text-secondary)] font-black text-xs md:text-sm uppercase tracking-[0.3em] hover:text-amber-500 transition-all group"
          >
            <ArrowLeft className="mr-3 group-hover:-translate-x-1 transition-transform" size={20} /> BACK
          </button>
          <div className="flex items-center gap-3">
             <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
             <span className="text-[10px] md:text-xs font-black text-[var(--text-primary)] uppercase tracking-widest hidden sm:inline">UNIT ACTIVE IN {pickupCity || 'ALL HUBS'}</span>
             <span className="text-xs font-black text-[var(--text-primary)] uppercase tracking-widest sm:hidden">READY</span>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-6 pt-56 md:pt-64">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-16">
          
          {/* Visual Showcase */}
          <div className="lg:col-span-7 space-y-10">
            <div className="neural-card rounded-[3rem] overflow-hidden group relative shadow-2xl">
              <img 
                src={car.image} 
                alt={car.name} 
                className="w-full h-auto object-cover opacity-90 group-hover:scale-105 transition-transform duration-1000 will-change-transform"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black via-transparent to-transparent opacity-60"></div>
              <div className="absolute bottom-10 left-10">
                <span className="bg-amber-500 text-black px-8 py-3 rounded-full font-black text-xs uppercase tracking-widest shadow-2xl border border-amber-400">
                  {car.brand} EXCLUSIVE
                </span>
              </div>
            </div>

            <div className="h-px w-full bg-[var(--glass-border)] my-8"></div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
              <div className="neural-card p-10 rounded-[2.5rem] bg-[var(--surface-elevated)]">
                <h4 className="text-xs font-black text-amber-500 uppercase tracking-[0.4em] mb-6">Security Rating</h4>
                <div className="flex items-center gap-5">
                  <ShieldCheck size={40} className="text-emerald-500" />
                  <div>
                    <p className="text-3xl font-black text-[var(--text-primary)]">LEVEL 5</p>
                    <p className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-widest mt-1">Fully Insured & Verified</p>
                  </div>
                </div>
              </div>
              <div className="neural-card p-10 rounded-[2.5rem] bg-[var(--surface-elevated)]">
                <h4 className="text-xs font-black text-violet-400 uppercase tracking-[0.4em] mb-6">Security Deposit</h4>
                <div className="flex items-center gap-5">
                  <CreditCard size={40} className="text-amber-500" />
                  <div>
                    <p className="text-3xl font-black text-[var(--text-primary)]">₹{car.securityDeposit}</p>
                    <p className="text-[10px] text-[var(--text-secondary)] font-bold uppercase tracking-widest mt-1">Refundable Deposit</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Configuration & Controls */}
          <div className="lg:col-span-5 space-y-12">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <Sparkles size={20} className="text-cyan-400" />
                <span className="text-xs font-black text-cyan-400 uppercase tracking-[0.5em]">System Identification</span>
              </div>
              <h1 className="text-5xl md:text-7xl font-heading text-[var(--text-primary)] tracking-tighter leading-none mb-6 uppercase drop-shadow-lg">{car.name}</h1>
              <p className="text-[var(--text-secondary)] font-medium text-lg md:text-xl leading-relaxed mb-10">
                The pinnacle of engineering for Chhattisgarh roads. A masterclass in comfort and performance, ready for your deployment.
              </p>
            </div>

            <div className="h-px w-full bg-[var(--glass-border)]"></div>

            <div className="space-y-8">
              <h3 className="text-xs font-black text-[var(--text-tertiary)] uppercase tracking-[0.4em]">Unit Specifications</h3>
              <div className="grid grid-cols-2 gap-5">
                {[
                  { icon: <Users size={22} />, label: 'Seating Capacity', val: `${car.seats} Person` },
                  { icon: <Zap size={22} />, label: 'Energy Source', val: car.fuel },
                  { icon: <Disc size={22} />, label: 'Transmission', val: car.transmission },
                  { icon: <Settings size={22} />, label: 'Unit Class', val: car.type }
                ].map((item, i) => (
                  <div key={i} className="flex items-center gap-5 p-6 neural-card rounded-3xl bg-[var(--surface-elevated)]">
                    <div className="text-amber-500">{item.icon}</div>
                    <div>
                      <p className="text-[10px] font-black text-[var(--text-secondary)] uppercase tracking-widest mb-1">{item.label}</p>
                      <p className="text-base font-bold text-[var(--text-primary)]">{item.val}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="h-px w-full bg-[var(--glass-border)]"></div>

            <div className="space-y-8">
              <h3 className="text-xs font-black text-[var(--text-tertiary)] uppercase tracking-[0.4em]">Included Features</h3>
              <div className="flex flex-wrap gap-4">
                {car.features.map((feature, i) => (
                  <span key={i} className="flex items-center gap-3 bg-[var(--surface-elevated)] border border-[var(--glass-border)] px-5 py-3 rounded-2xl text-xs font-bold text-[var(--text-secondary)] tracking-wide uppercase shadow-sm">
                    <CheckCircle2 size={16} className="text-emerald-500" /> {feature}
                  </span>
                ))}
              </div>
            </div>

            <CarAdvisor car={car} />

            <div className="pt-12 border-t border-[var(--glass-border)] flex flex-col sm:flex-row items-center justify-between gap-10">
              <div>
                <p className="text-[10px] font-black text-[var(--text-tertiary)] uppercase tracking-[0.4em] mb-2">Operational Cost</p>
                <div className="flex items-baseline gap-2">
                   <span className="text-5xl font-black text-[var(--text-primary)]">₹{dynamicPrice ? dynamicPrice : car.pricePerDay}</span>
                   <span className="text-sm font-black text-[var(--text-secondary)] tracking-widest">/ 24H</span>
                </div>
                {dynamicPrice && (
                  <p className="text-[10px] text-amber-500 font-bold uppercase tracking-widest mt-2 flex items-center gap-1">
                    <BrainCircuit size={12} /> AI Dynamic Pricing Active
                  </p>
                )}
              </div>
              <button 
                onClick={() => onBook(dynamicPrice)}
                className="neural-button w-full sm:w-auto px-16 py-6 !rounded-[2rem] text-xs shadow-[0_20px_50px_rgba(139,92,246,0.3)]"
              >
                BOOK THIS UNIT
              </button>
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default CarDetails;
