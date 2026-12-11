import React, { useState, useMemo } from 'react';
import {
  Sparkles,
  ArrowRight,
  Trophy,
  RefreshCw,
  CheckCircle2,
  Eye,
  MessageSquare,
  Loader2,
} from 'lucide-react';
import { FirestoreRoom, FirestorePlayer } from '../../firebase/table/types';
import {
  HUES_CUES_TILE_MAP,
  buildHuesCuesPlayerMarkerMap,
} from '../../data/huesCuesColors';

interface HuesCuesPlayerControlsProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  myUid: string;
  isIpadMode?: boolean;
  onSelectTargetColor: (tileId: string) => void | Promise<void>;
  onSubmitClue1: (clue1: string) => void | Promise<void>;
  onAdvanceToClue2: () => void | Promise<void>;
  onSubmitClue2: (clue2: string) => void | Promise<void>;
  onCalculateScores: () => void | Promise<unknown>;
  onStartNewRound: () => void | Promise<void>;
}

export const HuesCuesPlayerControls: React.FC<HuesCuesPlayerControlsProps> = ({
  room,
  players,
  myUid,
  isIpadMode = false,
  onSelectTargetColor,
  onSubmitClue1,
  onAdvanceToClue2,
  onSubmitClue2,
  onCalculateScores,
  onStartNewRound,
}) => {
  const [clue1Input, setClue1Input] = useState('');
  const [clue2Input, setClue2Input] = useState('');
  const [isSecretRevealed, setIsSecretRevealed] = useState(false);
  const [pendingAction, setPendingAction] = useState<
    'clue1' | 'clue2' | 'advance_clue2' | 'score' | 'new_round' | null
  >(null);

  const runLockedAction = async (
    key: 'clue1' | 'clue2' | 'advance_clue2' | 'score' | 'new_round',
    fn: () => void | Promise<unknown>
  ) => {
    if (pendingAction) return;
    setPendingAction(key);
    try {
      await Promise.resolve(fn());
    } finally {
      setPendingAction(null);
    }
  };

  const phase = room.status;
  const isClueGiver = !isIpadMode && room.hcClueGiverId === myUid;
  const isHost = room.hostId === myUid;

  const secretTile = room.hcSecretTileId
    ? HUES_CUES_TILE_MAP[room.hcSecretTileId]
    : null;
  const candidateIds = room.hcCandidateTileIds || (room.hcSecretTileId ? [room.hcSecretTileId] : []);

  const playerMarkerMap = useMemo(
    () => buildHuesCuesPlayerMarkerMap(players),
    [players]
  );

  const guesserPlayers = players.filter((p) => p.id !== room.hcClueGiverId);
  const guessesMap = room.hcGuesses || {};
  const placedCount = guesserPlayers.filter((p) => Boolean(guessesMap[p.id])).length;

  const handleClue1Submit = async (e: React.FormEvent, isSkipped: boolean = false) => {
    e.preventDefault();
    const finalClue = isSkipped ? '🗣️ พูดคุยด้วยเสียง (ไม่พิมพ์คำใบ้)' : (clue1Input.trim() || 'คำใบ้จากเสียง');
    await runLockedAction('clue1', () => onSubmitClue1(finalClue));
    setClue1Input('');
    setIsSecretRevealed(false);
  };

  const handleClue2Submit = async (e: React.FormEvent, isSkipped: boolean = false) => {
    e.preventDefault();
    const finalClue = isSkipped ? '🗣️ พูดคุยเพิ่มเติมด้วยเสียง' : (clue2Input.trim() || 'คำใบ้เพิ่มเติม');
    await runLockedAction('clue2', () => onSubmitClue2(finalClue));
    setClue2Input('');
  };

  return (
    <div className="w-full bg-white/95 backdrop-blur-md rounded-3xl p-4 sm:p-5 shadow-xl border border-amber-200/90 space-y-4">
      {/* Phase & Active Clue Banner */}
      <div className="pb-3 border-b border-amber-100 space-y-2">
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 font-semibold">
          <span>รอบที่ {room.hcRoundNumber || 1}</span>
          <span>·</span>
          <span>
            ผู้ให้คำใบ้:{' '}
            <strong className="text-amber-900">{room.hcClueGiverName || 'โฮสต์'}</strong>
          </span>
        </div>

        <div className="text-sm sm:text-base font-extrabold text-slate-900 font-display">
          {phase === 'hc_clue_1' &&
            (isClueGiver
              ? 'การ์ดสีลับของคุณ: มองกระดานไอแพดกลาง เลือกสี & ตั้งคำใบ้'
              : `รอ "${room.hcClueGiverName}" เลือกสีลับและให้คำใบ้...`)}
          {phase === 'hc_guess_1' && 'รอบทายสีครั้งที่ 1: เลือกช่องสีตามคำใบ้เพื่อน!'}
          {phase === 'hc_clue_2' &&
            (isClueGiver
              ? 'ให้คำใบ้เพิ่มเติมรอบที่ 2 (หรือพูดคุยด้วยเสียง)'
              : `รอ "${room.hcClueGiverName}" ให้คำใบ้เพิ่มเติมรอบที่ 2...`)}
          {phase === 'hc_guess_2' && 'รอบทายสีครั้งที่ 2: ปรับตำแหน่งหมากบนกระดาน!'}
          {phase === 'hc_scoring' && 'เฉลยสีเป้าหมาย & สรุปคะแนนรอบนี้'}
        </div>

        {/* Active Clue Display Box */}
        {(room.hcClue1 || room.hcClue2) && (
          <div className="p-3 bg-gradient-to-r from-amber-50 via-pink-50 to-rose-50 border border-amber-200 rounded-2xl space-y-1.5">
            {room.hcClue1 && (
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold text-slate-500">
                  คำใบ้ที่ 1:
                </span>
                <span className="text-sm font-black text-slate-900">
                  “{room.hcClue1}”
                </span>
              </div>
            )}
            {room.hcClue2 && (
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-200/60">
                <span className="text-[11px] font-bold text-pink-700">
                  คำใบ้ที่ 2:
                </span>
                <span className="text-sm font-black text-pink-900">
                  “{room.hcClue2}”
                </span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* CLUE GIVER SECRET CARD & INPUT (Hidden/Spoiler Toggle so neighbors don't peek & players look at iPad) */}
      {isClueGiver && !isIpadMode && (
        <div className="p-4 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-amber-700" />
              <span>การ์ดสีเป้าหมายลับ (มองกระดาน iPad เป็นหลัก)</span>
            </span>
            <button
              type="button"
              onClick={() => setIsSecretRevealed(!isSecretRevealed)}
              className="px-2.5 py-1 bg-amber-200 hover:bg-amber-300 text-amber-950 text-[11px] font-bold rounded-lg cursor-pointer transition-colors"
            >
              {isSecretRevealed ? 'ซ่อนการ์ดสีลับ' : '🔓 แตะเพื่อเปิดดูสี'}
            </button>
          </div>

          {isSecretRevealed ? (
            <div className="space-y-3 animate-fadeIn">
              {secretTile && (
                <div className="p-2.5 bg-white border border-stone-200 rounded-xl flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-6 h-6 rounded-md border border-stone-200 shrink-0"
                      style={{ backgroundColor: secretTile.hex }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-bold text-slate-700 truncate">
                      สีเป้าหมายที่เลือก:
                    </span>
                  </div>
                  <span className="font-mono text-xs font-black px-2 py-0.5 bg-slate-100 rounded-lg text-slate-900 tabular-nums shrink-0">
                    พิกัด {secretTile.id}
                  </span>
                </div>
              )}

              {/* 4 Candidate Color Swatches — 100% true color on uniform white matte (zero opacity shift, zero dark-frame contrast illusion) */}
              <div className="grid grid-cols-4 gap-2">
                {candidateIds.map((cid) => {
                  const t = HUES_CUES_TILE_MAP[cid];
                  if (!t) return null;
                  const isSelected = room.hcSecretTileId === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      disabled={phase !== 'hc_clue_1'}
                      aria-pressed={isSelected}
                      onClick={() => onSelectTargetColor(cid)}
                      className={`relative p-1.5 rounded-xl bg-white text-center transition-[border-color,box-shadow] duration-150 cursor-pointer disabled:cursor-default ${
                        isSelected
                          ? 'border-2 border-slate-900 ring-2 ring-slate-900/20 shadow-sm'
                          : 'border border-stone-200 hover:border-slate-400'
                      }`}
                    >
                      {isSelected && (
                        <span
                          aria-label="สีที่เลือกอยู่"
                          className="absolute -top-2 -right-2 z-10 w-5 h-5 rounded-full bg-slate-900 text-white flex items-center justify-center shadow-sm border-2 border-white"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </span>
                      )}
                      <div
                        className="w-full aspect-square rounded-lg mb-1.5"
                        style={{ backgroundColor: t.hex }}
                      />
                      <span
                        className={`text-[11px] font-mono tabular-nums block leading-tight ${
                          isSelected
                            ? 'font-black text-slate-950'
                            : 'font-bold text-slate-600'
                        }`}
                      >
                        {t.id}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div
              onClick={() => setIsSecretRevealed(true)}
              className="p-4 bg-amber-100/70 border-2 border-dashed border-amber-300 rounded-2xl text-center cursor-pointer hover:bg-amber-100 transition-colors"
            >
              <p className="text-xs font-bold text-amber-900">
                🔒 ซ่อนสีเป้าหมายไว้เพื่อความตื่นเต้น
              </p>
              <p className="text-[11px] text-amber-700 mt-0.5">
                แตะตรงนี้หากต้องการตรวจสอบสีลับของคุณ (ดูที่กระดานกลางร่วมกัน)
              </p>
            </div>
          )}

          {/* Phase hc_clue_1 Form (Optional text or Quick Voice Skip) */}
          {phase === 'hc_clue_1' && (
            <form onSubmit={handleClue1Submit} className="space-y-2.5 pt-1">
              <label className="block text-xs font-bold text-slate-700">
                พิมพ์คำใบ้ (หรือกดข้ามหากพูดคุยกันด้วยเสียงในห้อง):
              </label>
              <input
                type="text"
                value={clue1Input}
                onChange={(e) => setClue1Input(e.target.value)}
                placeholder="พิมพ์คำใบ้ หรือเว้นว่างไว้..."
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  disabled={Boolean(pendingAction)}
                  className="flex-1 py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  {pendingAction === 'clue1' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>{pendingAction === 'clue1' ? 'กำลังส่งคำใบ้...' : 'ส่งคำใบ้'}</span>
                </button>
                <button
                  type="button"
                  disabled={Boolean(pendingAction)}
                  onClick={(e) => handleClue1Submit(e as unknown as React.FormEvent, true)}
                  className="px-3 py-2.5 bg-white hover:bg-amber-100 disabled:opacity-60 text-amber-900 border border-amber-300 font-bold text-xs rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                >
                  🗣️ ข้าม (ใช้เสียงพูด)
                </button>
              </div>
            </form>
          )}

          {/* Phase hc_clue_2 Form */}
          {phase === 'hc_clue_2' && (
            <form onSubmit={handleClue2Submit} className="space-y-2.5 pt-1">
              <label className="block text-xs font-bold text-slate-700">
                คำใบ้เพิ่มเติมรอบที่ 2 (หรือใช้เสียงพูดคุย):
              </label>
              <input
                type="text"
                value={clue2Input}
                onChange={(e) => setClue2Input(e.target.value)}
                placeholder="พิมพ์คำใบ้เพิ่มเติม หรือเว้นว่าง..."
                className="w-full px-3.5 py-2.5 bg-white border border-amber-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="submit"
                    disabled={Boolean(pendingAction)}
                    className="flex-1 py-2.5 bg-pink-500 hover:bg-pink-400 disabled:opacity-60 text-white font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
                  >
                    {pendingAction === 'clue2' ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <MessageSquare className="w-4 h-4" />
                    )}
                    <span>{pendingAction === 'clue2' ? 'กำลังส่งคำใบ้...' : 'ส่งคำใบ้รอบ 2'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(pendingAction)}
                    onClick={(e) => handleClue2Submit(e as unknown as React.FormEvent, true)}
                    className="px-3 py-2.5 bg-white hover:bg-pink-50 disabled:opacity-60 text-pink-900 border border-pink-300 font-bold text-xs rounded-xl transition-colors cursor-pointer whitespace-nowrap"
                  >
                    🗣️ ข้าม (ใช้เสียง)
                  </button>
                </div>
                <button
                  type="button"
                  disabled={Boolean(pendingAction)}
                  onClick={() => runLockedAction('score', onCalculateScores)}
                  className="w-full py-2 bg-white hover:bg-emerald-50 disabled:opacity-60 text-emerald-800 border border-emerald-300 font-bold text-xs rounded-xl transition-all cursor-pointer"
                >
                  {pendingAction === 'score' ? 'กำลังคำนวณคะแนน...' : 'ข้ามไปเปิดเผยเฉลยเลย'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Progression Controls During Guessing & Scoring */}
      {(phase === 'hc_guess_1' || phase === 'hc_guess_2' || phase === 'hc_scoring') && (
        <div className="space-y-2.5">
          {phase !== 'hc_scoring' && (
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">
                ผู้เล่นวางหมากแล้ว:
              </span>
              <span className="font-mono font-black text-emerald-700">
                {placedCount} / {guesserPlayers.length} คน
              </span>
            </div>
          )}

          {phase === 'hc_guess_1' && (isClueGiver || isHost || isIpadMode) && (
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={Boolean(pendingAction)}
                onClick={() => runLockedAction('advance_clue2', onAdvanceToClue2)}
                className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-extrabold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {pendingAction === 'advance_clue2' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <ArrowRight className="w-4 h-4" />
                )}
                <span>
                  {pendingAction === 'advance_clue2'
                    ? 'กำลังเปลี่ยนเฟส...'
                    : 'ไปตั้งคำใบ้ที่ 2 (2 คำ)'}
                </span>
              </button>
              <button
                type="button"
                disabled={Boolean(pendingAction)}
                onClick={() => runLockedAction('score', onCalculateScores)}
                className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                {pendingAction === 'score' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Trophy className="w-4 h-4" />
                )}
                <span>
                  {pendingAction === 'score'
                    ? 'กำลังคำนวณคะแนน...'
                    : 'เปิดเผยกรอบคะแนน 3×3 ทันที'}
                </span>
              </button>
            </div>
          )}

          {phase === 'hc_guess_2' && (isClueGiver || isHost || isIpadMode) && (
            <button
              type="button"
              disabled={Boolean(pendingAction)}
              onClick={() => runLockedAction('score', onCalculateScores)}
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {pendingAction === 'score' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trophy className="w-4 h-4" />
              )}
              <span>
                {pendingAction === 'score'
                  ? 'กำลังคำนวณคะแนน...'
                  : 'เปิดเผยกรอบคะแนน 3×3 & สรุปแต้ม'}
              </span>
            </button>
          )}

          {phase === 'hc_scoring' && (isHost || isClueGiver || isIpadMode) && (
            <button
              type="button"
              disabled={Boolean(pendingAction)}
              onClick={() => runLockedAction('new_round', onStartNewRound)}
              className="w-full py-3 bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-amber-950 font-extrabold text-xs sm:text-sm rounded-xl shadow-sm transition-all cursor-pointer inline-flex items-center justify-center gap-2"
            >
              {pendingAction === 'new_round' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw className="w-4 h-4" />
              )}
              <span>
                {pendingAction === 'new_round'
                  ? 'กำลังเริ่มรอบใหม่...'
                  : 'เริ่มรอบถัดไป (ผลัดเปลี่ยนผู้ให้คำใบ้)'}
              </span>
            </button>
          )}
        </div>
      )}

      {/* Live Player Placements & Scoreboard */}
      <div className="space-y-2 pt-2 border-t border-amber-100">
        <div className="text-xs font-extrabold text-slate-800 flex items-center justify-between">
          <span>ตารางคะแนนผู้เล่นในโต๊ะ</span>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">
            {players.length} คน
          </span>
        </div>

        <div className="bg-white border border-amber-200/80 rounded-2xl divide-y divide-amber-100/80 overflow-hidden">
          {[...players]
            .sort(
              (a, b) =>
                (room.hcScores?.[b.id] || 0) - (room.hcScores?.[a.id] || 0)
            )
            .map((p, idx) => {
              const totalScore = room.hcScores?.[p.id] || 0;
              const roundPts = room.hcRoundScores?.[p.id] || 0;
              const isGiver = p.id === room.hcClueGiverId;
              const guess = guessesMap[p.id];
              const guessedTile = guess
                ? HUES_CUES_TILE_MAP[guess.tileId]
                : undefined;
              const marker = playerMarkerMap[p.id];
              const badgeLabel =
                marker?.badgeLabel || p.name.slice(0, 1).toUpperCase();

              return (
                <div
                  key={p.id}
                  className={`px-3 py-2.5 flex items-center justify-between gap-2 ${
                    isGiver ? 'bg-amber-50/70' : 'bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <span className="w-5 text-center font-mono tabular-nums text-[11px] font-bold text-slate-400 shrink-0">
                      #{idx + 1}
                    </span>
                    <div
                      className="w-7 h-7 rounded-full font-black text-[11px] flex items-center justify-center shrink-0 border-2 ring-1 ring-slate-950/20 shadow-2xs"
                      style={{
                        backgroundColor: marker?.bg || '#111827',
                        color: marker?.text || '#FFFFFF',
                        borderColor: marker?.ring || '#FFFFFF',
                      }}
                      title={`สีหมากประจำตัว: ${marker?.labelTh || ''}`}
                    >
                      {badgeLabel}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-bold text-slate-900 truncate flex items-center gap-1">
                        <span className="truncate">{p.name}</span>
                        {isGiver && (
                          <span className="text-[10px] font-bold text-amber-800 shrink-0">
                            · ผู้ใบ้สี
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate flex items-center gap-1">
                        {isGiver ? (
                          <span>รอรับโบนัสตามคนทายถูก</span>
                        ) : guess ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            {guessedTile && (
                              <span
                                className="w-2.5 h-2.5 rounded-xs border border-black/20 shrink-0"
                                style={{ backgroundColor: guessedTile.hex }}
                              />
                            )}
                            <span className="font-mono">ช่อง {guess.tileId}</span>
                          </span>
                        ) : (
                          <span>กำลังเลือกสี...</span>
                        )}
                        {phase === 'hc_scoring' && roundPts > 0 && (
                          <span className="text-rose-700 font-mono tabular-nums font-bold">
                            · +{roundPts}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono tabular-nums font-extrabold text-sm text-amber-900">
                      {totalScore}
                    </span>{' '}
                    <span className="text-[11px] font-semibold text-slate-500">
                      แต้ม
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
};
