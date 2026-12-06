import React from 'react';
import { Palette, Smartphone, Tablet } from 'lucide-react';
import { FirestorePlayer, FirestoreRoom } from '../../firebase/tableService';
import { UserProfile } from '../../firebase/userService';
import { TabletopLobbyTemplate } from '../common/TabletopLobbyTemplate';

export interface HuesCuesLobbyProps {
  room: FirestoreRoom;
  players: FirestorePlayer[];
  currentUser: UserProfile;
  friends: UserProfile[];
  isLoading: boolean;
  isIpadBoardView: boolean;
  activeSpeakerMode: 'ipad' | 'host';
  isVoiceEnabled: boolean;
  isSfxEnabled: boolean;
  onToggleVoiceEnabled: () => void;
  onToggleSfxEnabled: () => void;
  onAddBot: () => void;
  onRemovePlayer: (playerId: string) => void;
  onStartGame: () => void;
  onOpenShareModal: () => void;
  onOpenRuleGuide: () => void;
  onOpenIpadModeHere: () => void;
  onSwitchBackToMobileSeat: () => void;
  onTestGmVoice: () => void;
  onToggleSpeakerMode: () => void;
  onInviteFriend: (friendUid: string) => void;
  onAddFriendSeat: (friend: UserProfile) => void;
}

const SEAT_SWATCH_CLASSES = [
  'bg-pink-500 text-white border-pink-300',
  'bg-amber-400 text-amber-950 border-amber-300',
  'bg-rose-500 text-white border-rose-300',
  'bg-teal-500 text-white border-teal-300',
  'bg-sky-500 text-white border-sky-300',
  'bg-violet-500 text-white border-violet-300',
  'bg-orange-400 text-orange-950 border-orange-300',
  'bg-emerald-500 text-white border-emerald-300',
  'bg-fuchsia-500 text-white border-fuchsia-300',
  'bg-indigo-500 text-white border-indigo-300',
];

