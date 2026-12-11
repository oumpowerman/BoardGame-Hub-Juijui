import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { PLAYABLE_GAME_SLUGS } from '../../config/gameSlugs';
import { LANDING_EASE, ScrollReveal } from './LandingMotionPrimitives';

interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

const TOTAL_GAMES = PLAYABLE_GAME_SLUGS.length;

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'host-unlock-rule',
    question: 'ถ้าโฮสต์ซื้อแพ็กเกจ เพื่อนในห้องต้องซื้อด้วยไหม?',
    answer:
      'ไม่ต้องครับ แค่คนเปิดห้อง (โฮสต์) 1 คนมีแพ็กเกจ Pro, Ultra หรือ Enterprise เพื่อนร่วมโต๊ะทุกคนที่กรอกรหัสห้อง 4 หลักเข้ามาร่วมวงสามารถเล่นเกมที่โฮสต์ปลดล็อกได้ฟรีทันที โดยไม่ต้องอัปเกรดบัญชีของตัวเอง',
  },
  {
    id: 'split-cost',
    question: 'หารค่าแพ็กเกจกับแก๊งเพื่อนอย่างไรคุ้มที่สุด?',
    answer:
      `เลือกให้เพื่อน 1 คนในแก๊งเป็นโฮสต์ประจำกลุ่มแล้วหารค่าแพ็กเกจกัน เช่น แพ็กเกจ Ultra เล่นได้สูงสุด 10 คนและปลดล็อกครบทั้ง ${TOTAL_GAMES} บอร์ดเกม เมื่อหารกันทั้งกลุ่มจะตกเพียงไม่กี่สิบบาทต่อคนต่อเดือน เล่นได้ไม่จำกัดรอบ`,
  },
  {
    id: 'promptpay-activation',
    question: 'โอนพร้อมเพย์แล้วรับรหัสคูปองและเปิดใช้งานอย่างไร?',
    answer:
      'กดเลือกแพ็กเกจที่ต้องการบนหน้านี้เพื่อดูเลขพร้อมเพย์และช่องทาง LINE หลังโอนเงินและส่งสลิป ทางร้านจะส่งรหัสคูปองแพ็กเกจให้ทันที จากนั้นนำรหัสมากรอกในหน้าต่างแพ็กเกจหรือหน้าบัญชีหลังเข้าสู่ระบบ ระบบจะปลดล็อกสิทธิ์อัตโนมัติทันที',
  },
  {
    id: 'browser-and-ipad',
    question: 'ต้องดาวน์โหลดแอปไหม เล่นบนมือถือกับ iPad พร้อมกันได้หรือเปล่า?',
    answer:
      'ไม่ต้องดาวน์โหลดแอปใดๆ ครับ เล่นผ่านเบราว์เซอร์ (Safari, Chrome) ได้ทั้ง iOS, Android, iPad และคอมพิวเตอร์ รองรับโหมดวาง iPad กลางโต๊ะเป็นกระดานหลักพร้อมเสียงพากย์ GM ภาษาไทย โดยที่แต่ละคนดูบทบาทลับบนมือถือของตัวเอง',
  },
  {
    id: 'keep-elo-and-friends',
    question: 'ถ้าเล่นบัญชีฟรี (Plus) ไปก่อนแล้วค่อยอัปเกรด คะแนน ELO และเพื่อนจะหายไหม?',
    answer:
      'ไม่หายครับ ทุกอย่างผูกอยู่กับบัญชีชื่อเฉพาะตัวและรหัส PIN 4 หลักของคุณ เมื่อกรอกรหัสคูปองอัปเกรดแพ็กเกจ ระบบจะเก็บประวัติการเล่น คะแนน ELO รายชื่อเพื่อน และรหัสเพื่อนเดิมไว้ครบทั้งหมด',
  },
];

