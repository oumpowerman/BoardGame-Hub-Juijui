import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Eye,
  Flame,
  Hammer,
  Lock,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wrench,
} from 'lucide-react';
import { FirestorePlayer } from '../../firebase/tableService';
import {
  SABOTEUR_ROLES,
  SabRoleId,
  SabToolType,
  getSabToolLabel,
} from '../../data/saboteurCards';
import { tableAudio } from '../../utils/tableAudio';
import { BaseModal } from '../ui/BaseModal';

interface SaboteurActiveTurnEdgeGlowProps {
  isMyTurn: boolean;
}

/**
 * Full-viewport golden glowing screen frame on the active player's mobile device.
 * Uses Framer Motion opacity only (no conflicting CSS transition/transform classes)
 * and sits at z-40 with pointer-events-none so it never blocks touch controls or modals.
 */
export const SaboteurActiveTurnEdgeGlow: React.FC<
  SaboteurActiveTurnEdgeGlowProps
> = ({ isMyTurn }) => {
  return (
    <AnimatePresence>
      {isMyTurn && (
        <motion.div
          key="sab-active-turn-edge-glow"
          aria-hidden="true"
          initial={{ opacity: 0 }}
          animate={{ opacity: [0.68, 1, 0.68] }}
          exit={{ opacity: 0 }}
          transition={{
            opacity: {
              duration: 2.1,
              repeat: Infinity,
              ease: 'easeInOut',
            },
          }}
          className="fixed inset-0 pointer-events-none z-40 border-[3px] border-amber-400/90 shadow-[inset_0_0_24px_4px_rgba(251,191,36,0.72),inset_0_0_54px_8px_rgba(245,158,11,0.34)]"
        />
      )}
    </AnimatePresence>
  );
};

interface SaboteurBlockedStatusBannerProps {
  isBlockedFromPath: boolean;
  isJailed: boolean;
  brokenTools: SabToolType[];
  isMyTurn: boolean;
  discardMode: boolean;
  onEnterDiscardMode: () => void;
}

function renderDebuffIcon(tool: SabToolType) {
  if (tool === 'pickaxe') return <Hammer className="w-3.5 h-3.5 shrink-0" />;
  if (tool === 'lantern') return <Flame className="w-3.5 h-3.5 shrink-0" />;
  return <Sparkles className="w-3.5 h-3.5 shrink-0" />;
}

/**
 * High-contrast status lock banner shown when the player has any broken tool
 * (lantern/pickaxe/cart) or is jailed, making the path-placement lock unmistakable.
 */
export const SaboteurBlockedStatusBanner: React.FC<
  SaboteurBlockedStatusBannerProps
> = ({
  isBlockedFromPath,
  isJailed,
  brokenTools,
  isMyTurn,
  discardMode,
  onEnterDiscardMode,
}) => {
  if (!isBlockedFromPath) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22 }}
      role="alert"
      className="p-3.5 rounded-2xl bg-gradient-to-r from-rose-950/95 via-red-950/90 to-stone-950 border-2 border-rose-500/80 shadow-[0_0_24px_rgba(244,63,94,0.22)] space-y-2.5"
    >
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-rose-600/30 border border-rose-400/70 flex items-center justify-center shrink-0">
          <ShieldAlert className="w-5 h-5 text-rose-200" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-xs sm:text-sm font-black text-rose-100">
            <Lock className="w-3.5 h-3.5 text-rose-300 shrink-0" />
            <span className="truncate">
              ติดสถานะห้ามปูทาง! การ์ดอุโมงค์ถูกล็อก
            </span>
          </div>
          <p className="text-[11px] text-rose-200/90 mt-0.5 leading-snug">
            {isJailed && brokenTools.length > 0
              ? 'คุณติดกรงขังและมีอุปกรณ์พัง ห้ามวางอุโมงค์จนกว่าจะแก้สถานะครบ'
              : isJailed
              ? 'คุณถูกขังกรง ห้ามวางอุโมงค์ (ใช้การ์ดปลดกรง, การ์ดแอ็กชัน หรือทิ้งไพ่ได้)'
              : 'อุปกรณ์ของคุณพัง ห้ามวางอุโมงค์ (ใช้การ์ดซ่อม, ทิ้ง 2 ใบซ่อมเอง หรือเล่นแอ็กชันได้)'}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {isJailed && (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-black shadow-sm">
              <Lock className="w-3 h-3" />
              ติดกรงขัง
            </span>
          )}
          {brokenTools.map((tool) => (
            <span
              key={tool}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-900/90 border border-rose-400/70 text-rose-100 text-[11px] font-black"
            >
              {renderDebuffIcon(tool)}
              {getSabToolLabel(tool)}พัง
            </span>
          ))}
        </div>

        {isMyTurn && !discardMode && (
          <button
            type="button"
            onClick={onEnterDiscardMode}
            className="min-h-[44px] px-3.5 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-stone-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow shrink-0"
          >
            {brokenTools.length > 0 ? (
              <>
                <Wrench className="w-3.5 h-3.5" />
                ทิ้งไพ่ / ซ่อม 2 ใบ
              </>
            ) : (
              <>
                <Trash2 className="w-3.5 h-3.5" />
                เข้าโหมดทิ้งไพ่
              </>
            )}
          </button>
        )}
      </div>
    </motion.div>
  );
};

