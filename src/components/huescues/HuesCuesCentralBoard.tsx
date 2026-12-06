import React from 'react';
import { FirestorePlayer, HuesCuesGuessEntry } from '../../firebase/table/types';
import { HuesCuesPhoneRemote } from './HuesCuesPhoneRemote';
import { HuesCuesIpadGrid } from './HuesCuesIpadGrid';

export interface HuesCuesCentralBoardProps {
  onSelectTile: (
    tileId: string,
    targetPlayerUid?: string,
    source?: 'phone' | 'ipad'
  ) => void | Promise<void>;
  guesses: Record<string, HuesCuesGuessEntry>;
  players: FirestorePlayer[];
  clueGiverId?: string;
  myUid: string;
  mySelectedTileId?: string;
  secretTileId?: string;
  showSecret: boolean;
  isClueGiver: boolean;
  isIpadMode?: boolean;
  canInteract: boolean;
}

/**
 * Facade Switchboard routing between the Mobile Phone Remote and the Central iPad 480-Tile Grid.
 */
export const HuesCuesCentralBoard: React.FC<HuesCuesCentralBoardProps> = ({
  onSelectTile,
  guesses,
  players,
  clueGiverId,
  myUid,
  mySelectedTileId,
  secretTileId,
  showSecret,
  isClueGiver,
  isIpadMode = false,
  canInteract,
}) => {
  if (!isIpadMode) {
    return (
      <HuesCuesPhoneRemote
        onSelectTile={onSelectTile}
        myUid={myUid}
        myCurrentGuess={guesses[myUid]}
        mySelectedTileId={mySelectedTileId}
        secretTileId={secretTileId}
        showSecret={showSecret}
        isClueGiver={isClueGiver}
        canInteract={canInteract}
      />
    );
  }

  return (
    <HuesCuesIpadGrid
      onSelectTile={onSelectTile}
      guesses={guesses}
      players={players}
      clueGiverId={clueGiverId}
      myUid={myUid}
      mySelectedTileId={mySelectedTileId}
      secretTileId={secretTileId}
      showSecret={showSecret}
      canInteract={canInteract}
    />
  );
};
