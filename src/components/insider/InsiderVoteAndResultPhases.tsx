import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Hourglass,
  Users,
  ThumbsUp,
  ThumbsDown,
  Vote,
  RotateCcw,
  AlertCircle,
} from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/tableService';
import { InGameRolePrivacyBar } from '../common/InGameRolePrivacyBar';
import { WaitingPlayersNotice } from '../common/WaitingPlayersNotice';
import {
  CompactVerdictHeader,
  CompactVerdictRoster,
  ExpandableVerdictRow,
} from '../common/MinimalVerdict';

export interface RoleDetailMeta {
  titleTh: string;
  emoji: string;
  color: string;
  goal: string;
}

interface InsiderVoteAndResultPhasesProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  currentUid: string;
  myPlayer?: FirestorePlayer;
  insiderPlayer?: FirestorePlayer;
  discussionSecondsLeft: number;
  discussProgressPct: number;
  selectedVoteTarget: string;
  isLoading: boolean;
  formatTimer: (sec: number) => string;
  getRoleDetails: (role?: string) => RoleDetailMeta;
  onCastGuesserJudgment: (judgment: 'yes_insider' | 'no_innocent') => void;
  onSelectVoteTarget: (targetId: string) => void;
  onCastGeneralVote: () => void;
  onPlayAgain: () => void;
}

export const InsiderVoteAndResultPhases: React.FC<
  InsiderVoteAndResultPhasesProps