export const LandingFaqSection: React.FC = () => {
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS[0].id);
  const prefersReducedMotion = Boolean(useReducedMotion());

  return (
    <section
      id="faq"
      className="py-16 sm:py-24 border-t border-stone-200/60 scroll-mt-20"
    >
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="pointer-events-auto rounded-3xl bg-[#FDFBF7]/94 backdrop-blur-md border border-stone-200/75 shadow-[0_0_64px_18px_rgba(255,252,245,0.9)] p-6 sm:p-8 lg:p-10">
          <ScrollReveal yOffset={18} className="mb-8">
            <p className="text-xs sm:text-sm font-semibold text-indigo-700 mb-2">
              คำถามที่พบบ่อย · คู่มือสำหรับโฮสต์และเพื่อนร่วมวง
            </p>
            <h2
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              คำถามที่พบบ่อยเรื่องสิทธิ์โฮสต์และการหารกับเพื่อน
            </h2>
          </ScrollReveal>

          <ScrollReveal yOffset={16} delay={0.05} amount={0.12}>
            <div className="divide-y divide-stone-200 border border-stone-200/90 rounded-2xl overflow-hidden bg-white">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openId === item.id;
              return (
                <div key={item.id} className="relative overflow-hidden">
                  {/* Gliding Warm Apricot Active Row Backdrop */}
                  {isOpen && (
                    <motion.div
                      layoutId="faq-active-row-bg"
                      aria-hidden="true"
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 360, damping: 34 }
                      }
                      className="pointer-events-none absolute inset-0 bg-orange-50/65"
                    />
                  )}

                  <button
                    type="button"
                    aria-expanded={isOpen}
                    aria-controls={`faq-panel-${item.id}`}
                    onClick={() => setOpenId(isOpen ? '' : item.id)}
                    className="relative z-10 w-full px-4 sm:px-6 py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                  >
                    <div className="flex items-baseline gap-4 min-w-0">
                      <span
                        className={`font-mono text-xs tabular-nums shrink-0 transition-colors duration-200 ${
                          isOpen
                            ? 'text-orange-600 font-bold'
                            : 'text-stone-400 group-hover:text-indigo-600'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <span
                        className={`text-base font-bold transition-colors duration-200 ${
                          isOpen
                            ? 'text-slate-950'
                            : 'text-slate-900 group-hover:text-orange-700'
                        }`}
                      >
                        {item.question}
                      </span>
                    </div>

                    <motion.span
                      animate={{ rotate: isOpen ? 180 : 0 }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { type: 'spring', stiffness: 380, damping: 28 }
                      }
                      className="shrink-0 inline-flex items-center justify-center"
                    >
                      <ChevronDown
                        className={`w-5 h-5 transition-colors duration-200 ${
                          isOpen
                            ? 'text-orange-600'
                            : 'text-stone-500 group-hover:text-slate-700'
                        }`}
                      />
                    </motion.span>
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        key={`faq-height-${item.id}`}
                        id={`faq-panel-${item.id}`}
                        initial={
                          prefersReducedMotion
                            ? false
                            : { height: 0, opacity: 0 }
                        }
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={
                          prefersReducedMotion
                            ? undefined
                            : { height: 0, opacity: 0 }
                        }
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.08 }
                            : {
                                height: { duration: 0.34, ease: LANDING_EASE },
                                opacity: { duration: 0.24, ease: LANDING_EASE },
                              }
                        }
                        className="relative z-10 overflow-hidden"
                      >
                        <motion.div
                          initial={
                            prefersReducedMotion
                              ? false
                              : { y: -8, opacity: 0 }
                          }
                          animate={{ y: 0, opacity: 1 }}
                          exit={
                            prefersReducedMotion
                              ? undefined
                              : { y: -6, opacity: 0 }
                          }
                          transition={
                            prefersReducedMotion
                              ? { duration: 0.08 }
                              : { duration: 0.26, ease: LANDING_EASE }
                          }
                          className="pb-5 pt-0.5 pl-12 pr-6 sm:pl-14 sm:pr-10 text-sm sm:text-base text-stone-600 leading-relaxed"
                        >
                          {item.answer}
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </section>
  );
};
