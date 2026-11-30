import React, { useState, useEffect } from 'react';
import {
  BookOpen,
  Eye,
  EyeOff,
  CheckCircle2,
  ArrowRight,
  Hand,
  Smartphone,
  Volume2,
  Bot,
} from 'lucide-react';
import {
  FirestoreRoom,
  FirestorePlayer,
  isDetectiveBotPlayer,
} from '../../firebase/tableService';
import { InGameRolePrivacyBar } from '../common/InGameRolePrivacyBar';
import { thaiGameMaster } from '../../utils/thaiGameMasterTTS';

export interface DetectiveClubCardRoundsStepProps {
  currentRoom: FirestoreRoom;
  players: FirestorePlayer[];
  orderedPlayers: FirestorePlayer[];
  myPlayer?: FirestorePlayer;
  currentUid: string;
  roundNumber: number;
  isMeActivePlayer: boolean;
  isConspirator: boolean;
  isHost: boolean;
  isLoading: boolean;
  roleBadgeLabel: string;
  secretWordDisplay: string;
  onConfirmCardPlaced: (playerId: string) => Promise<void>;
  onAdvanceCardRound: (target: 2 | 'discussion') => Promise<void>;
}

export const DetectiveClubCardRoundsStep: React.FC<
  DetectiveClubCardRoundsStepProps
