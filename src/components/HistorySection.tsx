import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Lock,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  XCircle,
} from 'lucide-react';
import type { HistoryOperation, HistoryRecord } from '../types/crypto';

interface HistorySectionProps {
  records: HistoryRecord[];
  onDeleteOne: (id: string) => void;
  onClearAll: () => void;
  onJumpToEncrypt: () => void;
}

function formatVietnameseDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function HistorySection({
  records,
  onDeleteOne,
  onClearAll,
  onJumpToEncrypt,
}: HistorySectionProps) {
  const [filter, setFilter] = useState<'all' | HistoryOperation>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      if (filter !== 'all' && item.operation !== filter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.algorithm.toLowerCase().includes(q) ||
        (item.note?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [records, filter, searchQuery]);

  const handleConfirmClear = () => {
    onClearAll();
    setConfirmClear(false);
  };

  return (
    <section id="lich-su" className="border-b border-slate-800/80 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-sm font-medium text-blue-400">Quản lý lịch sử trên thiết bị</p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Nhật ký mã hóa & giải mã cục bộ
            </h2>
            <p className="mt-2 flex items-center gap-2 text-xs text-slate-400">
              <ShieldAlert className="h-4 w-4 shrink-0 text-blue-400" aria-hidden="true" />
              <span>
                Lưu trên LocalStorage thiết bị. Mật khẩu bí mật, khóa AES và nội dung gốc không bao
                giờ được lưu trữ.
              </span>
            </p>
          </div>

          {records.length > 0 && (
            <div className="flex shrink-0 items-center gap-2">
              {confirmClear ? (
                <>
                  <button
                    type="button"
                    onClick={handleConfirmClear}
                    className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-rose-500"
                  >
                    Xác nhận xóa tất cả
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="inline-flex min-h-[38px] cursor-pointer items-center whitespace-nowrap rounded-lg border border-slate-700 px-3 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
                  >
                    Hủy
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800/50 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-rose-500/40 hover:bg-rose-950/30 hover:text-rose-200"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Xóa lịch sử</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Search and Filter Controls */}
        <div className="mt-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#0B1224] p-1">
            {(
              [
                { value: 'all', label: `Tất cả (${records.length})` },
                {
                  value: 'encrypt',
                  label: `Mã hóa (${records.filter((r) => r.operation === 'encrypt').length})`,
                },
                {
                  value: 'decrypt',
                  label: `Giải mã (${records.filter((r) => r.operation === 'decrypt').length})`,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setFilter(tab.value)}
                className={`cursor-pointer whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors tabular-nums ${
                  filter === tab.value
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:max-w-xs">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo tên thông điệp..."
              aria-label="Tìm kiếm lịch sử"
              className="w-full rounded-lg border border-slate-800 bg-[#0B1224] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/25"
            />
          </div>
        </div>

        {/* History Table or Empty State */}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#0B1224]">
          {filteredRecords.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-800/70 text-slate-400">
                <Clock className="h-5 w-5" aria-hidden="true" />
              </div>
              <p className="mt-3 text-sm font-medium text-slate-200">
                {records.length === 0
                  ? 'Chưa có lịch sử xử lý nào trên thiết bị này'
                  : 'Không tìm thấy bản ghi khớp bộ lọc'}
              </p>
              <p className="mt-1 max-w-md text-xs text-slate-400">
                {records.length === 0
                  ? 'Mỗi khi bạn tạo mã QR hoặc giải mã thông điệp, hệ thống sẽ ghi nhận thời gian, tên thông điệp và trạng thái tại đây.'
                  : 'Hãy thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc "Tất cả".'}
              </p>
              {records.length === 0 && (
                <button
                  type="button"
                  onClick={onJumpToEncrypt}
                  className="mt-4 inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tạo mã QR đầu tiên</span>
                </button>
              )}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#060B18]/70 text-slate-400">
                    <th className="px-4 py-3 font-medium">Thời gian</th>
                    <th className="px-4 py-3 font-medium">Tên thông điệp</th>
                    <th className="px-4 py-3 font-medium">Loại thao tác</th>
                    <th className="px-4 py-3 font-medium">Thuật toán & PBKDF2</th>
                    <th className="px-4 py-3 text-right font-medium">Kích thước</th>
                    <th className="px-4 py-3 font-medium">Trạng thái</th>
                    <th className="px-4 py-3 text-right font-medium">Xóa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredRecords.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-400 tabular-nums">
                        {formatVietnameseDate(item.createdAt)}
                      </td>
                      <td className="max-w-[240px] px-4 py-3">
                        <p className="truncate font-medium text-slate-100">{item.title}</p>
                        {item.note && (
                          <p className="mt-0.5 truncate text-[11px] text-slate-400">{item.note}</p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-slate-300">
                        <span className="inline-flex items-center gap-1.5">
                          {item.operation === 'encrypt' ? (
                            <>
                              <Lock className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
                              <span>Mã hóa QR</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3.5 w-3.5 text-indigo-400" aria-hidden="true" />
                              <span>Giải mã QR</span>
                            </>
                          )}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-slate-300 tabular-nums">
                        {item.algorithm} · {item.iterations.toLocaleString('vi-VN')} vòng
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-slate-300 tabular-nums">
                        {item.payloadBytes.toLocaleString('vi-VN')} B
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {item.status === 'success' ? (
                          <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Thành công</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 font-medium text-rose-400">
                            <XCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Thất bại</span>
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteOne(item.id)}
                          aria-label={`Xóa bản ghi ${item.title}`}
                          className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-rose-950/50 hover:text-rose-300"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
