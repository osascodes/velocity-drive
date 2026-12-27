import React from 'react';
import { CalendarCheck, ShieldCheck, KeyRound } from 'lucide-react';

export const HowItWorks: React.FC = () => {
  const steps = [
    {
      number: '01',
      icon: <CalendarCheck className="w-5 h-5 text-emerald-800" />,
      title: 'Select Your Hub & Schedule',
      desc: 'Choose from 8 curated US metropolitan hubs and verified travel dates. Our availability engine checks live fleet status and maintenance schedules instantly.',
    },
    {
      number: '02',
      icon: <ShieldCheck className="w-5 h-5 text-emerald-800" />,
      title: 'Instant or Concierge Approval',
      desc: 'Standard reservations receive immediate booking confirmation. Flagship exotics, extended journeys, and doorstep deliveries route directly to concierge verification.',
    },
    {
      number: '03',
      icon: <KeyRound className="w-5 h-5 text-emerald-800" />,
      title: 'Hub Handover or Doorstep Delivery',
      desc: 'Collect your 120-point inspected vehicle at our private lounge or arrange white-glove concierge delivery directly to your residence, hotel, or FBO.',
    },
  ];

  return (
    <section
      id="how-it-works"
      className="py-20 sm:py-24 bg-alabaster-100 text-obsidian-950 border-y border-alabaster-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-14">
          <div className="max-w-2xl">
            <span className="text-[11px] font-mono uppercase tracking-[0.22em] text-emerald-800 font-bold block mb-2">
              THE VELOCITY PROCESS
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-obsidian-950">
              Effortless from Reservation to Ignition
            </h2>
          </div>
          <p className="text-sm sm:text-base text-zinc-600 max-w-md leading-relaxed">
            Transparent US pricing, verified availability protection, and dedicated concierge coordination at every milestone.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {steps.map((step) => (
            <div
              key={step.number}
              className="bg-white border border-alabaster-200 rounded-2xl p-7 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-6">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-200 flex items-center justify-center">
                    {step.icon}
                  </div>
                  <span className="font-mono text-xs font-bold tracking-widest text-emerald-800/70">
                    STEP {step.number}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-obsidian-950 mb-2.5">
                  {step.title}
                </h3>
                <p className="text-sm text-zinc-600 leading-relaxed">{step.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
