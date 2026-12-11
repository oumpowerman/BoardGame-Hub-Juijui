import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, Dices } from 'lucide-react';
import {
  motion,
  useReducedMotion,
  useScroll,
  useTransform,
} from 'motion/react';
import heroBoardgameCafeImg from '../../assets/images/hero_boardgame_cafe_1796630668622.webp';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import { CommercialConfigDoc } from '../../firebase/commercialService';
import { getEffectivePackageTiers } from '../../utils/packageEntitlement';
import { LandingGamesGallery } from './LandingGamesGallery';
import { LandingPricingSection } from './LandingPricingSection';
import type { PaidPackageTierId } from './LandingPurchaseModal';
import { LandingFaqSection } from './LandingFaqSection';
import { BrandWordmark } from '../common/BrandWordmark';

const LazyLandingPurchaseModal = lazy(() =>
  import('./LandingPurchaseModal').then((mod) => ({
    default: mod.LandingPurchaseModal,
  }))
);
import { LandingHowToPlayShowcase } from './LandingHowToPlayShowcase';
import { LandingRetroBackground } from './LandingRetroBackground';
import { HeroTabletop3DShowcase } from './hero3d/HeroTabletop3DShowcase';
import {
  CountUpNumber,
  LANDING_EASE,
  ScrollProgressBar,
  ScrollReveal,
} from './LandingMotionPrimitives';

interface LandingPageScreenProps {
  config: CommercialConfigDoc;
  onEnterAuth: () => void;
  onSubmitCouponAndLogin: (couponCode: string) => void;
}

const TOTAL_GAMES = PLAYABLE_GAME_SLUGS.length;

const NAV_ITEMS = [
  { id: 'how-it-works', label: 'วิธีเริ่มเล่น' },
  { id: 'games', label: `${TOTAL_GAMES} บอร์ดเกม` },
  { id: 'pricing', label: 'แพ็กเกจราคา' },
  { id: 'faq', label: 'คำถามที่พบบ่อย' },
] as const;

const HOW_IT_WORKS_STEPS = [
  {
    num: '01.',
    title: 'เลือกเกมและเปิดโต๊ะ',
    body: `เลือกจากคลัง ${TOTAL_GAMES} บอร์ดเกมภาษาไทย พร้อมระบบสุ่มบทบาทลับ เสียงพากย์ GM และกระดานกลางสำหรับจอ iPad`,
  },
  {
    num: '02.',
    title: 'แชร์รหัสห้อง 4 หลักหรือสแกน QR',
    body: 'เพื่อนหยิบมือถือเข้าเว็บแล้วกรอกรหัสเข้าโต๊ะได้ทันทีใน 10 วินาที ไม่ต้องโหลดแอป ไม่ต้องเตรียมการ์ดจริง',
  },
  {
    num: '03.',
    title: 'โฮสต์ปลดล็อก เพื่อนร่วมโต๊ะเล่นฟรีทุกคน',
    body: 'เพียงโฮสต์ 1 คนถือแพ็กเกจ Pro, Ultra หรือ Enterprise เพื่อนทั้งโต๊ะร่วมเล่นเกมที่ปลดล็อกได้ฟรีทันที',
  },
];

