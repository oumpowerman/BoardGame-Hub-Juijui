import { useEffect, useMemo, useState } from 'react';
import { PlayerRankingEntry } from '../types/boardgame';
import { ActiveSection } from '../components/Navbar';
import { getPluginBySection } from '../config/gameRegistry';
import { mapLeaderboardEntryToRanking } from '../utils/leaderboardMapper';
import type { FirestoreRoom } from '../firebase/table/types';
import { listenToLeaderboard } from '../firebase/table/leaderboardService';
import {
  addFriendToRoomSeat,
  listenToActiveRooms,
} from '../firebase/table/roomLifecycleService';
import {
  FriendRequestDoc,
  RoomInviteDoc,
  UserProfile,
  addInstantMutualFriendByCodeOrUid,
  getFriendsProfiles,
  listenToIncomingFriendRequests,
  listenToOutgoingFriendRequests,
  listenToRoomInvites,
  listenToUserProfile,
  sendRoomInviteToFriend,
} from '../firebase/userService';
import {
  ACTIVE_ROOM_SESSION_CHANGED_EVENT,
  hasActiveRoomSession,
} from '../utils/activeRoomPersistence';
import { useScreenWakeLock } from './useScreenWakeLock';

interface UseAppRealtimeSocialParams {
  currentUser: UserProfile | null;
  setCurrentUser: (profile: UserProfile | null) => void;
  activeSection: ActiveSection;
  activeCheeseRoom: FirestoreRoom | null;
  isIpadBoardActive: boolean;
  showLiveNotification: (text: string) => void;
}

export function useAppRealtimeSocial({
  currentUser,
  setCurrentUser,
  activeSection,
  activeCheeseRoom,
  isIpadBoardActive,
  showLiveNotification,
}: UseAppRealtimeSocialParams) {
  const [friends, setFriends] = useState<UserProfile[]>([]);
  const [incomingFriendRequests, setIncomingFriendRequests] = useState<
    FriendRequestDoc[]
  >([]);
  const [outgoingFriendRequests, setOutgoingFriendRequests] = useState<
    FriendRequestDoc[]
  >([]);
  const [roomInvites, setRoomInvites] = useState<RoomInviteDoc[]>([]);
  const [firestoreRooms, setFirestoreRooms] = useState<FirestoreRoom[]>([]);
  const [leaderboard, setLeaderboard] = useState<PlayerRankingEntry[]>([]);

  // Listen to currentUser profile, Friends, Friend Requests, and Room Invites in real time
  useEffect(() => {
    if (!currentUser?.uid) {
      setFriends([]);
      setIncomingFriendRequests([]);
      setOutgoingFriendRequests([]);
      setRoomInvites([]);
      return;
    }

    const unsubProfile = listenToUserProfile(currentUser.uid, async (updated) => {
      if (updated) {
        setCurrentUser(updated);
        const friendProfiles = await getFriendsProfiles(updated.friends || []);
        setFriends(friendProfiles);
      }
    });
    const unsubIncoming = listenToIncomingFriendRequests(
      currentUser.uid,
      setIncomingFriendRequests
    );
    const unsubOutgoing = listenToOutgoingFriendRequests(
      currentUser.uid,
      setOutgoingFriendRequests
    );
    const unsubInvites = listenToRoomInvites(currentUser.uid, setRoomInvites);

    return () => {
      unsubProfile();
      unsubIncoming();
      unsubOutgoing();
      unsubInvites();
    };
  }, [currentUser?.uid]);

  // Auto-detect ?addFriend=CTxxxx from QR Code scan or shared friend link
  useEffect(() => {
    if (!currentUser?.uid || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const addFriendCode = params.get('addFriend');
    if (!addFriendCode || !addFriendCode.trim()) return;

    params.delete('addFriend');
    const cleanSearch = params.toString();
    const newUrl = `${window.location.pathname}${
      cleanSearch ? `?${cleanSearch}` : ''
    }${window.location.hash}`;
    window.history.replaceState({}, '', newUrl);

    addInstantMutualFriendByCodeOrUid(currentUser, addFriendCode.trim())
      .then((addedFriend) => {
        showLiveNotification(
          `🎉 เพิ่ม "${addedFriend.accountName}" เป็นเพื่อนผ่าน QR/ลิงก์ด่วนเรียบร้อยแล้ว!`
        );
      })
      .catch(() => {});
  }, [currentUser?.uid]);

  const isInsideActiveRoom = Boolean(activeCheeseRoom) || isIpadBoardActive;
  const activeGameLobbySlug = getPluginBySection(activeSection)?.slug;
  const [hasStoredActiveRoom, setHasStoredActiveRoom] = useState<boolean>(() =>
    hasActiveRoomSession()
  );

  useEffect(() => {
    const syncActiveRoom = () => setHasStoredActiveRoom(hasActiveRoomSession());
    window.addEventListener(ACTIVE_ROOM_SESSION_CHANGED_EVENT, syncActiveRoom);
    return () => {
      window.removeEventListener(
        ACTIVE_ROOM_SESSION_CHANGED_EVENT,
        syncActiveRoom
      );
    };
  }, []);

  useScreenWakeLock(isInsideActiveRoom || hasStoredActiveRoom);

  useEffect(() => {
    if (!currentUser || isInsideActiveRoom) return;
    return listenToActiveRooms(setFirestoreRooms, activeGameLobbySlug);
  }, [currentUser?.uid, activeGameLobbySlug, isInsideActiveRoom]);

  useEffect(() => {
    if (!currentUser || isInsideActiveRoom) return;
    return listenToLeaderboard((entries) => {
      setLeaderboard(entries.map(mapLeaderboardEntryToRanking));
    });
  }, [currentUser?.uid, isInsideActiveRoom]);

  const liveRoomCountsByGame = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const room of firestoreRooms) {
      counts[room.gameId] = (counts[room.gameId] || 0) + 1;
    }
    return counts;
  }, [firestoreRooms]);

  const handleInviteFriendToActiveRoom = async (friend: UserProfile) => {
    if (!activeCheeseRoom || !currentUser) return;
    await addFriendToRoomSeat(activeCheeseRoom.id, friend);
    await sendRoomInviteToFriend(activeCheeseRoom, currentUser, friend.uid);
    showLiveNotification(
      `ดึง "${friend.accountName}" เข้าห้อง #${activeCheeseRoom.roomCode} แล้ว`
    );
  };

  return {
    friends,
    incomingFriendRequests,
    outgoingFriendRequests,
    roomInvites,
    firestoreRooms,
    leaderboard,
    liveRoomCountsByGame,
    handleInviteFriendToActiveRoom,
  };
}
