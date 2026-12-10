import React, { useState } from 'react';
import {
  Users,
  UserPlus,
  Search,
  Check,
  X,
  Copy,
  Send,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Edit3,
  Camera,
  QrCode,
  Lock,
} from 'lucide-react';
import { BaseModal } from '../ui/BaseModal';
import {
  UserProfile,
  FriendRequestDoc,
  RoomInviteDoc,
  findUsersByQuery,
  sendFriendRequest,
  respondToFriendRequest,
  registerOrUpdateUserProfile,
  updateAccountPin,
  updateUserAvatar,
} from '../../firebase/userService';
import { AvatarPickerModal } from '../profile/AvatarPickerModal';
import { FriendQrScannerModal } from './FriendQrScannerModal';

interface FriendManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  friends: UserProfile[];
  incomingRequests: FriendRequestDoc[];
  outgoingRequests: FriendRequestDoc[];
  roomInvites?: RoomInviteDoc[];
  onProfileUpdated: (updated: UserProfile) => void;
  onInviteFriendToActiveRoom?: (friend: UserProfile) => Promise<void>;
  onAcceptRoomInvite?: (invite: RoomInviteDoc) => Promise<void> | void;
  onDismissRoomInvite?: (inviteId: string) => Promise<void> | void;
  activeRoomCode?: string;
}