export const LandingPageScreen: React.FC<LandingPageScreenProps> = ({
  config,
  onEnterAuth,
  onSubmitCouponAndLogin,
}) => {
  const [purchaseModalOpen, setPurchaseModalOpen] = useState(false);
  const [selectedPaidTier, setSelectedPaidTier] =
    useState<PaidPackageTierId>('ultra');
  const [activeNavSection, setActiveNavSection] = useState<string>('');
  const effectiveTiers = getEffectivePackageTiers(config);
  const maxSupportedSeats = Math.max(
    20,
    ...effectiveTiers.map((t) => Number(t.maxSeats) || 0)
  );

  const prefersReducedMotion = useReducedMotion();
  const heroSectionRef = useRef<HTMLElement | null>(null);
  const clickLockUntilRef = useRef<number>(0);
  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroSectionRef,
    offset: ['start start', 'end start'],
  });
  const heroImageY = useTransform(heroScrollProgress, [0, 1], [0, 32]);
  const heroImageScale = useTransform(heroScrollProgress, [0, 1], [1.02, 1.09]);

  // Deterministic header-anchored scroll-spy matching exact DOM section order
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const sectionIds = NAV_ITEMS.map((item) => item.id);
    let rafId = 0;

    const evaluateActiveSection = () => {
      rafId = 0;
      if (performance.now() < clickLockUntilRef.current) return;

      const elements = sectionIds
        .map((id) => ({ id, el: document.getElementById(id) }))
        .filter(
          (entry): entry is { id: (typeof NAV_ITEMS)[number]['id']; el: HTMLElement } =>
            Boolean(entry.el)
        );

      if (elements.length === 0) return;

      const activationY = Math.min(180, Math.max(96, window.innerHeight * 0.22));
      const firstRect = elements[0].el.getBoundingClientRect();

      // Clear active highlight when scrolled back up into the Hero section
      if (firstRect.top > activationY + 24) {
        setActiveNavSection((prev) => (prev === '' ? prev : ''));
        return;
      }

      // Ensure final section (FAQ) activates when scrolled to the bottom of the page
      const docBottom = document.documentElement.scrollHeight;
      if (window.scrollY + window.innerHeight >= docBottom - 40) {
        const lastId = elements[elements.length - 1].id;
        setActiveNavSection((prev) => (prev === lastId ? prev : lastId));
        return;
      }

      let currentId: string = elements[0].id;
      for (const { id, el } of elements) {
        if (el.getBoundingClientRect().top <= activationY) {
          currentId = id;
        } else {
          break;
        }
      }

      setActiveNavSection((prev) => (prev === currentId ? prev : currentId));
    };

    const scheduleEvaluate = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(evaluateActiveSection);
    };

    evaluateActiveSection();
    window.addEventListener('scroll', scheduleEvaluate, { passive: true });
    window.addEventListener('resize', scheduleEvaluate, { passive: true });

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleEvaluate);
      window.removeEventListener('resize', scheduleEvaluate);
    };
  }, []);

  const handleScrollToTop = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    clickLockUntilRef.current = performance.now() + 750;
    setActiveNavSection('');
    window.scrollTo({
      top: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleNavAnchorClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    sectionId: string
  ) => {
    const target = document.getElementById(sectionId);
    if (!target) return;
    e.preventDefault();
    clickLockUntilRef.current = performance.now() + 750;
    setActiveNavSection(sectionId);
    const top = target.getBoundingClientRect().top + window.scrollY - 68;
    window.scrollTo({
      top: Math.max(0, top),
      behavior: prefersReducedMotion ? 'auto' : 'smooth',
    });
  };

  const handleOpenPaidTier = (tierId: PaidPackageTierId) => {
    setSelectedPaidTier(tierId);
    setPurchaseModalOpen(true);
  };

  const handleCouponSubmit = (code: string) => {
    setPurchaseModalOpen(false);
    onSubmitCouponAndLogin(code);
  };

  const handleStartFreeFromModal = () => {
    setPurchaseModalOpen(false);
    onEnterAuth();
  };

  return (
    <div className="relative min-h-screen flex flex-col bg-[#FFFBF2] text-slate-900 selection:bg-amber-200 selection:text-slate-900">
      {/* Interactive Full-Page Retro Arcade & Tabletop SVG Floating Background */}
      <LandingRetroBackground />

      {/* Strict 3-Zone Sticky Top Navigation Bar + Hairline Scroll Progress Bar */}
      <header className="sticky top-0 z-40 relative bg-[#FDFBF7]/90 backdrop-blur-md border-b border-stone-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-element Brand Mark */}
          <a
            href="#top-landing"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-2.5 shrink-0 whitespace-nowrap"
          >
            <span className="w-8 h-8 rounded-lg bg-amber-800 text-white flex items-center justify-center">
              <Dices className="w-4 h-4" />
            </span>
            <BrandWordmark className="text-lg tracking-tight" />
          </a>

          {/* Zone 2: 4 Single-line Anchor Links */}
          <nav
            aria-label="เมนูหลัก"
            className="hidden md:flex items-center gap-7 text-sm font-semibold text-stone-600"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeNavSection === item.id;
              return (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  onClick={(e) => handleNavAnchorClick(e, item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-amber-900'
                      : 'text-stone-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <motion.span
                      layoutId="landing-active-nav-underline"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.25, ease: LANDING_EASE }
                      }
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] bg-amber-800 rounded-full"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Action */}
          <button
            type="button"
            onClick={onEnterAuth}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            เข้าสู่ระบบ
          </button>
        </div>

        {/* Hairline Scroll Progress Bar docked along header bottom edge */}
        <ScrollProgressBar />
      </header>

      <main id="top-landing" className="relative z-10 flex-1 pointer-events-none">
        {/* Asymmetric 2-Column Hero Split */}
        <section
          ref={heroSectionRef}
          className="py-12 sm:py-16 lg:py-20 overflow-x-clip"
        >
          <div className="max-w-7xl mx-auto px-2.5 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-12 items-stretch">
              {/* Left Copy & Conversion Column with Luminous Frosted-Fade Surface */}
              <div className="pointer-events-auto lg:col-span-6 flex flex-col justify-between px-4 py-5 sm:p-8 rounded-3xl bg-[#FDFBF7]/92 backdrop-blur-md border border-white/90 shadow-[0_0_64px_20px_rgba(255,252,245,0.92)]">
                <div>
                  <ScrollReveal delay={0} yOffset={16} amount={0.1}>
                    <p className="text-[11px] sm:text-xs font-mono uppercase tracking-[0.12em] text-amber-800 font-semibold mb-3 sm:mb-4">
                      Thai Party Board Games · Browser &amp; iPad Tabletop
                    </p>
                    <h1
                      className="w-full text-[clamp(1.5rem,4.55vw,2.85rem)] font-extrabold text-slate-900 leading-[1.16] tracking-tight"
                      style={{ textWrap: 'balance' }}
                    >
                      รวมโต๊ะบอร์ดเกมคาเฟ่ ไว้ในมือถือและ iPad แก๊งเพื่อน
                    </h1>
                  </ScrollReveal>

                  {/* Interactive 3D Tabletop Props Morphing Into "Boardgame ฮับ" Smartphone */}
                  <HeroTabletop3DShowcase />

                  <ScrollReveal delay={0.08} yOffset={16} amount={0.1}>
                    <p className="mt-4 text-base sm:text-lg text-stone-600 leading-relaxed max-w-xl">
                      รวม {TOTAL_GAMES} ปาร์ตี้บอร์ดเกมภาษาไทยครบทั้งสายบลัฟ สืบสวน และหักเหลี่ยม
                      เปิดห้องด้วยรหัส 4 หลักแล้วเล่นพร้อมกันได้ทันที — โฮสต์ปลดล็อกคนเดียว เพื่อนร่วมโต๊ะเล่นฟรีทุกคน
                    </p>
                  </ScrollReveal>

                  {/* Primary CTA + Secondary Text Anchor */}
                  <ScrollReveal delay={0.15} yOffset={14} amount={0.1}>
                    <div className="mt-8 flex flex-wrap items-center gap-5">
                      <button
                        type="button"
                        onClick={onEnterAuth}
                        className="px-6 py-3.5 rounded-xl bg-amber-800 hover:bg-amber-900 text-white text-sm sm:text-base font-bold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        เริ่มเล่นฟรี (Plus 4 ที่นั่ง)
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <a
                        href="#pricing"
                        className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-800 hover:text-amber-900 transition-colors whitespace-nowrap"
                      >
                        ดูตารางเทียบราคา {effectiveTiers.length} แพ็กเกจ
                        <ArrowDown className="w-4 h-4" />
                      </a>
                    </div>
                  </ScrollReveal>
                </div>

                {/* 3-Column Quantitative Proof Strip with Repeatable Count-Up */}
                <ScrollReveal delay={0.22} yOffset={16} amount={0.2}>
                  <dl className="mt-10 pt-7 border-t border-stone-200 grid grid-cols-3 gap-4 sm:gap-6">
                    <div>
                      <dt className="text-xs font-medium text-stone-500">
                        คลังเกมภาษาไทย
                      </dt>
                      <dd className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-900">
                        <CountUpNumber
                          to={TOTAL_GAMES}
                          suffix=" เกม"
                          durationMs={780}
                        />
                      </dd>
                    </div>
                    <div className="border-l border-stone-200 pl-4 sm:pl-6">
                      <dt className="text-xs font-medium text-stone-500">
                        รองรับสูงสุดต่อห้อง
                      </dt>
                      <dd className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-slate-900">
                        <CountUpNumber
                          to={maxSupportedSeats}
                          suffix=" คน"
                          durationMs={860}
                          delayMs={80}
                        />
                      </dd>
                    </div>
                    <div className="border-l border-stone-200 pl-4 sm:pl-6">
                      <dt className="text-xs font-medium text-stone-500">
                        แอปที่ต้องติดตั้ง
                      </dt>
                      <dd className="mt-1 text-2xl sm:text-3xl font-extrabold font-mono tabular-nums text-amber-800">
                        <CountUpNumber
                          from={5}
                          to={0}
                          suffix=" แอป"
                          durationMs={700}
                          delayMs={150}
                        />
                      </dd>
                    </div>
                  </dl>
                </ScrollReveal>
              </div>

              {/* Right Full-Height Cafe Tabletop Artwork with Subtle Scroll Parallax */}
              <div className="lg:col-span-6 flex">
                <ScrollReveal
                  delay={0.1}
                  yOffset={22}
                  duration={0.68}
                  amount={0.12}
                  className="w-full flex"
                >
                  <figure className="pointer-events-auto relative w-full min-h-[280px] sm:min-h-[360px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-stone-200/90 bg-stone-200 shadow-sm">
                    <motion.img
                      src={heroBoardgameCafeImg}
                      alt="กลุ่มเพื่อนล้อมวงเล่นบอร์ดเกมบนโต๊ะไม้ในคาเฟ่อบอุ่นพร้อม iPad กลางโต๊ะ"
                      fetchPriority="high"
                      decoding="async"
                      style={
                        prefersReducedMotion
                          ? undefined
                          : { y: heroImageY, scale: heroImageScale }
                      }
                      className="w-full h-full object-cover will-change-transform"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent"
                    />
                    <figcaption className="absolute inset-x-0 bottom-0 p-5 sm:p-6 text-white">
                      <p className="text-sm sm:text-base font-bold leading-snug">
                        วาง iPad กลางโต๊ะเป็นกระดานหลัก แล้วดูบทบาทลับบนมือถือของแต่ละคน
                      </p>
                      <p className="text-xs text-stone-200/90 mt-1">
                        รองรับ Safari และ Chrome ทั้ง iOS, Android, iPadOS และคอมพิวเตอร์
                      </p>
                    </figcaption>
                  </figure>
                </ScrollReveal>
              </div>
            </div>
          </div>
        </section>

        {/* 3-Step Editorial How-It-Works Mechanism */}
        <section
          id="how-it-works"
          className="py-14 sm:py-20 border-t border-stone-200/60 scroll-mt-20"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="pointer-events-auto rounded-3xl bg-[#FDFBF7]/92 backdrop-blur-md border border-white/90 shadow-[0_0_68px_22px_rgba(255,252,245,0.9)] p-6 sm:p-8 lg:p-10">
              <ScrollReveal className="max-w-2xl mb-10" yOffset={18}>
              <p className="text-xs font-mono uppercase tracking-[0.14em] text-amber-800 font-semibold mb-2">
                How It Works · Start In 10 Seconds
              </p>
              <h2
                className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                เริ่มวงบอร์ดเกมใน 3 ขั้นตอนง่ายๆ
              </h2>
            </ScrollReveal>

            <ol className="grid grid-cols-1 md:grid-cols-3 border-t border-stone-200 md:divide-x divide-stone-200">
              {HOW_IT_WORKS_STEPS.map((step, idx) => (
                <li
                  key={step.num}
                  className="pt-6 pb-6 md:py-8 md:px-6 first:md:pl-0 last:md:pr-0 border-b md:border-b-0 border-stone-200 last:border-b-0"
                >
                  <ScrollReveal delay={idx * 0.1} yOffset={20} amount={0.2}>
                    <span className="font-mono text-sm font-bold text-amber-800 tabular-nums">
                      {step.num}
                    </span>
                    <h3 className="mt-2.5 text-lg font-extrabold text-slate-900">
                      {step.title}
                    </h3>
                    <p className="mt-2 text-sm text-stone-600 leading-relaxed">
                      {step.body}
                    </p>
                  </ScrollReveal>
                </li>
              ))}
            </ol>

              {/* Continuous Auto-Sliding Google Drive Image & Looping Video Cards */}
              <LandingHowToPlayShowcase cards={config.howToPlayCards} />
            </div>
          </div>
        </section>

        {/* Board-Game Showcase Gallery */}
        <LandingGamesGallery
          config={config}
          onStartFree={onEnterAuth}
          onSelectPaidTier={handleOpenPaidTier}
        />

        {/* Dynamic Tier Pricing Cards + Full Comparison Matrix */}
        <LandingPricingSection
          config={config}
          onStartFree={onEnterAuth}
          onSelectPaidTier={handleOpenPaidTier}
        />

        {/* FAQ Accordion */}
        <LandingFaqSection />
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="relative z-10 border-t border-stone-200/90 bg-white/95 backdrop-blur-md py-10">
        <ScrollReveal
          yOffset={14}
          amount={0.2}
          className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6"
        >
          <div>
            <div className="inline-flex items-center gap-2">
              <span className="w-7 h-7 rounded-md bg-amber-800 text-white flex items-center justify-center">
                <Dices className="w-3.5 h-3.5" />
              </span>
              <BrandWordmark className="text-base" />
            </div>
            <p className="text-xs text-stone-500 mt-2">
              คลัง {TOTAL_GAMES} ปาร์ตี้บอร์ดเกมภาษาไทย · เล่นสดผ่านเบราว์เซอร์กับแก๊งเพื่อน
              {config.contactLineId ? ` · LINE ${config.contactLineId}` : ''}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-stone-600">
            <a
              href="#how-it-works"
              onClick={(e) => handleNavAnchorClick(e, 'how-it-works')}
              className="hover:text-slate-900 transition-colors"
            >
              วิธีเริ่มเล่น
            </a>
            <a
              href="#games"
              onClick={(e) => handleNavAnchorClick(e, 'games')}
              className="hover:text-slate-900 transition-colors"
            >
              {TOTAL_GAMES} บอร์ดเกม
            </a>
            <a
              href="#pricing"
              onClick={(e) => handleNavAnchorClick(e, 'pricing')}
              className="hover:text-slate-900 transition-colors"
            >
              แพ็กเกจราคา
            </a>
            <a
              href="#faq"
              onClick={(e) => handleNavAnchorClick(e, 'faq')}
              className="hover:text-slate-900 transition-colors"
            >
              คำถามที่พบบ่อย
            </a>
            <button
              type="button"
              onClick={onEnterAuth}
              className="text-amber-800 hover:text-amber-950 font-bold cursor-pointer"
            >
              เข้าสู่ระบบ →
            </button>
          </div>
        </ScrollReveal>
      </footer>

      {/* PromptPay / LINE / Coupon Checkout Modal (lazy-loaded on demand) */}
      {purchaseModalOpen && (
        <Suspense fallback={null}>
          <LazyLandingPurchaseModal
            isOpen={purchaseModalOpen}
            selectedTierId={selectedPaidTier}
            config={config}
            onSelectTierId={setSelectedPaidTier}
            onClose={() => setPurchaseModalOpen(false)}
            onSubmitCouponAndLogin={handleCouponSubmit}
            onStartFreeInstead={handleStartFreeFromModal}
          />
        </Suspense>
      )}
    </div>
  );
};
