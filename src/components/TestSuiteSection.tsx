import { useState } from 'react';
import { CheckCircle2, FlaskConical, Loader2, Play, XCircle } from 'lucide-react';
import { INITIAL_TEST_CASES, runAllCryptoTests } from '../testing/cryptoTestSuite';
import type { TestCaseResult } from '../types/crypto';

interface TestSuiteSectionProps {
  onNotify: (type: 'success' | 'error' | 'info', title: string, description?: string) => void;
}

export function TestSuiteSection({ onNotify }: TestSuiteSectionProps) {
  const [results, setResults] = useState<TestCaseResult[]>(INITIAL_TEST_CASES);
  const [isRunning, setIsRunning] = useState(false);

  const passedCount = results.filter((r) => r.status === 'passed').length;
  const failedCount = results.filter((r) => r.status === 'failed').length;
  const hasRun = passedCount > 0 || failedCount > 0;

  const handleRunAll = async () => {
    setIsRunning(true);
    try {
      const finalResults = await runAllCryptoTests((progress) => {
        setResults(progress);
      });
      const passed = finalResults.filter((r) => r.status === 'passed').length;
      if (passed === finalResults.length) {
        onNotify(
          'success',
          `Đạt ${passed}/${finalResults.length} bài kiểm thử`,
          'Toàn bộ luồng mã hóa AES-256-GCM, xác thực GCM Tag và đọc/tạo ảnh QR hoạt động chính xác.'
        );
      } else {
        onNotify(
          'error',
          `Hoàn tất kiểm thử (${passed}/${finalResults.length} đạt)`,
          'Một số bài kiểm thử không đạt, vui lòng xem chi tiết bên dưới.'
        );
      }
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <section id="kiem-thu" className="border-b border-slate-800/80 py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-blue-400">
              <FlaskConical className="h-4 w-4" aria-hidden="true" />
              <span>Kiểm thử bảo mật trực tiếp trên trình duyệt</span>
            </div>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Bộ 10 kịch bản kiểm thử mật mã & QR thực tế
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
              Thực thi trực tiếp bằng Web Crypto API, bộ sinh ảnh PNG QR và bộ giải mã jsQR để xác
              minh tính toàn vẹn của toàn bộ hệ thống.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-4">
            {hasRun && (
              <span className="font-mono text-xs font-semibold text-slate-200 tabular-nums">
                Kết quả: {passedCount}/{results.length} đạt
              </span>
            )}
            <button
              type="button"
              disabled={isRunning}
              onClick={() => void handleRunAll()}
              className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Đang chạy 10 bài kiểm thử...</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>Chạy toàn bộ 10 bài kiểm thử</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-2">
          {results.map((tc) => (
            <div
              key={tc.id}
              className={`rounded-xl border p-4 transition-colors ${
                tc.status === 'passed'
                  ? 'border-emerald-500/35 bg-[#0B1224]'
                  : tc.status === 'failed'
                    ? 'border-rose-500/40 bg-rose-950/15'
                    : 'border-slate-800 bg-[#0B1224]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm font-semibold text-white">
                    <span className="mr-2 font-mono text-slate-400 tabular-nums">
                      {String(tc.id).padStart(2, '0')}.
                    </span>
                    {tc.name}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{tc.description}</p>
                </div>

                <div className="shrink-0 text-right">
                  {tc.status === 'running' && (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-400">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                      <span>Đang chạy</span>
                    </span>
                  )}
                  {tc.status === 'passed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 tabular-nums">
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Đạt · {tc.durationMs} ms</span>
                    </span>
                  )}
                  {tc.status === 'failed' && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-400">
                      <XCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Thất bại</span>
                    </span>
                  )}
                  {tc.status === 'idle' && (
                    <span className="text-xs text-slate-500">Chờ chạy</span>
                  )}
                </div>
              </div>

              {tc.detail && (
                <p
                  className={`mt-2.5 border-t border-slate-800/80 pt-2 font-mono text-[11px] leading-relaxed ${
                    tc.status === 'failed' ? 'text-rose-300' : 'text-slate-300'
                  }`}
                >
                  {tc.detail}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
