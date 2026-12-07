import React, { useEffect, useState } from 'react';
import { Dices, HelpCircle, Sparkles } from 'lucide-react';
import type { PrivatePlayerState, Role, RoomState } from '../../types/game';
import { ROLE_INFO } from '../../config/constants';

export interface FateDraftOverlayProps {
  room: RoomState;
  privateState: PrivatePlayerState | null;
  onPickDraft: (choice: Role | 'RANDOM') => void;
}

export const FateDraftOverlay: React.FC<FateDraftOverlayProps> = ({
  room,
  privateState,
  onPickDraft,
}) => {
  const [secondsLeft, setSecondsLeft] = useState(15);
  const draftState = room.draftState;
  const prompt = privateState?.draftPrompt;

  useEffect(() => {
    const endsAt = draftState?.turnEndsAt ?? room.phaseEndsAt;
    if (!endsAt) return;
    const tick = () => {
      setSecondsLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000)));
    };
    tick();
    const id = window.setInterval(tick, 300);
    return () => window.clearInterval(id);
  }, [draftState?.turnEndsAt, room.phaseEndsAt]);

  if (room.phase !== 'ROLE_DRAFT' || !draftState) return null;

  const isMyTurn = Boolean(prompt?.isMyTurn);
  const myNum = privateState?.myDraftNumber ?? prompt?.draftNumber ?? null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6">
      <div className="w-full max-w-3xl rounded-2xl border-2 border-[#C89B3C]/70 bg-[#17120D] text-[#F5ECD7] shadow-2xl p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#C89B3C]/30 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-[#E5B85C]" />
              <h2 className="font-display text-lg sm:text-xl font-extrabold text-[#F7DFAA]">
                Khế Ước Định Mệnh (Chọn Vai Bí Mật)
              </h2>
            </div>
            <p className="text-xs text-[#C6B9A4] mt-0.5">
              Số bí mật của bạn:{' '}
              <strong className="text-[#E5B85C]">{myNum ? `#${myNum}` : '...'}</strong> • Đang tới lượt:{' '}
              <strong className="text-amber-300">
                Số #{draftState.currentTurnNumber}/{draftState.totalPlayers}
              </strong>
            </p>
          </div>
          <div className="rounded-xl border border-amber-400/40 bg-amber-950/40 px-3 py-1.5 text-sm font-extrabold text-amber-200">
            ⏱ {secondsLeft}s
          </div>
        </div>

        {/* Public Draft Ticker */}
        <div className="rounded-xl border border-[#C89B3C]/25 bg-black/30 p-3 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-[#C6B9A4]">
            Lịch sử bốc bài công khai
          </div>
          {draftState.history.length === 0 ? (
            <p className="text-xs text-[#8E8270]">Chưa có người chơi nào chốt bài...</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {draftState.history.map((h) => (
                <span
                  key={h.draftNumber}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs font-semibold ${
                    h.isRandom
                      ? 'border-purple-400/40 bg-purple-900/40 text-purple-200'
                      : 'border-[#C89B3C]/40 bg-[#251C14] text-[#F5ECD7]'
                  }`}
                >
                  <span className="text-[#E5B85C]">#{h.draftNumber}</span> →{' '}
                  {h.isRandom || !h.pickedRole ? (
                    <span className="inline-flex items-center gap-0.5">
                      <HelpCircle className="h-3 w-3" /> Ẩn Vai
                    </span>
                  ) : (
                    ROLE_INFO[h.pickedRole]?.name ?? h.pickedRole
                  )}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* My Turn Selection Cards */}
        {isMyTurn && prompt ? (
          <div className="space-y-4">
            <div className="text-center text-sm font-bold text-amber-200">
              Đến lượt bạn (Số #{myNum})! Hãy chọn 1 trong 3 vai dưới đây hoặc bấm Ngẫu Nhiên (Ẩn hoàn toàn khỏi bảng Role):
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {prompt.offeredRoles.map((roleId) => {
                const meta = ROLE_INFO[roleId];
                if (!meta) return null;
                return (
                  <button
                    key={roleId}
                    type="button"
                    onClick={() => onPickDraft(roleId)}
                    className="group flex flex-col justify-between rounded-xl border-2 border-[#C89B3C]/50 bg-[#221A12] p-3.5 text-left transition-all hover:border-[#F7DFAA] hover:bg-[#2E2318] hover:-translate-y-0.5"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-display text-base font-extrabold text-[#F7DFAA]">
                          {meta.name}
                        </span>
                        <span
                          className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                          style={{ backgroundColor: `${meta.color}33`, color: meta.color }}
                        >
                          {meta.factionLabel}
                        </span>
                      </div>
                      <p className="mt-2 text-xs text-[#C6B9A4] leading-relaxed">
                        {meta.description}
                      </p>
                    </div>
                    <div className="mt-3 text-center rounded-lg bg-[#C89B3C]/20 py-1.5 text-xs font-extrabold text-[#F7DFAA] group-hover:bg-[#C89B3C]/35">
                      Chọn {meta.name}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => onPickDraft('RANDOM')}
              className="w-full flex items-center justify-center gap-2 rounded-xl border-2 border-purple-400/60 bg-purple-950/50 py-3 text-sm font-extrabold text-purple-100 transition-all hover:bg-purple-900/60 hover:border-purple-300"
            >
              <Dices className="h-4 w-4" />
              Ngẫu Nhiên (Ẩn hoàn toàn khỏi nút Xem Role trong trận — chỉ Tiên Tri soi ra)
            </button>
          </div>
        ) : (
          <div className="rounded-xl border border-[#C89B3C]/25 bg-[#201811] p-5 text-center text-sm text-[#C6B9A4]">
            Đang chờ <strong className="text-[#F7DFAA]">Số #{draftState.currentTurnNumber}</strong> đưa ra lựa chọn định mệnh...
          </div>
        )}
      </div>
    </div>
  );
};
