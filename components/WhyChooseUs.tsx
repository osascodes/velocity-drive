import React from 'react';
import { ShieldCheck, Zap, Headphones, Sparkles, Key, DollarSign } from 'lucide-react';

export const WhyChooseUs: React.FC = () => {
  const perks = [
    {
      icon: <Sparkles className="w-5 h-5 text-emerald-400" />,
      title: '120-Point Concierge Inspection',
      desc: 'Every exotic and electric vehicle undergoes mechanical, battery, tire, and detailing verification before handover.',
    },
    {
      icon: <DollarSign className="w-5 h-5 text-emerald-400" />,
      title: 'Transparent USD Pricing',
      desc: 'Daily rates, protection tiers, optional extras, and taxes are itemized clearly before you authorize any reservation.',
    },
    {
      icon: <Key className="w-5 h-5 text-emerald-400" />,
      title: 'White-Glove Doorstep Delivery',
      desc: 'Collect at our flagship metropolitan hubs or request private delivery to your hotel, residence, or aviation terminal.',
    },
    {
      icon: <ShieldCheck className="w-5 h-5 text-emerald-400" />,
      title: 'Zero-Excess Protection Options',
      desc: 'Choose between Basic included coverage, Standard protection, or Premium Zero-Excess coverage for complete peace of mind.',
    },
    {
      icon: <Zap className="w-5 h-5 text-emerald-400" />,
      title: 'Hybrid Approval Protection',
      desc: 'Eligible trips confirm immediately while flagship exotics and custom deliveries receive rapid concierge review.',
    },
    {
      icon: <Headphones className="w-5 h-5 text-emerald-400" />,
      title: '24/7 US Concierge Support',
      desc: 'Dedicated roadside assistance and route support across Beverly Hills, San Francisco, Miami, New York, and partner hubs.',
    },
  ];

  return (
    <section
      id="why-us"
      className="py-20 sm:py-24 bg-obsidian-900 border-t border-white/10"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-14">
          <span className="text-[11px] uppercase font-mono tracking-[0.22em] text-emerald-400 font-bold block mb-2">
            THE VELOCITY STANDARD
          </span>
          <h2 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">
            Designed Around Discerning Drivers
          </h2>
          <p className="text-sm sm:text-base text-zinc-400 mt-4 leading-relaxed">
            Built for automotive purists and executive travelers who expect immaculate hardware and seamless logistics.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {perks.map((p, idx) => (
            <div
              key={idx}
              className="p-7 rounded-2xl bg-obsidian-850 border border-white/10 hover:border-emerald-500/40 transition-all duration-300 group"
            >
              <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mb-5 group-hover:bg-emerald-500/15 transition-colors">
                {p.icon}
              </div>
              <h3 className="text-base font-bold text-white mb-2 group-hover:text-emerald-300 transition-colors">
                {p.title}
              </h3>
              <p className="text-xs sm:text-sm text-zinc-400 leading-relaxed">{p.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