export const HuesCuesLobby: React.FC<HuesCuesLobbyProps> = ({
  room,
  players,
  currentUser,
  friends,
  isLoading,
  isIpadBoardView,
  activeSpeakerMode,
  isVoiceEnabled,
  isSfxEnabled,
  onToggleVoiceEnabled,
  onToggleSfxEnabled,
  onAddBot,
  onRemovePlayer,
  onStartGame,
  onOpenShareModal,
  onOpenRuleGuide,
  onOpenIpadModeHere,
  onSwitchBackToMobileSeat,
  onTestGmVoice,
  onToggleSpeakerMode,
  onInviteFriend,
  onAddFriendSeat,
}) => {
  const isHost = room.hostId === currentUser.uid;

  return (
    <TabletopLobbyTemplate
      themeVariant="hues-cues"
      gameSlug="hues-cues"
      room={room}
      players={players}
      currentUser={currentUser}
      friends={friends}
      isLoading={isLoading}
      minPlayers={3}
      maxPlayers={10}
      allowStartBelowMinPlayers={true}
      canTriggerStart={isHost || isIpadBoardView}
      startButtonBelowMinLabel={`เริ่มเกม Hues & Cues (${players.length} คน · เสริมบอทให้ครบ 3 อัตโนมัติ)`}
      isIpadConnected={Boolean(room.hcIpadConnected)}
      activeSpeakerMode={activeSpeakerMode}
      isVoiceEnabled={isVoiceEnabled}
      isSfxEnabled={isSfxEnabled}
      onToggleVoiceEnabled={onToggleVoiceEnabled}
      onToggleSfxEnabled={onToggleSfxEnabled}
      kickerText="HUES & CUES · ทายสีจากคำใบ้ 480 เฉดสี"
      extraKickerMeta="รองรับ 3–10 คน"
      defaultRoomTitle={`โต๊ะทายสี Hues & Cues ของ ${room.hostName}`}
      subtitleText="ตั้งมือถือเป็นรีโมตเลือกพิกัดสี และเชื่อมต่อ iPad กลางโต๊ะเพื่อแสดงกระดานสี 480 ช่องแบบเรียลไทม์"
      guideButtonLabel="กติกา Hues & Cues"
      testVoiceButtonLabel="ทดสอบเสียงพากย์ GM ไทย & เอฟเฟกต์"
      ipadCardTitle="เชื่อมจอกลาง iPad กระดาน 480 สี"
      ipadCardSubtitle="วาง iPad กลางโต๊ะเพื่อแสดงเฉดสี 480 ช่อง และให้เพื่อนลาก/เลื่อนหมากพร้อมกัน"
      ipadCardDescription="นำ iPad มาสแกน QR Code นี้เพื่อเข้าโหมดกระดานกลางโดยอัตโนมัติ (ถอดเก้าอี้ผู้เล่นของ iPad ออกให้ทันที)"
      seatedSectionTitle="ผู้เล่นในโต๊ะทายสี"
      friendsInvitePromptText="เพื่อนที่แอดไว้ พร้อมชวนเข้าโต๊ะ:"
      startButtonReadyLabel={`เริ่มเกม Hues & Cues เลย! (${players.length} คน)`}
      waitingForHostText={`รอโฮสต์ (${room.hostName}) กดเริ่มเกม Hues & Cues...`}
      onAddBot={onAddBot}
      onRemovePlayer={onRemovePlayer}
      onStartGame={onStartGame}
      onOpenShareModal={onOpenShareModal}
      onOpenGuide={onOpenRuleGuide}
      onOpenIpadModeHere={onOpenIpadModeHere}
      onTestGmVoice={onTestGmVoice}
      onToggleSpeakerMode={onToggleSpeakerMode}
      onInviteFriend={onInviteFriend}
      onAddFriendSeat={onAddFriendSeat}
      renderPlayerBadge={(p, idx) => (
        <div
          className={`w-9 h-9 rounded-full border flex items-center justify-center text-xs font-black shrink-0 ${
            SEAT_SWATCH_CLASSES[idx % SEAT_SWATCH_CLASSES.length]
          }`}
        >
          {p.name.slice(0, 2).toUpperCase()}
        </div>
      )}
      resolvePlayerSubtitle={(p) =>
        p.isHost
          ? 'โฮสต์ห้อง · พร้อมเล่น'
          : p.id.startsWith('bot_')
          ? 'บอทซ้อมมือ AI'
          : 'พร้อมเล่นบนมือถือ'
      }
      renderRuleSettings={() => (
        <div className="space-y-2.5">
          <div className="p-3.5 rounded-2xl bg-white/90 border border-pink-200 flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0">
              <Palette className="w-4 h-4" />
            </div>
            <div className="text-xs text-slate-700 leading-relaxed">
              <div className="font-extrabold text-slate-900">
                ซิงค์สองทางแบบเรียลไทม์ (iPad ↔ มือถือทุกคน)
              </div>
              <div>
                ผู้ให้คำใบ้ดูสีเป้าหมายบนมือถือและใบ้คำ 1–2 คำ
                เพื่อนทุกคนใช้ปุ่มลูกศรหรือลากหมากบนจอ iPad เพื่อชิงกรอบคะแนน{' '}
                <strong className="text-pink-700">+3 / +2 / +1 แต้ม</strong>
              </div>
            </div>
          </div>

          {isIpadBoardView && (
            <div className="p-3.5 rounded-2xl bg-pink-50 border border-pink-300 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-pink-950">
                <Tablet className="w-4 h-4 text-pink-600 shrink-0" />
                <span>
                  เครื่องนี้กำลังตั้งค่าเป็นกระดานกลาง iPad (ถอดเก้าอี้ผู้เล่นแล้ว)
                </span>
              </div>
              <button
                type="button"
                onClick={onSwitchBackToMobileSeat}
                className="min-h-[38px] px-3 rounded-xl bg-white hover:bg-pink-100 border border-pink-300 text-pink-900 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>สลับกลับเป็นผู้เล่นบนมือถือ</span>
              </button>
            </div>
          )}
        </div>
      )}
    />
  );
};