export const FriendManagerModal: React.FC<FriendManagerModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  friends,
  incomingRequests,
  outgoingRequests,
  roomInvites = [],
  onProfileUpdated,
  onInviteFriendToActiveRoom,
  onAcceptRoomInvite,
  onDismissRoomInvite,
  activeRoomCode,
}) => {
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<UserProfile[]>([]);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);

  // Account Name & PIN Edit State
  const [isEditingName, setIsEditingName] = useState<boolean>(false);
  const [newNameInput, setNewNameInput] = useState<string>(currentUser.accountName);
  const [isEditingPin, setIsEditingPin] = useState<boolean>(false);
  const [newPinInput, setNewPinInput] = useState<string>('');
  const [isAvatarModalOpen, setIsAvatarModalOpen] = useState<boolean>(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState<boolean>(false);

  const handleSaveAvatar = async (avatarUrl: string) => {
    try {
      const updated = await updateUserAvatar(currentUser.uid, avatarUrl);
      if (updated) {
        onProfileUpdated(updated);
        setStatusMessage('อัปเดตรูปโปรไฟล์ของคุณเรียบร้อยแล้ว!');
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกรูปโปรไฟล์ได้'
      );
    }
  };

  const handleCopyMyCode = () => {
    navigator.clipboard.writeText(currentUser.friendCode);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleSaveAccountName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newNameInput.trim()) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await registerOrUpdateUserProfile(
        currentUser.uid,
        newNameInput.trim()
      );
      onProfileUpdated(updated);
      setIsEditingName(false);
      setStatusMessage(`เปลี่ยนชื่อบัญชีเป็น "${updated.accountName}" เรียบร้อยแล้ว`);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถเปลี่ยนชื่อบัญชีได้'
      );
    }
  };

  const handleSaveAccountPin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const updated = await updateAccountPin(currentUser.uid, newPinInput);
      if (updated) {
        onProfileUpdated(updated);
      }
      setIsEditingPin(false);
      setNewPinInput('');
      setStatusMessage('อัปเดตรหัส PIN 4 หลักสำหรับบัญชีของคุณเรียบร้อยแล้ว!');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกรหัส PIN ได้'
      );
    }
  };

  const handleSearchUsers = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const found = await findUsersByQuery(searchQuery, currentUser.uid);
      setSearchResults(found);
      if (found.length === 0) {
        setErrorMessage(
          `ไม่พบผู้ใช้ที่มีชื่อหรือรหัส "${searchQuery.trim()}" ในฐานข้อมูล`
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'เกิดข้อผิดพลาดในการค้นหาเพื่อน'
      );
    } finally {
      setIsSearching(false);
    }
  };

  const handleSendRequest = async (target: UserProfile) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await sendFriendRequest(currentUser, target);
      setStatusMessage(
        `ส่งคำขอเป็นเพื่อนไปยัง "${target.accountName}" เรียบร้อยแล้ว! รออีกฝ่ายกดรับแอด`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถส่งคำขอเป็นเพื่อนได้'
      );
    }
  };

  const handleRespondRequest = async (
    req: FriendRequestDoc,
    accept: boolean
  ) => {
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await respondToFriendRequest(req, accept);
      setStatusMessage(
        accept
          ? `คุณและ "${req.fromName}" เป็นเพื่อนกันแล้ว! สามารถชวนเข้าห้องเล่นบอร์ดเกมด้วยกันได้ทันที`
          : `ปฏิเสธคำขอเป็นเพื่อนจาก "${req.fromName}" แล้ว`
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'ไม่สามารถดำเนินการคำขอเป็นเพื่อนได้'
      );
    }
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      icon={<Users className="w-4 h-4 text-amber-950" />}
      title={`บัญชีของ ${currentUser.accountName} · เพื่อน (${friends.length})`}
      maxWidth="xl"
    >
      <div className="space-y-3 min-w-0">
        {/* My Account Card */}
        <div className="p-3 sm:p-3.5 bg-amber-50/80 border border-amber-200 rounded-2xl space-y-2.5 min-w-0">
          <div className="flex items-center gap-3 min-w-0">
            {/* Avatar with Camera badge */}
            <div className="relative shrink-0">
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(true)}
                className="w-12 h-12 rounded-full border-2 border-amber-300 shadow-2xs overflow-hidden bg-amber-100 flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
                title="แตะเพื่อเปลี่ยนรูปโปรไฟล์"
                aria-label="แตะเพื่อเปลี่ยนรูปโปรไฟล์"
              >
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.accountName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span className="text-sm font-black text-amber-900">
                    {currentUser.accountName.slice(0, 2).toUpperCase()}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setIsAvatarModalOpen(true)}
                className="absolute -bottom-1 -right-1 p-1 bg-amber-400 hover:bg-amber-300 text-amber-950 rounded-full border border-white shadow-2xs cursor-pointer"
                title="เปลี่ยนรูปโปรไฟล์"
                aria-label="เปลี่ยนรูปโปรไฟล์"
              >
                <Camera className="w-2.5 h-2.5" />
              </button>
            </div>

            <div className="flex-1 min-w-0 space-y-1">
              {isEditingName ? (
                <form
                  onSubmit={handleSaveAccountName}
                  className="flex items-center gap-1.5 min-w-0"
                >
                  <input
                    type="text"
                    value={newNameInput}
                    onChange={(e) => setNewNameInput(e.target.value)}
                    maxLength={40}
                    className="w-0 flex-1 min-w-0 px-2.5 py-1 bg-white border border-amber-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 bg-amber-400 text-amber-950 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                  >
                    บันทึก
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(false)}
                    className="px-1.5 py-1 text-xs text-slate-500 cursor-pointer shrink-0"
                  >
                    ยกเลิก
                  </button>
                </form>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm sm:text-base font-extrabold text-slate-900 truncate">
                    {currentUser.accountName}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewNameInput(currentUser.accountName);
                      setIsEditingName(true);
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-800 hover:underline cursor-pointer shrink-0"
                  >
                    <Edit3 className="w-3 h-3" />
                    <span>เปลี่ยนชื่อ</span>
                  </button>
                </div>
              )}

              {isEditingPin ? (
                <form
                  onSubmit={handleSaveAccountPin}
                  className="flex items-center gap-1.5 pt-0.5 min-w-0"
                >
                  <input
                    type="password"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    value={newPinInput}
                    onChange={(e) =>
                      setNewPinInput(e.target.value.replace(/[^0-9]/g, '').slice(0, 4))
                    }
                    placeholder="PIN 4 หลัก"
                    className="w-24 px-2 py-1 bg-white border border-amber-300 rounded-lg text-xs font-mono font-bold tracking-widest text-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 bg-amber-400 text-amber-950 text-[11px] font-bold rounded-lg cursor-pointer shrink-0"
                  >
                    บันทึก PIN
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingPin(false);
                      setNewPinInput('');
                    }}
                    className="px-1.5 py-1 text-[11px] text-slate-500 cursor-pointer shrink-0"
                  >
                    ยกเลิก
                  </button>
                </form>
              ) : (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                  <span className="font-mono text-slate-600 tabular-nums">
                    รหัส:{' '}
                    <strong className="text-amber-900">
                      {currentUser.friendCode}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      currentUser.hasPin || currentUser.pinHash
                        ? 'text-emerald-700'
                        : 'text-rose-700'
                    }`}
                  >
                    <Lock className="w-3 h-3 shrink-0" />
                    <span>
                      {currentUser.hasPin || currentUser.pinHash
                        ? 'ตั้ง PIN แล้ว'
                        : 'ยังไม่ตั้ง PIN'}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPinInput('');
                      setIsEditingPin(true);
                    }}
                    className="font-bold text-amber-800 hover:underline cursor-pointer"
                  >
                    ({currentUser.hasPin || currentUser.pinHash ? 'เปลี่ยน PIN' : 'ตั้ง PIN'})
                  </button>
                </div>
              )}
            </div>
          </div>

          <div className="pt-2.5 border-t border-amber-200/70 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setIsQrModalOpen(true)}
              className="px-2.5 py-2 bg-rose-50/90 hover:bg-rose-100/80 border border-rose-200 rounded-xl flex items-center gap-2 text-left min-h-[44px] transition-colors cursor-pointer min-w-0"
            >
              <span className="w-8 h-8 rounded-lg bg-rose-100 border border-rose-200/80 text-rose-600 flex items-center justify-center shrink-0">
                <QrCode className="w-4 h-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-[11px] sm:text-xs font-extrabold text-rose-950 truncate">
                  QR / สแกนเพื่อน
                </span>
                <span className="block text-[10px] font-medium text-rose-700/80 truncate">
                  เปิดหรือยิงสแกน
                </span>
              </span>
            </button>

            <button
              type="button"
              onClick={handleCopyMyCode}
              className={`px-2.5 py-2 border rounded-xl flex items-center gap-2 text-left min-h-[44px] transition-colors cursor-pointer min-w-0 ${
                copiedCode
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-white hover:bg-amber-100/60 border-amber-200'
              }`}
            >
              <span
                className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 ${
                  copiedCode
                    ? 'bg-emerald-100 border-emerald-200 text-emerald-700'
                    : 'bg-amber-100 border-amber-200/80 text-amber-800'
                }`}
              >
                {copiedCode ? (
                  <Check className="w-4 h-4" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </span>
              <span className="min-w-0">
                <span
                  className={`block text-[11px] sm:text-xs font-extrabold truncate ${
                    copiedCode ? 'text-emerald-800' : 'text-amber-950'
                  }`}
                >
                  {copiedCode ? 'คัดลอกแล้ว!' : 'คัดลอกรหัส'}
                </span>
                <span
                  className={`block text-[10px] font-mono font-bold truncate tabular-nums ${
                    copiedCode ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {currentUser.friendCode}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Status / Error Alerts */}
        {statusMessage && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2 text-xs font-bold text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span className="flex-1 min-w-0 break-words">{statusMessage}</span>
          </div>
        )}
        {errorMessage && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-xs font-bold text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span className="flex-1 min-w-0 break-words">{errorMessage}</span>
          </div>
        )}

        {/* Section 1: Search & Add Friend by Account Name or UID */}
        <div className="p-3 bg-white border border-rose-100 rounded-2xl space-y-2 shadow-2xs min-w-0">
          <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
            <UserPlus className="w-3.5 h-3.5 text-rose-500 shrink-0" />
            <span>ค้นหาและเพิ่มเพื่อน</span>
          </div>

          <form onSubmit={handleSearchUsers} className="flex gap-2 min-w-0">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ชื่อ Account หรือรหัส CT..."
                className="w-full min-w-0 pl-9 pr-3 py-2 bg-rose-50/40 border border-rose-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-300 min-h-[42px]"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-3.5 py-2 bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0 min-h-[42px]"
            >
              {isSearching ? 'กำลังหา...' : 'ค้นหา'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="space-y-1.5 pt-1">
              {searchResults.map((user) => {
                const isAlreadyFriend = currentUser.friends.includes(user.uid);
                const isPendingOut = outgoingRequests.some(
                  (r) => r.toUid === user.uid
                );

                return (
                  <div
                    key={user.uid}
                    className="p-2.5 bg-amber-50/50 border border-amber-200/70 rounded-xl flex items-center justify-between gap-2 min-w-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {user.accountName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        รหัส: {user.friendCode}
                      </div>
                    </div>

                    {isAlreadyFriend ? (
                      <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-lg shrink-0">
                        เป็นเพื่อนแล้ว
                      </span>
                    ) : isPendingOut ? (
                      <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2.5 py-1 rounded-lg shrink-0">
                        รอกดรับแอด
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleSendRequest(user)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold rounded-xl transition-colors cursor-pointer shrink-0"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>เพิ่มเพื่อน</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Section 1.5: Incoming Room Invites from Friends */}
        {roomInvites.length > 0 && (
          <div className="p-3 bg-emerald-950 text-white border border-emerald-400/80 rounded-2xl space-y-2 min-w-0">
            <div className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>คำเชิญเข้าโต๊ะเกมจากเพื่อน ({roomInvites.length})</span>
            </div>

            <div className="space-y-1.5">
              {roomInvites.map((inv) => (
                <div
                  key={inv.id}
                  className="p-2.5 bg-white/10 border border-emerald-400/40 rounded-xl flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-emerald-950 text-[10px] font-black font-mono tabular-nums">
                        #{inv.roomCode}
                      </span>
                      <span className="text-xs font-bold text-white truncate">
                        {inv.roomName}
                      </span>
                    </div>
                    <div className="text-[11px] text-emerald-200 truncate mt-0.5">
                      ชวนโดย {inv.fromName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        void onAcceptRoomInvite?.(inv);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 bg-emerald-400 hover:bg-emerald-300 text-emerald-950 text-xs font-black rounded-xl cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>เข้าร่วมโต๊ะ</span>
                    </button>
                    {onDismissRoomInvite && (
                      <button
                        type="button"
                        onClick={() => void onDismissRoomInvite(inv.id)}
                        className="p-1.5 bg-white/10 hover:bg-rose-500/30 text-emerald-100 rounded-xl cursor-pointer"
                        aria-label="ลบคำเชิญ"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section 2: Incoming Pending Friend Requests */}
        {incomingRequests.length > 0 && (
          <div className="p-3 bg-amber-50/90 border border-amber-300 rounded-2xl space-y-2 min-w-0">
            <div className="text-xs font-extrabold text-amber-950 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
              <span>คำขอเป็นเพื่อนที่รอยืนยัน ({incomingRequests.length})</span>
            </div>

            <div className="space-y-1.5">
              {incomingRequests.map((req) => (
                <div
                  key={req.id}
                  className="p-2.5 bg-white border border-amber-200 rounded-xl flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                      {req.fromName}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500 truncate">
                      #{req.fromFriendCode}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req, true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold rounded-xl cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>รับแอด</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleRespondRequest(req, false)}
                      className="inline-flex items-center gap-1 px-2 py-1.5 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 text-xs font-bold rounded-xl cursor-pointer"
                      aria-label={`ปฏิเสธ ${req.fromName}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Section 3: Accepted Friends List */}
        <div className="p-3 bg-white border border-slate-200/80 rounded-2xl space-y-2 min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span className="tabular-nums">
                รายชื่อเพื่อน ({friends.length} คน)
              </span>
            </span>
            <span className="text-[11px] text-slate-500">
              ชวนเข้าโต๊ะเกมได้ทันที
            </span>
          </div>

          {friends.length === 0 ? (
            <div className="py-4 px-3 text-center text-xs text-slate-500 bg-slate-50/70 rounded-xl border border-dashed border-slate-200">
              ยังไม่มีรายชื่อเพื่อน ค้นหาชื่อหรือรหัสด้านบนเพื่อแอดเพื่อนได้เลย
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {friends.map((friend) => (
                <div
                  key={friend.uid}
                  className="p-2.5 bg-emerald-50/40 border border-emerald-200/80 rounded-xl flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-full bg-emerald-100 border border-emerald-300 flex items-center justify-center font-bold text-emerald-900 text-xs shrink-0 overflow-hidden shadow-2xs">
                      {friend.avatarUrl ? (
                        <img
                          src={friend.avatarUrl}
                          alt={friend.accountName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        friend.accountName.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 truncate">
                        {friend.accountName}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 truncate">
                        #{friend.friendCode}
                      </div>
                    </div>
                  </div>

                  {activeRoomCode && onInviteFriendToActiveRoom ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onInviteFriendToActiveRoom(friend);
                        setStatusMessage(
                          `ดึง "${friend.accountName}" เข้าห้อง #${activeRoomCode} และส่งคำเชิญแล้ว!`
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-amber-400 hover:bg-amber-300 text-amber-950 text-xs font-bold rounded-xl cursor-pointer shrink-0"
                    >
                      <Send className="w-3 h-3" />
                      <span>ชวน #{activeRoomCode}</span>
                    </button>
                  ) : (
                    <span className="text-[11px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-lg shrink-0">
                      เพื่อน
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Avatar Picker Modal */}
      <AvatarPickerModal
        isOpen={isAvatarModalOpen}
        onClose={() => setIsAvatarModalOpen(false)}
        currentAvatarUrl={currentUser.avatarUrl}
        userName={currentUser.accountName}
        onSaveAvatar={handleSaveAvatar}
      />

      {/* QR Code & Scanner Modal */}
      <FriendQrScannerModal
        isOpen={isQrModalOpen}
        onClose={() => setIsQrModalOpen(false)}
        currentUser={currentUser}
        onFriendAddedSuccess={(addedFriend) => {
          setStatusMessage(
            `เพิ่ม "${addedFriend.accountName}" เป็นเพื่อนเรียบร้อยแล้ว!`
          );
        }}
      />
    </BaseModal>
  );
};
