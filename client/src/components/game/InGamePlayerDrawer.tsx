import React from 'react';
import { InGamePlayerSidebar } from './InGamePlayerSidebar';
import type { PrivatePlayerState, RoomState } from '../../types/game';

export interface InGamePlayerDrawerProps {
  open: boolean;
  onClose: () => void;
  room: RoomState;
  privateState: PrivatePlayerState | null;
  myPlayerId: string;
  selectedTargetIds: string[];
  canPickTarget: boolean;
  disabledTargetIds?: string[];
  maxTargetCount?: number;
  onSelectTarget: (targetId: string) => void;
  focusedPlayerId?: string | null;
  onFocusPlayer?: (playerId: string | null) => void;
}

export const InGamePlayerDrawer: React.FC<InGamePlayerDrawerProps> = React.memo(
  function InGamePlayerDrawer({ open, onClose, ...rest }) {
    return (
      <InGamePlayerSidebar
        isDesktop={false}
        desktopCollapsed={false}
        onToggleDesktopCollapse={() => {}}
        mobileOpen={open}
        onCloseMobile={onClose}
        {...rest}
      />
    );
  }
);

InGamePlayerDrawer.displayName = 'InGamePlayerDrawer';
export default InGamePlayerDrawer;
