import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  FlaskConical,
  FolderOpen,
  Gavel,
  RotateCcw,
  Tablet,
} from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import {
  DYING_MESSAGE_ROLES,
  getDyingMessageCardById,
} from '../../data/dyingMessageCards';
import {
  DyingMessageCinematicCutscenes,
  DyingMessageDetectiveActingBox,
  DyingMessageMedalAndPenaltyCard,
  DyingMessageSirenHeartbeatBar,
} from './DyingMessageFamilyAndCutscenes';
import { DyingMessageSuspectVoteFanDeck } from './DyingMessageFanDeckHand';
import { DyingMessageMobileEvidenceSection } from './DyingMessageMobileEvidenceSection';

interface DyingMessageMinimalPhonePadProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myPlayer: FirestorePlayer | undefined;
  isLoading: boolean;
  onToggleCardOnlyMode?: () => void;
  onUseDoctorSkill: () => void;
  onStartVoting: () => void;
  onCastVote: (targetId: string) => void;
  onContinueNextNight: () => void;
  onPlayAgain: () => void;
}

export const DyingMessageMinimalPhonePad: React.FC<
  DyingMessageMinimalPhonePadProps
> = ({
  room,
  players,
  myPlayer,
  isLoading,
  onToggleCardOnlyMode,
  onUseDoctorSkill,
  onStartVoting,
  onCastVote,
  onContinueNextNight,
  onPlayAgain,
}) => {
  const [isPeekingSecret, setIsPeekingSecret] = useState<boolean>(false);
  const [showInlineEvidenceDrawer, setShowInlineEvidenceDrawer] =
    useState<boolean>(false);

  const isHost = myPlayer?.isHost;
  const isAlive = myPlayer?.dmIsAlive !== false;
  const myRoleKey = (myPlayer?.role ||
    'dm_civilian') as keyof typeof DYING_MESSAGE_ROLES;
  const myRoleInfo =
    DYING_MESSAGE_ROLES[myRoleKey] || DYING_MESSAGE_ROLES.dm_civilian;

  const isDoctor = myPlayer?.role === 'dm_doctor';
  const canUseDoctorSkill =
    room.status === 'dm_day_discussion' &&
    isAlive &&
    isDoctor &&
    !room.dmDoctorSkillUsed;

  const evidenceRounds = room.dmEvidenceRounds || [];
  const isGameOver = room.status === 'dm_game_over';

  const doctorEliminatedRound = evidenceRounds.find((r) =>
    Boolean(r.eliminatedFakeCardId)
  );
  const doctorEliminatedCard = doctorEliminatedRound?.eliminatedFakeCardId
    ? getDyingMessageCardById(doctorEliminatedRound.eliminatedFakeCardId)
    : undefined;

  const aliveSuspects = players.filter(
    (p) => p.dmIsAlive !== false && p.id !== myPlayer?.id
  );

  return (
    <div className="max-w-md mx-auto space-y-4">
      {/* 1. Primary Heads-Up Card-Only Controller Notice */}
      <div className="rounded-3xl bg-gradient-to-b from-sky-50 via-[#FFFDF9] to-amber-50/60 border-2 border-sky-200 p-5 text-center space-y-3.5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-900 text-xs font-extrabold">
            <Tablet className="w-3.5 h-3.5" />
            โหมดเฉพาะไพ่คู่จอ iPad
          </span>

          {onToggleCardOnlyMode && (
            <button
              type="button"
              onClick={onToggleCardOnlyMode}
              className="px-2.5 py-1 rounded-xl bg-white hover:bg-sky-50 border border-sky-200 text-sky-900 text-[11px] font-bold cursor-pointer"
            >
              🗺️ โหมดเต็มจอบนมือถือ
            </button>
          )}
        </div>

        <div className="space-y-1">
          <h3 className="text-lg font-black text-slate-900">
            {room.status === 'dm_day_discussion'
              ? 'ดูการ์ดหลักฐาน 3 ใบบนจอ iPad กลางโต๊ะ!'
              : room.status === 'dm_voting'
              ? 'เลือกชี้ตัวผู้ต้องสงสัยจากพัดไพ่ด้านล่าง!'
              : room.status === 'dm_round_verdict'
              ? 'ดูผลโหวตประจำรอบบนจอ iPad กลางโต๊ะ'
              : 'คดีสิ้นสุดแล้ว! ดูเฉลยและรับเหรียญตรานักสืบ'}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {!isAlive
              ? '👻 คุณเป็นวิญญาณผู้ตายในคดีนี้ ห้ามพูดใบ้เด็ดขาด แต่ร่วมทำภารกิจสายตาวิญญาณด้านล่างได้!'
              : 'เงยหน้าดูการ์ดเบาะแสมรณะบนจอ iPad หรือเปิดลิ้นชักส่องการ์ด 3D บนมือถือด้านล่างได้ทันที'}
          </p>
        </div>

        {/* Forensic Doctor Skill Button */}
        {canUseDoctorSkill && (
          <button
            type="button"
            disabled={isLoading}
            onClick={onUseDoctorSkill}
            className="w-full py-3.5 px-5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-extrabold text-sm shadow-sm cursor-pointer flex items-center justify-center gap-2"
          >
            <FlaskConical className="w-4 h-4 shrink-0" />
            <span>
              {isLoading
                ? 'กำลังตัดหลักฐานปลอมบนจอ iPad...'
                : 'ใช้สกิลหมอชันสูตร: ตัดหลักฐานปลอมบน iPad 1 ใบ!'}
            </span>
          </button>
        )}

        {isDoctor &&
          room.dmDoctorSkillUsed &&
          room.status !== 'dm_game_over' && (
            <div className="w-full py-2.5 px-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-extrabold flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                {doctorEliminatedCard && doctorEliminatedRound
                  ? `ตัดใบปลอม "${doctorEliminatedCard.titleTh}" บน iPad เรียบร้อย`
                  : 'ตัดการ์ดปลอมบนจอ iPad เรียบร้อย'}
              </span>
            </div>
          )}

        {/* Quick Inline 3D Evidence Cards Drawer Button */}
        {evidenceRounds.length > 0 && (
          <button
            type="button"
            onClick={() => setShowInlineEvidenceDrawer((prev) => !prev)}
            className="w-full py-2.5 px-4 rounded-2xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-2xs"
          >
            <FolderOpen className="w-4 h-4 shrink-0" />
            <span>
              {showInlineEvidenceDrawer
                ? 'ซ่อนแฟ้มหลักฐาน 3D บนมือถือ'
                : `เปิดส่องการ์ดหลักฐาน 3D บนมือถือ (${evidenceRounds.length} คืน)`}
            </span>
            {showInlineEvidenceDrawer ? (
              <ChevronUp className="w-4 h-4" />
            ) : (
              <ChevronDown className="w-4 h-4" />
            )}
          </button>
        )}

        {/* Fan-Deck Suspect Arrest Hand during dm_voting */}
        {room.status === 'dm_voting' && isAlive && (
          <div className="pt-2 border-t border-sky-200/80 space-y-3 text-left">
            <DyingMessageSirenHeartbeatBar isVotingPhase compact />
            <DyingMessageSuspectVoteFanDeck
              suspects={aliveSuspects}
              selectedTargetId={myPlayer?.voteTargetId}
              isLoading={isLoading}
              onCastVote={onCastVote}
            />
          </div>
        )}
      </div>

      {/* Inline Collapsible 3D Evidence Cards Drawer */}
      {showInlineEvidenceDrawer && evidenceRounds.length > 0 && (
        <DyingMessageMobileEvidenceSection
          room={room}
          evidenceRounds={evidenceRounds}
          isGameOver={isGameOver}
          compactDrawer
        />
      )}

      {/* 2. Tap to Peek Secret Role / Accomplice Info / Detective Result */}
      <div className="rounded-3xl bg-white border border-amber-200 p-4 space-y-3 shadow-2xs">
        <button
          type="button"
          onClick={() => setIsPeekingSecret((prev) => !prev)}
          className="w-full py-3 px-4 rounded-2xl bg-amber-50 hover:bg-amber-100 border border-amber-300 text-amber-950 font-extrabold text-xs sm:text-sm flex items-center justify-center gap-2 select-none cursor-pointer"
        >
          {isPeekingSecret ? (
            <>
              <EyeOff className="w-4 h-4 text-amber-700" />
              <span>แตะอีกครั้งเพื่อซ่อนความลับ</span>
            </>
          ) : (
            <>
              <Eye className="w-4 h-4 text-amber-700" />
              <span>แตะเพื่อแอบดูบทบาท / ผลส่องส่วนตัว</span>
              {myPlayer?.role === 'dm_detective' &&
                myPlayer.dmInspectedTargetName && (
                  <span className="px-2 py-0.5 rounded-full bg-sky-600 text-white text-[10px] font-black">
                    🕵️ ดูผลส่อง!
                  </span>
                )}
            </>
          )}
        </button>

        {isPeekingSecret && (
          <div
            className={`p-4 rounded-2xl border ${myRoleInfo.badgeBg} ${myRoleInfo.badgeBorder} space-y-2 text-center`}
          >
            <div className="text-2xl">{myRoleInfo.emoji}</div>
            <div className={`text-sm font-black ${myRoleInfo.badgeText}`}>
              บทบาทของคุณ: {myRoleInfo.nameTh}
            </div>
            {!isAlive && (
              <div className="p-2 rounded-xl bg-purple-100 border border-purple-300 text-purple-950 text-xs font-extrabold">
                👻 สถานะปัจจุบัน: วิญญาณผู้ตาย (ผู้ทิ้งเบาะแสมรณะ · ห้ามพูดใบ้)
              </div>
            )}
            <p className="text-xs text-slate-700">{myRoleInfo.shortAbility}</p>

            {myPlayer?.role === 'dm_accomplice' && room.dmKillerName && (
              <div className="p-2.5 rounded-xl bg-rose-100 border border-rose-300 text-rose-950 text-xs font-extrabold">
                🗡️ ฆาตกรตัวจริงที่คุณต้องช่วยปั่นโหวตคือ: {room.dmKillerName}
              </div>
            )}

            {myPlayer?.role === 'dm_detective' &&
              myPlayer.dmInspectedTargetName && (
                <div
                  className={`p-2.5 rounded-xl border text-xs font-extrabold ${
                    myPlayer.dmInspectedIsKiller
                      ? 'bg-rose-100 border-rose-300 text-rose-950'
                      : 'bg-emerald-100 border-emerald-300 text-emerald-950'
                  }`}
                >
                  🕵️ ผลส่อง {myPlayer.dmInspectedTargetName}:{' '}
                  {myPlayer.dmInspectedIsKiller
                    ? 'ใช่ฆาตกรตัวจริง!'
                    : 'ไม่ใช่ฆาตกรลงมือ'}
                </div>
              )}
          </div>
        )}
      </div>

      {/* 3. Family Activity 2: Hilarious Detective & Ghost Acting Mission Card */}
      {room.status !== 'dm_game_over' && (
        <DyingMessageDetectiveActingBox compact lightTheme />
      )}

      {/* 4. Family Activity 3 on Game Over: 3D Medal Ceremony & Penalty Spinner */}
      {room.status === 'dm_game_over' && (
        <DyingMessageMedalAndPenaltyCard
          room={room}
          players={players}
          lightTheme
        />
      )}

      {/* 5. Host Remote Shortcut */}
      {isHost && (
        <div className="flex justify-center pt-1">
          {room.status === 'dm_day_discussion' && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onStartVoting}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-900 border border-rose-300 text-xs font-extrabold cursor-pointer"
            >
              <Gavel className="w-3.5 h-3.5" />
              <span>รีโมทโฮสต์: เริ่มโหวตชี้ตัว</span>
            </button>
          )}
          {room.status === 'dm_round_verdict' && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onContinueNextNight}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-100 hover:bg-indigo-200 text-indigo-900 border border-indigo-300 text-xs font-extrabold cursor-pointer"
            >
              <span>รีโมทโฮสต์: เข้าสู่คืนถัดไป</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
          {room.status === 'dm_game_over' && (
            <button
              type="button"
              disabled={isLoading}
              onClick={onPlayAgain}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 text-xs font-extrabold cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>รีโมทโฮสต์: เล่นรอบใหม่</span>
            </button>
          )}
        </div>
      )}

      <DyingMessageCinematicCutscenes room={room} />
    </div>
  );
};
