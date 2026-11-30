import React from 'react';
import { Timer, Mic, Vote, AlarmClock, Lock } from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { InGameRolePrivacyBar } from '../common/InGameRolePrivacyBar';

export interface DetectiveClubDiscussionStepProps {
  currentRoom: FirestoreRoom;
  orderedPlayers: FirestorePlayer[];
  activePlayer?: FirestorePlayer;
  currentUid: string;
  discussionSecondsLeft: number;
  isDiscussionTimeUp: boolean;
  isMeActivePlayer: boolean;
  isConspirator: boolean;
  isHost: boolean;
  isLoading: boolean;
  roleBadgeLabel: string;
  secretWordDisplay: string;
  onAdvanceSpeaker: (nextSpeakerIndex: number) => Promise<void>;
  onStartVoting: () => Promise<void>;
}

export const DetectiveClubDiscussionStep: React.FC<
  DetectiveClubDiscussionStepProps
> = ({
  currentRoom,
  orderedPlayers,
  activePlayer,
  currentUid,
  discussionSecondsLeft,
  isDiscussionTimeUp,
  isMeActivePlayer,
  isConspirator,
  isHost,
  isLoading,
  roleBadgeLabel,
  secretWordDisplay,
  onAdvanceSpeaker,
  onStartVoting,
}) => {
  const speakerIndex = Math.min(
    currentRoom.dcSpeakerIndex ?? 0,
    Math.max(0, orderedPlayers.length - 1)
  );
  const currentSpeaker =
    orderedPlayers[speakerIndex] || activePlayer || orderedPlayers[0];
  const hasNextSpeaker = speakerIndex + 1 < orderedPlayers.length;

  // Lock speaker progression strictly to Host, Active Player (Informer), or the current speaker
  const canControlSpeaker =
    isHost || isMeActivePlayer || currentSpeaker?.id === currentUid;

  return (
    <div className="space-y-5">
      {/* Privacy Bar */}
      <InGameRolePrivacyBar
        roleTitle={roleBadgeLabel}
        secretWordLabel="สมุดโน้ตของคุณ"
        secretWordValue={secretWordDisplay}
        accentTheme="amber"
        extraHint={
          isConspirator
            ? 'ตอนนี้คำลับเฉลยแล้ว! รีบด้นสดอธิบายไพ่ 2 ใบของคุณให้เนียนที่สุด'
            : 'ฟังคำอธิบายของแต่ละคนเพื่อจับพิรุธว่าใครเพิ่งรู้คำศัพท์ลับตอนนี้!'
        }
      />

      <div className="p-4 bg-amber-500 text-amber-950 rounded-2xl flex items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider">
          <span className="px-2 py-1 bg-amber-700 text-white rounded-lg">
            STEP 3
          </span>
          <span>เฉลยคำศัพท์ลับ &amp; ผลัดกันอธิบายไพ่ 2 ใบบนโต๊ะ</span>
        </div>
        <div
          className={`flex items-center gap-1.5 text-xs font-mono font-black px-3 py-1 rounded-xl ${
            isDiscussionTimeUp
              ? 'bg-rose-600 text-white animate-pulse'
              : discussionSecondsLeft <= 10
              ? 'bg-rose-500 text-white'
              : 'bg-amber-600/30 text-amber-950'
          }`}
        >
          <Timer className="w-4 h-4" />
          <span>
            {isDiscussionTimeUp ? '0s · หมดเวลา' : `${discussionSecondsLeft}s`}
          </span>
        </div>
      </div>

      {/* Time Up Alert Banner (Waits for Host to open vote, no auto-advance) */}
      {isDiscussionTimeUp && (
        <div
          role="status"
          className="p-4 bg-rose-50 border-2 border-rose-300 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlarmClock className="w-5 h-5" />
            </span>
            <div>
              <div className="text-xs sm:text-sm font-black text-rose-950">
                ⏰ หมดเวลาอธิบายไพ่แล้ว!
              </div>
              <div className="text-[11px] text-rose-800">
                {isHost || isMeActivePlayer
                  ? 'หากทุกคนอธิบายครบแล้ว กดปุ่มเปิดโหวตจับตัว Conspirator ด้านล่างได้เลย'
                  : 'รอโฮสต์หรือผู้ตั้งโจทย์กดเปิดโหวตจับตัว Conspirator บนมือถือ'}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Revealed Secret Word Banner */}
      <div className="p-6 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 text-amber-950 rounded-3xl text-center shadow-sm space-y-2 border-2 border-amber-500">
        <span className="text-xs font-mono font-black uppercase tracking-wider block">
          📢 เฉลยคำศัพท์ลับที่ผู้ตั้งโจทย์กำหนดคือ:
        </span>
        <div className="text-3xl sm:text-5xl font-black tracking-wide py-1">
          &ldquo;{currentRoom.dcSecretWord}&rdquo;
        </div>
        <p className="text-xs font-bold text-amber-900">
          (ตอนนี้ Conspirator เพิ่งจะเห็นคำศัพท์นี้พร้อมทุกคน! สังเกตพิรุธตอนอธิบายไพ่ให้ดี)
        </p>
      </div>

      {/* Active Speaker Spotlight & Speaker Order */}
      <div className="p-6 bg-white border border-amber-200 rounded-3xl space-y-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-amber-100 pb-3">
          <div>
            <h3 className="text-sm font-black text-slate-900">
              ลำดับการชี้ไพ่จริง 2 ใบบนโต๊ะเพื่อเล่าเหตุผล:
            </h3>
            <p className="text-xs text-slate-500">
              ผู้ตั้งโจทย์อธิบายเป็นคนแรก
              แล้ววนตามลำดับคิวเพื่อให้ทุกคนเล่าว่าทำไมถึงเลือกไพ่ 2 ใบนั้น
            </p>
          </div>
          {!canControlSpeaker && (
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 bg-stone-100 px-2.5 py-1 rounded-lg">
              <Lock className="w-3 h-3" />
              <span>เฉพาะโฮสต์/ผู้พูดที่เลื่อนคิวได้</span>
            </span>
          )}
        </div>

        {currentSpeaker && (
          <div className="p-4 bg-amber-50 border-2 border-amber-400 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                <Mic className="w-5 h-5" />
              </span>
              <div>
                <span className="text-[11px] font-mono font-bold text-amber-800 uppercase block">
                  กำลังอธิบายไพ่ 2 ใบบนโต๊ะ ({speakerIndex + 1}/
                  {orderedPlayers.length})
                </span>
                <div className="text-base font-black text-slate-900">
                  เชิญคุณ {currentSpeaker.name}{' '}
                  {currentSpeaker.id === currentRoom.dcActivePlayerId
                    ? '(ผู้ตั้งโจทย์เล่าคนแรก)'
                    : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hasNextSpeaker ? (
                canControlSpeaker ? (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => onAdvanceSpeaker(speakerIndex + 1)}
                    className="px-4 py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-40 text-amber-950 font-black text-xs rounded-xl transition cursor-pointer flex items-center gap-1.5 shadow-xs"
                  >
                    <span>คนถัดไปอธิบาย →</span>
                  </button>
                ) : (
                  <span className="text-xs font-bold text-amber-800 bg-amber-100/80 px-3 py-1.5 rounded-xl">
                    🎙️ กำลังฟังคุณ {currentSpeaker.name}
                  </span>
                )
              ) : (
                <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-3 py-1.5 rounded-xl">
                  ✓ ครบทุกคนแล้ว พร้อมโหวต!
                </span>
              )}
            </div>
          </div>
        )}

        {/* Speaker Pills */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {orderedPlayers.map((p, idx) => {
            const isCurrent = idx === speakerIndex;
            const isDone = idx < speakerIndex;
            const itemClass = `p-3 rounded-xl border text-xs flex items-center justify-between transition ${
              isCurrent
                ? 'bg-amber-100/90 border-amber-500 font-black text-amber-950'
                : isDone
                ? 'bg-emerald-50/60 border-emerald-200 text-slate-700'
                : 'bg-stone-50 border-slate-200 text-slate-600'
            }`;

            const innerContent = (
              <>
                <div className="flex items-center gap-2 truncate">
                  <span className="font-mono font-bold">#{idx + 1}</span>
                  <span className="truncate">{p.name}</span>
                  {p.id === currentRoom.dcActivePlayerId && (
                    <span className="text-[10px] bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded font-bold">
                      ผู้ตั้งโจทย์
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-bold shrink-0">
                  {isCurrent
                    ? '🎙️ กำลังพูด'
                    : isDone
                    ? '✓ พูดแล้ว'
                    : 'รอพูด'}
                </span>
              </>
            );

            return canControlSpeaker ? (
              <button
                key={p.id}
                type="button"
                disabled={isLoading}
                onClick={() => onAdvanceSpeaker(idx)}
                className={`${itemClass} text-left cursor-pointer hover:border-amber-400`}
              >
                {innerContent}
              </button>
            ) : (
              <div key={p.id} className={`${itemClass} cursor-default`}>
                {innerContent}
              </div>
            );
          })}
        </div>

        {(isHost || isMeActivePlayer) && (
          <div className="pt-4 border-t border-amber-100 flex justify-end">
            <button
              type="button"
              disabled={isLoading}
              onClick={onStartVoting}
              className={`px-6 py-3 font-black text-xs sm:text-sm rounded-xl transition-all shadow-md cursor-pointer flex items-center gap-2 ${
                isDiscussionTimeUp
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white'
              }`}
            >
              <Vote className="w-4 h-4" />
              <span>
                {isDiscussionTimeUp
                  ? 'หมดเวลาแล้ว → กดเปิดโหวตจับตัว Conspirator!'
                  : 'อธิบายครบทุกคนแล้ว → เปิดโหวตจับตัว Conspirator ในมือถือ!'}
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
