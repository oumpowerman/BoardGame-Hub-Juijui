import React from 'react';
import { AuthRimMood } from './three3d/authRimCharacterModels';

export const AuthPastelBackdrop: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* Warm Pastel Peach-Coral Top-Left Glow */}
      <div
        className="absolute -top-[8%] -left-[8%] w-[56vw] h-[56vw] max-w-[620px] max-h-[620px] rounded-full blur-3xl opacity-60"
        style={{
          background:
            'radial-gradient(circle, rgba(251,146,60,0.26) 0%, rgba(251,113,133,0.22) 48%, rgba(255,251,242,0) 76%)',
        }}
      />

      {/* Pastel Mint-Sky Top-Right Glow */}
      <div
        className="absolute top-[5%] -right-[6%] w-[54vw] h-[54vw] max-w-[600px] max-h-[600px] rounded-full blur-3xl opacity-58"
        style={{
          background:
            'radial-gradient(circle, rgba(52,211,153,0.24) 0%, rgba(56,189,248,0.20) 50%, rgba(255,251,242,0) 78%)',
        }}
      />

      {/* Pastel Lavender-Blush Lower-Center Glow */}
      <div
        className="absolute -bottom-[10%] left-[15%] w-[64vw] h-[48vw] max-w-[740px] max-h-[540px] rounded-full blur-3xl opacity-58"
        style={{
          background:
            'radial-gradient(circle, rgba(167,139,250,0.26) 0%, rgba(244,114,182,0.20) 52%, rgba(255,251,242,0) 78%)',
        }}
      />

      {/* Subtle Tabletop Dot Grid Texture matching Landing Page */}
      <div
        className="absolute inset-0 opacity-[0.18]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(180, 83, 9, 0.22) 1px, transparent 1px)',
          backgroundSize: '26px 26px',
        }}
      />
    </div>
  );
};

const RIM_GRADIENT_BY_MOOD: Record<AuthRimMood, string> = {
  pastel:
    'linear-gradient(130deg, rgba(253,186,116,0.82) 0%, rgba(249,168,212,0.78) 36%, rgba(167,243,208,0.82) 70%, rgba(196,181,253,0.84) 100%)',
  focus:
    'linear-gradient(130deg, rgba(245,158,11,0.88) 0%, rgba(251,113,133,0.84) 38%, rgba(52,211,153,0.86) 72%, rgba(167,139,250,0.88) 100%)',
  error:
    'linear-gradient(130deg, rgba(251,113,133,0.92) 0%, rgba(244,63,94,0.88) 50%, rgba(253,186,116,0.9) 100%)',
  success:
    'linear-gradient(130deg, rgba(52,211,153,0.9) 0%, rgba(16,185,129,0.88) 52%, rgba(251,191,36,0.88) 100%)',
};

const RIM_SHADOW_BY_MOOD: Record<AuthRimMood, string> = {
  pastel:
    '0 20px 48px -18px rgba(120, 53, 15, 0.12), 0 6px 24px -8px rgba(244, 114, 182, 0.14)',
  focus:
    '0 22px 54px -16px rgba(180, 83, 9, 0.16), 0 6px 28px -6px rgba(167, 139, 250, 0.20)',
  error:
    '0 20px 46px -14px rgba(225, 29, 72, 0.18), 0 6px 24px -6px rgba(251, 113, 133, 0.24)',
  success:
    '0 22px 48px -14px rgba(16, 185, 129, 0.18), 0 6px 26px -6px rgba(52, 211, 153, 0.22)',
};

export interface PastelLuminousCardWrapperProps {
  rimMood: AuthRimMood;
  children: React.ReactNode;
}

export const PastelLuminousCardWrapper: React.FC<
  PastelLuminousCardWrapperProps
> = ({ rimMood, children }) => {
  return (
    <div
      className="relative rounded-[22px] sm:rounded-[28px] p-[1.5px] transition-shadow duration-200"
      style={{
        background: RIM_GRADIENT_BY_MOOD[rimMood],
        boxShadow: RIM_SHADOW_BY_MOOD[rimMood],
      }}
    >
      {/* Delicate pearl highlight along the top walking rim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-[0.5px] inset-x-10 h-[2px] rounded-full opacity-95"
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.95) 50%, rgba(255,255,255,0) 100%)',
        }}
      />
      <div className="relative bg-[#FFFDFB]/95 ring-1 ring-inset ring-white/80 rounded-[20.5px] sm:rounded-[26.5px] px-5 py-5 sm:p-8">
        {children}
      </div>
    </div>
  );
};
