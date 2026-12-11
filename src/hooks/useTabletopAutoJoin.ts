import { useEffect, useRef } from 'react';
import {
  FirestoreRoom,
  detachPlayerSeatForIpadMode,
  findRoomByIdOrCode,
  joinTableRoom,
} from '../firebase/tableService';
import { UserProfile } from '../firebase/userService';
import {
  getActiveRoomSession,
  saveActiveRoomSession,
} from '../utils/activeRoomPersistence';
import { TabletopGameSlug } from '../components/common/TabletopShellThemes';

interface UseTabletopAutoJoinOptions {
  gameSlug: TabletopGameSlug;
  initialRoomCode: string;
  initialBoardMode: boolean;
  supportsIpadBoard: boolean;
  selectedRoomId: string | null;
  rooms: FirestoreRoom[];
  currentUser: UserProfile;
  onRegisterIpadBoard: (roomId: string) => Promise<void>;
  setSelectedRoomId: (roomId: string | null) => void;
  setIsIpadBoardView: (isBoard: boolean) => void;
  setQuickJoinCode: (code: string) => void;
  setErrorMessage: (message: string | null) => void;
  setFullRoomFallbackCode: (code: string | null) => void;
  showToast: (message: string) => void;
}

/**
 * Handles one-shot / guarded URL or prop-based auto-joining (player seat or iPad central board)
 * while preventing concurrent duplicate joins when lobby `rooms` snapshots update rapidly.
 */
export function useTabletopAutoJoin({
  gameSlug,
  initialRoomCode,
  initialBoardMode,
  supportsIpadBoard,
  selectedRoomId,
  rooms,
  currentUser,
  onRegisterIpadBoard,
  setSelectedRoomId,
  setIsIpadBoardView,
  setQuickJoinCode,
  setErrorMessage,
  setFullRoomFallbackCode,
  showToast,
}: UseTabletopAutoJoinOptions) {
  const autoJoinInFlightRef = useRef<string | null>(null);

  useEffect(() => {
    const params =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search)
        : null;
    const roomFromUrl = params?.get('room') || params?.get('code') || '';
    const targetCode = (initialRoomCode || roomFromUrl).trim();
    const savedSession = getActiveRoomSession();
    const isSavedBoardForTarget =
      Boolean(savedSession?.isIpadBoard) &&
      savedSession?.gameId === gameSlug &&
      (!targetCode ||
        savedSession.roomCode === targetCode.toUpperCase() ||
        savedSession.roomId === targetCode);
    const isBoardMode =
      supportsIpadBoard &&
      (params?.get('mode') === 'board' ||
        initialBoardMode ||
        isSavedBoardForTarget);

    if (isBoardMode) {
      setIsIpadBoardView(true);
    }

    if (!targetCode || selectedRoomId) return;
    if (targetCode.length === 4) {
      setQuickJoinCode(targetCode);
    }

    const attemptKey = `${gameSlug}:${targetCode}:${isBoardMode ? 'board' : 'player'}:${currentUser.uid}`;
    if (autoJoinInFlightRef.current === attemptKey) return;
    autoJoinInFlightRef.current = attemptKey;

    let cancelled = false;
    void (async () => {
      try {
        const foundInList = rooms.find(
          (r) =>
            r.id === targetCode ||
            (targetCode.length === 4 && r.roomCode === targetCode.toUpperCase())
        );
        const found =
          foundInList ||
          (await findRoomByIdOrCode(
            targetCode,
            params?.get('code') || undefined
          ));
        if (cancelled) return;

        if (found && found.gameId === gameSlug) {
          if (isBoardMode) {
            setIsIpadBoardView(true);
            await detachPlayerSeatForIpadMode(found.id);
            await onRegisterIpadBoard(found.id);
            saveActiveRoomSession({
              roomId: found.id,
              roomCode: found.roomCode,
              gameId: gameSlug,
              isIpadBoard: true,
            });
            setSelectedRoomId(found.id);
            showToast(`เชื่อมต่อจอกลาง iPad กับโต๊ะ #${found.roomCode} สำเร็จ!`);
          } else {
            await joinTableRoom(
              found.id,
              currentUser.accountName,
              currentUser.avatarUrl
            );
            setSelectedRoomId(found.id);
          }
        }
      } catch (err) {
        if (!cancelled && err instanceof Error && err.message) {
          setErrorMessage(err.message);
          if (err.name === 'RoomCapacityGateError' && supportsIpadBoard) {
            setFullRoomFallbackCode(
              params?.get('code')?.trim().toUpperCase() || targetCode
            );
          }
        }
      } finally {
        if (autoJoinInFlightRef.current === attemptKey) {
          autoJoinInFlightRef.current = null;
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [
    initialRoomCode,
    initialBoardMode,
    currentUser.uid,
    currentUser.accountName,
    currentUser.avatarUrl,
    selectedRoomId,
    gameSlug,
    rooms,
    supportsIpadBoard,
    onRegisterIpadBoard,
    setSelectedRoomId,
    setIsIpadBoardView,
    setQuickJoinCode,
    setErrorMessage,
    setFullRoomFallbackCode,
    showToast,
  ]);
}
