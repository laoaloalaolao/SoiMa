import React, { useMemo } from 'react';
import { HelpCircle, Layers, Shield, Skull, Sparkles, X } from 'lucide-react';
import type { Role, RoomState } from '../../types/game';
import { ROLE_INFO } from '../../config/constants';

export interface MatchRoleDeckModalProps {
  open: boolean;
  room: RoomState;
  onClose: () => void;
}

export const MatchRoleDeckModal: React.FC<MatchRoleDeckModalProps> = ({
  open,
  room,
  onClose,
}) => {
  const isFateDraft = room.settings.setupMode === 'FATE_DRAFT';
  const isHiddenList =
    Boolean(room.settings.rules.hideExactRoleList) &&
    room.phase !== 'GAME_OVER' &&
    !isFateDraft;

  const grouped = useMemo(() => {
    const counts = room.settings.roleCounts || ({} as Record<Role, number>);
    const entries = (Object.entries(counts) as Array<[Role, number]>)
      .filter(([, c]) => c > 0)
      .map(([roleId, count]) => ({ roleId, count, meta: ROLE_INFO[roleId] }))
      .filter((x) => Boolean(x.meta));

    return {
      villagers: entries.filter((e) => e.meta.faction === 'VILLAGER'),
      wolves: entries.filter((e) => e.meta.faction === 'WEREWOLF'),
      neutrals: entries.filter((e) => e.meta.faction === 'NEUTRAL'),
    };
  }, [room.settings.roleCounts]);

  if (!open) return null;

  const draftHistory = room.draftState?.history ?? [];
  const hiddenRandomCount = draftHistory.filter((h) => h.isRandom).length;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border-2 border-[#C89B3C]/60 bg-[#18130E] text-[#F5ECD7] shadow-2xl p-4 sm:p-5 space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#C89B3C]/30 pb-3">
          <div className="flex items-center gap-2.5">
            <Layers className="h-5 w-5 text-[#E5B85C]" />
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wide text-[#F7DFAA]">
                Bộ Bài Trận Đấu ({room.players.length} người)
              </h2>
              <p className="text-xs text-[#C6B9A4]">
                {isFateDraft
                  ? 'Chế độ Khế Ước Định Mệnh — Các lượt bấm Ngẫu Nhiên được ẩn hoàn toàn khỏi bảng này.'
                  : 'Danh sách toàn bộ vai trò có mặt trong trận để bạn phân tích & suy luận.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[#C89B3C]/40 bg-[#251D15] p-1.5 text-[#E5B85C] hover:bg-[#33271C]"
            aria-label="Đóng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {isHiddenList ? (
          <div className="rounded-xl border border-amber-500/30 bg-amber-950/30 p-4 text-center text-sm text-amber-200">
            Chủ phòng đang bật luật <strong>Ẩn danh sách vai trò chính xác</strong> trong ván đấu này.
          </div>
        ) : (
          <div className="space-y-4">
            {isFateDraft && draftHistory.length > 0 && (
              <div className="rounded-xl border border-purple-400/30 bg-purple-950/25 p-3 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-purple-200">
                  <span>📜 Lịch sử bốc bài theo Số Bí Mật</span>
                  {hiddenRandomCount > 0 && (
                    <span className="rounded-full bg-purple-500/20 px-2 py-0.5 text-purple-200">
                      ❓ {hiddenRandomCount} Vai Ẩn (Ngẫu Nhiên)
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {draftHistory.map((h) => (
                    <span
                      key={h.draftNumber}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                        h.isRandom
                          ? 'border-purple-400/40 bg-purple-900/40 text-purple-200'
                          : 'border-[#C89B3C]/40 bg-[#261E16] text-[#F5ECD7]'
                      }`}
                    >
                      <span className="text-[#E5B85C]">#{h.draftNumber}</span>
                      <span>→</span>
                      {h.isRandom || !h.pickedRole ? (
                        <span className="inline-flex items-center gap-1">
                          <HelpCircle className="h-3 w-3" /> Ẩn Vai
                        </span>
                      ) : (
                        <span>{ROLE_INFO[h.pickedRole]?.name ?? h.pickedRole}</span>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Phe Dân */}
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  <Shield className="h-3.5 w-3.5" /> Phe Dân Làng
                </div>
                {grouped.villagers.length === 0 ? (
                  <p className="text-xs text-[#A89B86]">Không có vai công khai</p>
                ) : (
                  <ul className="space-y-1.5">
                    {grouped.villagers.map(({ roleId, count, meta }) => (
                      <li key={roleId} className="rounded-lg bg-black/25 px-2.5 py-1.5 text-xs">
                        <div className="flex items-center justify-between font-bold text-emerald-100">
                          <span>{meta.name}</span>
                          <span className="text-emerald-300">×{count}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#C6B9A4] line-clamp-2">
                          {meta.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Phe Sói */}
              <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-rose-300">
                  <Skull className="h-3.5 w-3.5" /> Phe Ma Sói
                </div>
                {grouped.wolves.length === 0 ? (
                  <p className="text-xs text-[#A89B86]">Không có vai công khai</p>
                ) : (
                  <ul className="space-y-1.5">
                    {grouped.wolves.map(({ roleId, count, meta }) => (
                      <li key={roleId} className="rounded-lg bg-black/25 px-2.5 py-1.5 text-xs">
                        <div className="flex items-center justify-between font-bold text-rose-100">
                          <span>{meta.name}</span>
                          <span className="text-rose-300">×{count}</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#C6B9A4] line-clamp-2">
                          {meta.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Phe Thứ 3 */}
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/20 p-3 space-y-2">
                <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-300">
                  <Sparkles className="h-3.5 w-3.5" /> Phe Thứ 3
                </div>
                {grouped.neutrals.length === 0 ? (
                  <p className="text-xs text-[#A89B86]">Không có vai Phe Thứ 3</p>
                ) : (
                  <ul className="space-y-1.5">
                    {grouped.neutrals.map(({ roleId, count, meta }) => (
                      <li key={roleId} className="rounded-lg bg-black/25 px-2.5 py-1.5 text-xs">
                        <div className="flex items-center justify-between font-bold text-amber-100">
                          <span>{meta.name}</span>
                          <span className="text-amber-300">
                            ×{count} {meta.neutralThreat ? `(⚡${meta.neutralThreat})` : ''}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#C6B9A4] line-clamp-2">
                          {meta.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
