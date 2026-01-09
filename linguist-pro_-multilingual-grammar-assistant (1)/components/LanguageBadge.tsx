
import React from 'react';

interface LanguageBadgeProps {
  label: string;
  color: string;
  glow?: string;
}

const LanguageBadge: React.FC<LanguageBadgeProps> = ({ label, color, glow }) => {
  return (
    <span className={`${color} ${glow} px-4 py-2 rounded-full shadow-[0_0_15px_-3px_rgba(0,0,0,0.1)] text-[10px] font-black uppercase tracking-[0.15em] text-white border border-white/20 backdrop-blur-md transition-all duration-300 hover:scale-105 active:scale-95 cursor-default inline-flex items-center justify-center min-w-[90px] shadow-2xl`}>
      {label}
    </span>
  );
};

export default LanguageBadge;