interface SaboteurRoleSwappedAlertModalProps {
  myPlayer: FirestorePlayer | undefined;
  suppressModal?: boolean;
}

/**
 * Private alert modal displayed ONLY on the affected player's phone whenever
 * another player uses "Swap Hats" on them. Uses a tap-to-reveal cover first
 * so nearby players cannot accidentally see the new secret role.
 */
export const SaboteurRoleSwappedAlertModal: React.FC<
  SaboteurRoleSwappedAlertModalProps
> = ({ myPlayer, suppressModal = false }) => {
  const [dismissedEventId, setDismissedEventId] = useState<string>('');
  const [revealedRole, setRevealedRole] = useState<boolean>(false);
  const lastAlertedEventRef = useRef<string>('');

  const notice = myPlayer?.sabRoleSwapNotice;
  const isSwappedByOther = Boolean(
    notice &&
      myPlayer &&
      notice.byPlayerId !== myPlayer.id &&
      notice.eventId !== dismissedEventId
  );

  useEffect(() => {
    if (!notice || !myPlayer) return;
    if (notice.byPlayerId === myPlayer.id) return;
    if (lastAlertedEventRef.current === notice.eventId) return;

    lastAlertedEventRef.current = notice.eventId;
    setRevealedRole(false);
    tableAudio.playCardFlip();
    tableAudio.vibrate([80, 50, 80]);
  }, [notice, myPlayer]);

  const isOpen = isSwappedByOther && !suppressModal;
  const newRoleMeta = notice
    ? SABOTEUR_ROLES[notice.newRole as SabRoleId]
    : null;

  const handleClose = () => {
    if (notice) {
      setDismissedEventId(notice.eventId);
    }
    setRevealedRole(false);
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={handleClose}
      title="บทบาทของคุณถูกสลับใหม่!"
      subtitle="PRIVATE ROLE ALERT · เฉพาะเครื่องของคุณ"
      maxWidth="sm"
    >
      {notice && (
        <div className="text-center space-y-4 py-2">
          <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-950 text-xs font-bold">
            🎩 <span className="font-black">{notice.byPlayerName}</span>{' '}
            ใช้การ์ดสลับหมวกใส่คุณ บทบาทลับของคุณถูกเปลี่ยนเป็นบทใหม่แล้ว!
          </div>

          {!revealedRole ? (
            <button
              type="button"
              onClick={() => setRevealedRole(true)}
              className="w-full min-h-[112px] p-4 rounded-2xl bg-stone-900 hover:bg-stone-800 border-2 border-amber-400 text-amber-200 flex flex-col items-center justify-center gap-2 cursor-pointer shadow-lg"
            >
              <Eye className="w-7 h-7 text-amber-400" />
              <span className="text-sm font-black text-white">
                แตะเพื่อเปิดดูบทบาทใหม่ของคุณ
              </span>
              <span className="text-[11px] text-stone-400">
                ระวังอย่าให้เพื่อนข้างๆ แอบมองหน้าจอ
              </span>
            </button>
          ) : newRoleMeta ? (
            <div
              className={`p-4 rounded-2xl bg-gradient-to-br ${newRoleMeta.bgGradient} border-2 ${newRoleMeta.borderColor} text-white space-y-2 shadow-lg`}
            >
              <div className="text-4xl">{newRoleMeta.emoji}</div>
              <div className="text-lg font-black">{newRoleMeta.nameTh}</div>
              <p className="text-xs text-stone-100 leading-relaxed">
                {newRoleMeta.shortGoal}
              </p>
            </div>
          ) : null}

          <button
            type="button"
            onClick={handleClose}
            className="w-full min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-stone-950 font-black text-sm cursor-pointer"
          >
            {revealedRole ? 'รับทราบ (ซ่อนบทบาทลับ)' : 'ปิดแจ้งเตือนไว้ดูทีหลัง'}
          </button>
        </div>
      )}
    </BaseModal>
  );
};