> = ({
  currentRoom,
  players,
  orderedPlayers,
  myPlayer,
  currentUid,
  roundNumber,
  isMeActivePlayer,
  isConspirator,
  isHost,
  isLoading,
  roleBadgeLabel,
  secretWordDisplay,
  onConfirmCardPlaced,
  onAdvanceCardRound,
}) => {
  // Default notebook to CLOSED so neighbors at the physical table cannot peek at the screen
  const [isPeekingNotebook, setIsPeekingNotebook] = useState<boolean>(false);

  const cardRound = currentRoom.dcCardRound || 1;
  const placedIds = currentRoom.dcCardPlacedPlayerIds || [];

  // Re-shield notebook when phase, round, or cardRound changes
  useEffect(() => {
    setIsPeekingNotebook(false);
  }, [currentRoom.status, roundNumber, cardRound]);

  // Filter connected players inside ordered list
  const connectedOrderedPlayers = orderedPlayers.filter((p) =>
    players.some((connected) => connected.id === p.id)
  );
  const turnOrderIds = connectedOrderedPlayers.map((p) => p.id);

  // Derive current turn from first unplaced human in order, falling back to dcTurnIndex
  const unplacedInOrder = turnOrderIds.find((id) => !placedIds.includes(id));
  const rawTurnIndex = currentRoom.dcTurnIndex ?? 0;
  const currentTurnPlayerId =
    unplacedInOrder || turnOrderIds[rawTurnIndex] || turnOrderIds[0] || '';
  const currentTurnPlayer = connectedOrderedPlayers.find(
    (p) => p.id === currentTurnPlayerId
  );

  const isMyCardTurn = currentTurnPlayerId === currentUid;
  const haveIPlacedThisRound = placedIds.includes(currentUid);

  return (
    <div className="space-y-5">
      {/* Privacy Shield Bar */}
      <InGameRolePrivacyBar
        roleTitle={roleBadgeLabel}
        secretWordLabel="สมุดโน้ตของคุณ"
        secretWordValue={secretWordDisplay}
        accentTheme="amber"
        extraHint={
          isConspirator
            ? 'คุณไม่รู้คำลับ! ดูไพ่จริงบนโต๊ะแล้ววางไพ่เนียนตามน้ำ'
            : 'เลือกไพ่จริงในมือที่ตรงกับคำศัพท์ลับนี้วางหงายหน้าตัวเอง'
        }
      />

      {/* Step Header */}
      <div className="p-4 bg-amber-500 text-amber-950 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-sm">
        <div className="flex items-center gap-2 font-black text-xs uppercase tracking-wider">
          <span className="px-2 py-1 bg-amber-700 text-white rounded-lg">
            STEP 2 · รอบไพ่ใบที่ {cardRound}/2
          </span>
          <span>เวียนวางไพ่รูปภาพจริงหงายบนโต๊ะ (ใบที่ {cardRound})</span>
        </div>
        <span className="text-xs font-bold bg-amber-600/30 px-2.5 py-1 rounded-lg">
          วางแล้ว {placedIds.length}/{connectedOrderedPlayers.length} คน
        </span>
      </div>

      {/* Hybrid Physical vs Digital Cue Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-3.5 bg-amber-50 border border-amber-300 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-amber-400 text-amber-950 rounded-xl shrink-0">
            <Hand className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-amber-950 block">
              🃏 ทำบนโต๊ะจริง (Physical Table)
            </span>
            <span className="text-slate-700">
              เมื่อถึงคิวคุณ ให้หยิบไพ่รูปภาพจริงจากมือ 1 ใบ{' '}
              <strong>วางหงายไว้บนโต๊ะหน้าตัวเอง</strong> (ยังไม่ต้องพูดอธิบายใดๆ)
            </span>
          </div>
        </div>
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-start gap-3">
          <span className="p-2 bg-emerald-600 text-white rounded-xl shrink-0">
            <Smartphone className="w-4 h-4" />
          </span>
          <div className="text-xs">
            <span className="font-black text-emerald-950 block">
              📱 กดในมือถือ (Digital App)
            </span>
            <span className="text-slate-700">
              1. แอบเปิดดูสมุดโน้ตส่วนตัวด้านล่าง · 2. เมื่อวางไพ่จริงบนโต๊ะเสร็จแล้ว
              ให้กดปุ่ม <strong>&ldquo;ยืนยันวางไพ่ใบที่ {cardRound} แล้ว&rdquo;</strong>
            </span>
          </div>
        </div>
      </div>

      {/* Secret Digital Notebook Card (Shielded by Default!) */}
      <div className="p-5 sm:p-6 bg-gradient-to-br from-amber-50 via-white to-stone-50 border-2 border-amber-300 rounded-3xl space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-600" />
            <div>
              <h3 className="text-sm font-black text-slate-900">
                สมุดโน้ตลับดิจิทัลส่วนตัวของคุณ
              </h3>
              <p className="text-[11px] text-slate-500">
                ระวังอย่าให้เพื่อนข้างๆ มองเห็นหน้าจอขณะเปิดสมุดโน้ต
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsPeekingNotebook((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold rounded-xl transition-all cursor-pointer shadow-2xs ${
              isPeekingNotebook
                ? 'bg-slate-800 text-white hover:bg-slate-700'
                : 'bg-amber-400 hover:bg-amber-300 text-amber-950'
            }`}
          >
            {isPeekingNotebook ? (
              <>
                <EyeOff className="w-4 h-4" />
                <span>ปิดซ่อนสมุดโน้ต</span>
              </>
            ) : (
              <>
                <Eye className="w-4 h-4" />
                <span>แตะเพื่อแอบเปิดดูสมุดโน้ต</span>
              </>
            )}
          </button>
        </div>

        {isPeekingNotebook ? (
          <div className="p-6 bg-amber-100/60 border border-amber-300/80 rounded-2xl text-center space-y-2">
            {isConspirator ? (
              <div className="space-y-2">
                <span className="text-xs font-mono font-black text-rose-800 bg-rose-100 border border-rose-300 px-3 py-1 rounded-xl uppercase tracking-wider inline-block">
                  🎭 บทบาทของคุณ: CONSPIRATOR (ผู้สมรู้ร่วมคิด / คนแอบเนียน)
                </span>
                <div className="text-2xl sm:text-3xl font-black text-slate-500 italic py-2">
                  [ หน้ากระดาษว่างเปล่า — ไม่มีคำศัพท์ ]
                </div>
                <p className="text-xs text-rose-950 max-w-md mx-auto font-semibold leading-relaxed">
                  คุณไม่รู้คำศัพท์ลับในรอบนี้!
                  สังเกตไพ่รูปภาพจริงที่ผู้ตั้งโจทย์และคนก่อนหน้าวางหงายอยู่บนโต๊ะ
                  แล้วเลือกไพ่จริงในมือคุณที่ดูเนียนเข้าพวกที่สุดวางตามน้ำไป!
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                <span className="text-xs font-mono font-bold text-emerald-900 bg-emerald-100 border border-emerald-300 px-3 py-1 rounded-xl uppercase tracking-wider inline-block">
                  {isMeActivePlayer
                    ? '👑 บทบาทของคุณ: ผู้ตั้งโจทย์ (INFORMER)'
                    : '🕵️ บทบาทของคุณ: นักสืบ (DETECTIVE)'}
                </span>
                <div className="text-2xl sm:text-4xl font-black text-amber-950 py-2 tracking-wide">
                  &ldquo;{myPlayer?.dcNotebookWord || currentRoom.dcSecretWord}&rdquo;
                </div>
                <p className="text-xs text-slate-700 max-w-md mx-auto font-medium">
                  เลือกไพ่รูปภาพจริงจากมือ 1 ใบที่สื่อถึงคำว่า{' '}
                  <strong>
                    &ldquo;{myPlayer?.dcNotebookWord || currentRoom.dcSecretWord}&rdquo;
                  </strong>{' '}
                  วางหงายไว้บนโต๊ะหน้าตัวเอง
                </p>
              </div>
            )}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setIsPeekingNotebook(true)}
            className="w-full p-6 bg-stone-100 hover:bg-amber-50/70 border-2 border-dashed border-amber-300 rounded-2xl text-center space-y-1 transition cursor-pointer"
          >
            <div className="text-sm font-black text-slate-800">
              🔒 สมุดโน้ตถูกปิดซ่อนไว้เพื่อป้องกันคนข้างๆ แอบมอง
            </div>
            <div className="text-xs text-amber-800 font-semibold">
              กดที่นี่เพื่อแอบเปิดดูบทบาทและคำศัพท์ลับในสมุดของคุณ
            </div>
          </button>
        )}
      </div>

      {/* Interactive Turn-by-Turn Physical Card Placement Tracker */}
      <div className="p-5 sm:p-6 bg-white border border-amber-200 rounded-3xl space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-100 pb-3">
          <div>
            <h4 className="text-sm font-black text-slate-900">
              ลำดับการวางไพ่จริงบนโต๊ะ (รอบใบที่ {cardRound}/2)
            </h4>
            <p className="text-xs text-slate-500">
              วางไพ่รูปภาพจริงหงายหน้าตัวเองทีละคนตามลำดับ
              เพื่อให้คนถัดไปได้เห็นไพ่บนโต๊ะก่อนเลือกวาง (บอทซ้อมมือระบบจะวางให้อัตโนมัติ)
            </p>
          </div>
          {isHost && currentTurnPlayer && (
            <button
              type="button"
              onClick={() =>
                thaiGameMaster.speakDetectivePlayerCardTurn(
                  cardRound,
                  currentTurnPlayer.name,
                  roundNumber
                )
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-bold cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5 text-amber-600" />
              <span>เรียกชื่อคิวซ้ำ</span>
            </button>
          )}
        </div>

        {/* Current Turn Callout Action Box */}
        {currentTurnPlayer && (
          <div
            className={`p-4 rounded-2xl border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              isMyCardTurn
                ? 'bg-amber-100/90 border-amber-500 text-amber-950'
                : 'bg-stone-50 border-amber-200 text-slate-800'
            }`}
          >
            <div className="space-y-0.5">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-amber-800">
                {isMyCardTurn
                  ? '🎯 ถึงตาคุณวางไพ่บนโต๊ะจริงแล้ว!'
                  : `⏳ กำลังรอคิววางไพ่ใบที่ ${cardRound}`}
              </div>
              <div className="text-sm sm:text-base font-black">
                คิวปัจจุบัน: คุณ {currentTurnPlayer.name}{' '}
                {currentTurnPlayer.id === currentRoom.dcActivePlayerId
                  ? '(ผู้ตั้งโจทย์)'
                  : ''}
              </div>
              <p className="text-xs text-slate-600">
                หยิบไพ่รูปภาพจริงใบที่ {cardRound} จากมือวางหงายบนโต๊ะหน้าตัวเอง
                แล้วกดปุ่มยืนยันด้านขวา
              </p>
            </div>

            {(isMyCardTurn || isHost || isMeActivePlayer) && (
              <button
                type="button"
                disabled={isLoading}
                onClick={() => onConfirmCardPlaced(currentTurnPlayer.id)}
                className="px-5 py-3 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs sm:text-sm rounded-xl transition-all shadow-md cursor-pointer shrink-0 flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isMyCardTurn
                    ? `🃏 ฉันวางไพ่ใบที่ ${cardRound} บนโต๊ะแล้ว!`
                    : `✓ ยืนยันแทนคุณ ${currentTurnPlayer.name}`}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Ordered Table Seats Progress Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {connectedOrderedPlayers.map((p, idx) => {
            const hasPlacedCurrent = placedIds.includes(p.id);
            const isCurrentTurn = p.id === currentTurnPlayerId && !hasPlacedCurrent;
            const isPlayerInformer = p.id === currentRoom.dcActivePlayerId;
            const isBot = isDetectiveBotPlayer(p);
            const cardsOnTableCount =
              cardRound === 1
                ? hasPlacedCurrent
                  ? 1
                  : 0
                : hasPlacedCurrent
                ? 2
                : 1;

            return (
              <div
                key={p.id}
                className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                  isCurrentTurn
                    ? 'bg-amber-50 border-amber-400 ring-2 ring-amber-200'
                    : hasPlacedCurrent
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-stone-50/70 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-7 h-7 rounded-xl font-mono font-bold text-xs flex items-center justify-center shrink-0 ${
                      isCurrentTurn
                        ? 'bg-amber-500 text-white'
                        : hasPlacedCurrent
                        ? 'bg-emerald-600 text-white'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    #{idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs sm:text-sm font-extrabold text-slate-900 truncate flex items-center gap-1.5">
                      <span className="truncate">{p.name}</span>
                      {isPlayerInformer && (
                        <span className="text-[10px] font-bold bg-amber-200 text-amber-900 px-1.5 py-0.5 rounded shrink-0">
                          ผู้ตั้งโจทย์
                        </span>
                      )}
                      {isBot && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-bold bg-slate-200 text-slate-700 px-1.5 py-0.5 rounded shrink-0">
                          <Bot className="w-2.5 h-2.5" />
                          <span>บอท</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {hasPlacedCurrent
                        ? `✓ วางไพ่ใบที่ ${cardRound} บนโต๊ะแล้ว`
                        : isCurrentTurn
                        ? `👉 กำลังเลือกไพ่ใบที่ ${cardRound} วางบนโต๊ะ...`
                        : 'รอคิววางไพ่'}
                    </div>
                  </div>
                </div>

                {/* Visual Physical Cards on Table Counter */}
                <div className="flex items-center gap-1 shrink-0">
                  <span
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                      cardsOnTableCount >= 1
                        ? 'bg-amber-100 border-amber-300 text-amber-950'
                        : 'bg-slate-100 border-slate-200 text-slate-400'
                    }`}
                  >
                    🃏 ใบ 1
                  </span>
                  <span
                    className={`px-2 py-1 rounded-lg text-[11px] font-mono font-bold border ${
                      cardsOnTableCount >= 2
                        ? 'bg-amber-100 border-amber-300 text-amber-950'
                        : 'bg-slate-100 border-slate-200 text-slate-400'
                    }`}
                  >
                    🃏 ใบ 2
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Allow self-confirm if a player placed slightly out of turn, plus Host fast-forward */}
        <div className="pt-3 border-t border-amber-100 flex flex-wrap items-center justify-between gap-2">
          {!isMyCardTurn && !haveIPlacedThisRound ? (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => onConfirmCardPlaced(currentUid)}
              className="px-3.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-300 font-bold text-xs rounded-xl cursor-pointer transition"
            >
              ✓ ฉันวางไพ่ใบที่ {cardRound} บนโต๊ะแล้ว
            </button>
          ) : (
            <span className="text-[11px] text-slate-500">
              เมื่อทุกคนกดยืนยันครบ ระบบจะเปลี่ยนไพ่รอบถัดไปให้อัตโนมัติ
            </span>
          )}

          {(isHost || isMeActivePlayer) && (
            <div>
              {cardRound === 1 ? (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => onAdvanceCardRound(2)}
                  className="px-4 py-2 bg-amber-100 hover:bg-amber-200 text-amber-950 font-bold text-xs rounded-xl transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <span>ข้ามไปรอบวางไพ่ใบที่ 2 ทันที</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => onAdvanceCardRound('discussion')}
                  className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-amber-950 font-black text-xs rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5"
                >
                  <span>ทุกคนวางครบ 2 ใบแล้ว → เฉลยคำลับ &amp; เริ่มอธิบาย!</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