> = ({
  currentRoom,
  players,
  currentUid,
  myPlayer,
  insiderPlayer,
  discussionSecondsLeft,
  discussProgressPct,
  selectedVoteTarget,
  isLoading,
  formatTimer,
  getRoleDetails,
  onCastGuesserJudgment,
  onSelectVoteTarget,
  onCastGeneralVote,
  onPlayAgain,
}) => {
  const [expandedPlayerId, setExpandedPlayerId] = useState<string | null>(null);
  const myRoleMeta = getRoleDetails(myPlayer?.role);
  const mySecretWordDisplay =
    myPlayer?.role === 'insider_master' || myPlayer?.role === 'insider_traitor'
      ? currentRoom.secretWord || '-'
      : 'คุณเป็นพลเมืองทั่วไป (ตอนนี้คำลับเฉลยแล้วคือ "' +
        (currentRoom.secretWord || '-') +
        '")';

  return (
    <>
      {/* STEP 5A: STAGE 1 OFFICIAL VOTE — JUDGE THE GUESSER */}
      {currentRoom.status === 'discussion_guesser_vote' && (
        <motion.div
          key="insider-guesser-vote"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.22 }}
          className="space-y-5"
        >
          <div className="text-center space-y-1.5">
            <span className="px-3 py-1 bg-amber-400 text-amber-950 rounded-full text-xs font-black inline-flex items-center gap-1.5">
              <Hourglass className="w-3.5 h-3.5" />
              <span>
                STEP 5 (ขั้นที่ 1/2): คว่ำนาฬิกาทรายถกเถียง & โหวตตัดสินคนทายถูก!
              </span>
            </span>
            <h3 className="text-xl font-black text-slate-900">
              คำศัพท์ลับคือ &ldquo;{currentRoom.secretWord}&rdquo; · ทายถูกโดย{' '}
              <span className="text-rose-600 underline">
                {currentRoom.guesserPlayerName}
              </span>
              !
            </h3>
            <div className="text-xs font-mono font-bold text-rose-700">
              ⏳ เวลาถกเถียงจากนาฬิกาทรายที่พลิกกลับ: เหลือ{' '}
              {formatTimer(discussionSecondsLeft)}
            </div>
          </div>

          {/* Flipped Sand Timer Bar */}
          <div className="w-full h-2.5 bg-slate-200 rounded-full overflow-hidden">
            <div
              style={{ width: `${discussProgressPct}%` }}
              className="h-full bg-gradient-to-r from-rose-600 to-amber-400 transition-all duration-700"
            />
          </div>

          {/* In-Game Role Privacy Shield */}
          <InGameRolePrivacyBar
            roleTitle={myRoleMeta.titleTh}
            roleEmoji={myRoleMeta.emoji}
            secretWordLabel="คำศัพท์ลับของรอบนี้"
            secretWordValue={mySecretWordDisplay}
            extraHint={myRoleMeta.goal}
            accentTheme="rose"
          />

          <div className="p-6 bg-white border-2 border-rose-200 rounded-3xl space-y-4 text-center shadow-xs">
            <div className="space-y-1">
              <div className="text-xs font-bold text-rose-700 uppercase">
                กติกาโหวตขั้นที่ 1 (Guesser Judgment)
              </div>
              <div className="text-base sm:text-lg font-extrabold text-slate-900">
                คุณคิดว่า &ldquo;{currentRoom.guesserPlayerName}&rdquo;
                (ผู้ที่ทายคำลับถูก) คือ{' '}
                <span className="text-rose-600">Insider</span> หรือไม่?
              </div>
              <p className="text-xs text-slate-500 max-w-lg mx-auto">
                หากเสียงข้างมากโหวตว่า &ldquo;ใช่ Insider&rdquo; จะเปิดการ์ดของ{' '}
                {currentRoom.guesserPlayerName} ทันที! แต่หากเสียงข้างมากโหวตว่า
                &ldquo;ไม่ใช่ (บริสุทธิ์)&rdquo; จะเข้าสู่การโหวตขั้นที่ 2
                เพื่อชี้ตัวผู้ต้องสงสัยคนอื่นในโต๊ะ
              </p>
            </div>

            {currentUid === currentRoom.guesserPlayerId ? (
              <div className="p-4 bg-amber-50 border border-amber-300 rounded-2xl text-amber-950 font-bold text-xs sm:text-sm">
                🎯 คุณคือผู้ที่ทายคำศัพท์ลับถูกต้อง! อธิบายให้เพื่อนๆ
                เชื่อว่าคุณคิดคำตอบออกเองโดยไม่ได้เป็น Insider
                (ผู้เล่นคนอื่นกำลังลงมติตัดสินคุณ)
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onCastGuesserJudgment('yes_insider')}
                  className={`p-4 rounded-2xl border-2 font-black text-xs sm:text-sm flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    myPlayer?.guesserJudgmentVote === 'yes_insider'
                      ? 'bg-rose-600 text-white border-rose-700 shadow-md scale-[1.01]'
                      : 'bg-rose-50 hover:bg-rose-100 text-rose-950 border-rose-300'
                  }`}
                >
                  <ThumbsUp className="w-6 h-6" />
                  <span>
                    👍 ใช่! {currentRoom.guesserPlayerName} คือ Insider แน่นอน
                  </span>
                  <span className="text-[11px] font-normal opacity-85">
                    (เปิดการ์ดตัดสินแพ้-ชนะทันที)
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onCastGuesserJudgment('no_innocent')}
                  className={`p-4 rounded-2xl border-2 font-black text-xs sm:text-sm flex flex-col items-center justify-center gap-2 cursor-pointer transition-all ${
                    myPlayer?.guesserJudgmentVote === 'no_innocent'
                      ? 'bg-emerald-600 text-white border-emerald-700 shadow-md scale-[1.01]'
                      : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-950 border-emerald-300'
                  }`}
                >
                  <ThumbsDown className="w-6 h-6" />
                  <span>👎 ไม่ใช่! เขาเป็นพลเมืองดีที่ทายถูกเอง</span>
                  <span className="text-[11px] font-normal opacity-85">
                    (ไปโหวตหาคนร้ายตัวจริงในขั้นที่ 2)
                  </span>
                </button>
              </div>
            )}

            <WaitingPlayersNotice
              waitingPlayers={players.filter(
                (p) =>
                  p.id !== currentRoom.guesserPlayerId &&
                  !p.guesserJudgmentVote
              )}
              totalCount={Math.max(1, players.length - 1)}
              completedLabel="ลงมติขั้นที่ 1 แล้ว"
              waitingLabel="เหลือยังไม่กดลงมติ"
              allReadyLabel="ทุกคนลงมติขั้นที่ 1 ครบแล้ว!"
            />
          </div>
        </motion.div>
      )}

      {/* STEP 5B: STAGE 2 OFFICIAL VOTE — GENERAL ACCUSATION VOTE */}
      {currentRoom.status === 'general_vote' && (
        <motion.div
          key="insider-general-vote"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: 0.22 }}
          className="space-y-5"
        >
          {/* In-Game Role Privacy Shield */}
          <InGameRolePrivacyBar
            roleTitle={myRoleMeta.titleTh}
            roleEmoji={myRoleMeta.emoji}
            secretWordLabel="คำศัพท์ลับของรอบนี้"
            secretWordValue={mySecretWordDisplay}
            extraHint={myRoleMeta.goal}
            accentTheme="rose"
          />

          {/* Stage 1 Verdict Banner explaining why everyone votes again */}
          <div className="p-4 sm:p-5 bg-gradient-to-br from-emerald-50 via-white to-rose-50 border-2 border-emerald-300 rounded-3xl text-center space-y-2 shadow-xs">
            <span className="px-3 py-1 bg-rose-600 text-white rounded-full text-xs font-black inline-flex items-center gap-1.5">
              <Vote className="w-3.5 h-3.5" />
              <span>
                STEP 5 (ขั้นที่ 2/2): โหวตชี้ตัวหาจอมบงการ (Insider) ตัวจริง!
              </span>
            </span>

            <div className="p-3 bg-emerald-100/80 border border-emerald-300 rounded-2xl text-xs sm:text-sm font-extrabold text-emerald-950 max-w-xl mx-auto flex items-center justify-center gap-2">
              <AlertCircle className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                ผลโหวตขั้นที่ 1: เสียงข้างมาก ({currentRoom.guesserNoVotes || 0}{' '}
                ต่อ {currentRoom.guesserYesVotes || 0} เสียง) เชื่อว่า &ldquo;
                {currentRoom.guesserPlayerName}&rdquo; เป็นผู้บริสุทธิ์!
              </span>
            </div>

            <h3 className="text-xl font-black text-slate-900">
              Insider ตัวจริงยังซ่อนอยู่ในกลุ่ม! ทุกคนต้องโหวตชี้ตัวอีกครั้ง
            </h3>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              ในเมื่อคนทายถูกไม่ใช่ผู้ร้าย... แล้วใครในโต๊ะที่แอบตั้งคำถามชี้นำ?
              เลือกโหวตผู้ต้องสงสัย 1 คน (หากคะแนนเท่ากัน เสียงของ Master
              จะเป็นผู้ชี้ขาด)
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {players
              .filter((p) => p.role !== 'insider_master')
              .map((p) => {
                const isSelected = selectedVoteTarget === p.id;
                const alreadySubmitted = myPlayer?.voteTargetId === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectVoteTarget(p.id)}
                    className={`p-4 rounded-2xl border-2 text-left transition-all flex items-center justify-between cursor-pointer ${
                      isSelected || alreadySubmitted
                        ? 'bg-rose-50 border-rose-500 text-rose-950 shadow-sm'
                        : 'bg-white border-slate-200 hover:border-rose-300 text-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-800 font-extrabold flex items-center justify-center shrink-0">
                        {p.name.slice(0, 1).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <div className="font-bold text-sm truncate">
                          {p.name} {p.id === currentUid ? '(คุณ)' : ''}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {p.id === currentRoom.guesserPlayerId
                            ? '🎯 ผู้ทายคำลับถูก (ผ่านมติขั้นที่ 1)'
                            : 'ผู้ร่วมตั้งคำถาม'}
                        </div>
                      </div>
                    </div>
                    {(isSelected || alreadySubmitted) && (
                      <span className="px-2.5 py-1 bg-rose-600 text-white text-[10px] font-black rounded-lg shrink-0">
                        ชี้ตัวคนนี้
                      </span>
                    )}
                  </button>
                );
              })}
          </div>

          <button
            type="button"
            disabled={!selectedVoteTarget || isLoading}
            onClick={onCastGeneralVote}
            className="w-full py-4 px-6 bg-rose-600 hover:bg-rose-700 disabled:opacity-40 text-white font-black text-sm rounded-2xl shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <Vote className="w-4 h-4" />
            <span>
              {myPlayer?.voteTargetId
                ? 'ส่งผลโหวตเรียบร้อยแล้ว (แก้ไขได้จนกว่าเพื่อนจะโหวตครบ)'
                : 'ยืนยันการชี้ตัว Insider!'}
            </span>
          </button>

          <WaitingPlayersNotice
            waitingPlayers={players.filter((p) => !p.voteTargetId)}
            totalCount={players.length}
            completedLabel="โหวตชี้ตัวแล้ว"
            waitingLabel="เหลือยังไม่กดโหวต"
            allReadyLabel="ทุกคนโหวตชี้ตัวครบแล้ว!"
          />
        </motion.div>
      )}

      {/* STEP 6: GAME OVER & COMPACT MINIMAL VERDICT */}
      {currentRoom.status === 'game_over' && (() => {
        const winnerTeam = currentRoom.winnerTeam;
        const myWon =
          (winnerTeam === 'commons' &&
            (myPlayer?.role === 'insider_common' ||
              myPlayer?.role === 'insider_master')) ||
          (winnerTeam === 'insider' && myPlayer?.role === 'insider_traitor');

        const headerCfg =
          winnerTeam === 'commons'
            ? {
                theme: 'emerald' as const,
                emoji: '🏆',
                title: 'ฝ่ายพลเมือง & Master ชนะ!',
                subtitle: 'กระชากหน้ากาก Insider ได้สำเร็จ',
              }
            : winnerTeam === 'insider'
            ? {
                theme: 'rose' as const,
                emoji: '🕵️',
                title: 'จอมบงการ (Insider) ชนะ!',
                subtitle: 'Insider ปั่นหัวและรอดจากการถูกโหวตสำเร็จ',
              }
            : {
                theme: 'slate' as const,
                emoji: '⌛',
                title: 'หมดเวลา — แพ้ยกโต๊ะ!',
                subtitle: 'ไม่มีใครทายคำลับได้ทันเวลาที่กำหนด',
              };

        const accusedPlayer = players.find(
          (p) => p.id === currentRoom.accusedPlayerId
        );

        const sortedPlayers = [...players].sort((a, b) => {
          const aScore =
            a.role === 'insider_traitor'
              ? 2
              : a.id === currentRoom.accusedPlayerId
              ? 1
              : 0;
          const bScore =
            b.role === 'insider_traitor'
              ? 2
              : b.id === currentRoom.accusedPlayerId
              ? 1
              : 0;
          return bScore - aScore;
        });

        const getShortInsiderRole = (role?: string) => {
          if (role === 'insider_traitor') return 'Insider';
          if (role === 'insider_master') return 'Master';
          return 'พลเมือง';
        };

        return (
          <motion.div
            key="insider-game-over"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-3"
          >
            <CompactVerdictHeader
              theme={headerCfg.theme}
              kicker="STEP 6 · สรุปผลการตัดสิน Insider"
              emoji={headerCfg.emoji}
              title={headerCfg.title}
              subtitle={headerCfg.subtitle}
              personalResult={
                myPlayer
                  ? {
                      won: myWon,
                      label: `${myWon ? '🎉 คุณชนะ' : '😅 คุณแพ้'} · ${myRoleMeta.emoji} ${getShortInsiderRole(myPlayer.role)}`,
                      pointsText: myWon ? 'ทีมชนะ' : 'ทีมแพ้',
                    }
                  : undefined
              }
              facts={[
                {
                  label: '🔑 คำศัพท์ลับ',
                  value: currentRoom.secretWord || '-',
                  sub: currentRoom.guesserPlayerName
                    ? `คนทายถูก: ${currentRoom.guesserPlayerName}`
                    : undefined,
                },
                {
                  label: '🕵️ จอมบงการ (Insider)',
                  value: insiderPlayer?.name || '-',
                  sub: accusedPlayer
                    ? `ถูกโหวตสูงสุด: ${accusedPlayer.name}`
                    : undefined,
                },
              ]}
            />

            <CompactVerdictRoster title={`เฉลยบทบาททุกคน (${players.length} คน)`}>
              {sortedPlayers.map((p) => {
                const isAccused = p.id === currentRoom.accusedPlayerId;
                const roleMeta = getRoleDetails(p.role);
                const votedForPlayer = players.find(
                  (t) => t.id === p.voteTargetId
                );
                const pWon =
                  (winnerTeam === 'commons' &&
                    (p.role === 'insider_common' ||
                      p.role === 'insider_master')) ||
                  (winnerTeam === 'insider' && p.role === 'insider_traitor');

                const statusNotes: string[] = [];
                if (pWon) statusNotes.push('ชนะ');
                if (isAccused) statusNotes.push('ถูกโหวตสูงสุด');

                return (
                  <ExpandableVerdictRow
                    key={p.id}
                    isExpanded={expandedPlayerId === p.id}
                    onToggle={() =>
                      setExpandedPlayerId((prev) => (prev === p.id ? null : p.id))
                    }
                    name={p.name}
                    isMe={p.id === currentUid}
                    avatarUrl={p.avatarUrl}
                    roleEmoji={roleMeta.emoji}
                    roleShort={getShortInsiderRole(p.role)}
                    statusNote={statusNotes.join(' · ') || undefined}
                    rightValue={
                      votedForPlayer
                        ? `โหวต ${votedForPlayer.name}`
                        : p.guesserJudgmentVote === 'yes_insider'
                        ? 'ใช่ Insider'
                        : p.guesserJudgmentVote === 'no_innocent'
                        ? 'บริสุทธิ์'
                        : '—'
                    }
                    rightTone={
                      isAccused ? 'alert' : pWon ? 'win' : 'neutral'
                    }
                    highlightTone={
                      p.role === 'insider_traitor'
                        ? 'accused'
                        : pWon
                        ? 'win'
                        : 'none'
                    }
                    details={[
                      { label: 'บทบาทเต็ม', value: roleMeta.titleTh },
                      {
                        label: 'ผลทีม',
                        value: pWon ? 'ฝ่ายชนะ' : 'ฝ่ายแพ้',
                      },
                      {
                        label: 'โหวตขั้นที่ 1',
                        value:
                          p.guesserJudgmentVote === 'yes_insider'
                            ? '👍 ชี้ว่าใช่ Insider'
                            : p.guesserJudgmentVote === 'no_innocent'
                            ? '👎 เชื่อว่าบริสุทธิ์'
                            : '—',
                      },
                      {
                        label: 'โหวตขั้นที่ 2',
                        value: votedForPlayer ? votedForPlayer.name : '—',
                      },
                    ]}
                  />
                );
              })}
            </CompactVerdictRoster>

            <button
              type="button"
              onClick={onPlayAgain}
              className="w-full py-3.5 px-6 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-sm rounded-2xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-2 min-h-[48px]"
            >
              <RotateCcw className="w-4 h-4 shrink-0" />
              <span>เล่นรอบต่อไป (สับการ์ด & สุ่มคำศัพท์ใหม่)</span>
            </button>
          </motion.div>
        );
      })()}
    </>
  );
};
