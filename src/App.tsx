import { useCallback, useEffect, useRef, useState } from 'react';
import { Lock, Unlock } from 'lucide-react';
import { DecryptPanel } from './components/DecryptPanel';
import { EncryptPanel } from './components/EncryptPanel';
import { Footer } from './components/Footer';
import { GuideSection } from './components/GuideSection';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { HistorySection } from './components/HistorySection';
import { PipelineSimulator } from './components/PipelineSimulator';
import { TestSuiteSection } from './components/TestSuiteSection';
import { ToastContainer } from './components/ToastNotification';
import { CRYPTO_CONSTANTS } from './crypto/constants';
import {
  addHistoryRecord,
  clearHistory,
  deleteHistoryRecord,
  loadHistory,
} from './storage/historyStorage';
import type {
  EncryptionResult,
  HistoryRecord,
  PipelineTelemetry,
  ToastMessage,
} from './types/crypto';

export default function App() {
  const [activeTab, setActiveTab] = useState<'encrypt' | 'decrypt'>('encrypt');
  const [history, setHistory] = useState<HistoryRecord[]>(() => loadHistory());
  const [transferredPayload, setTransferredPayload] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastTimersRef = useRef<Map<string, number>>(new Map());
  const [pipelineTelemetry, setPipelineTelemetry] = useState<PipelineTelemetry>({
    activeStage: 0,
    mode: 'idle',
  });

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const handleNotify = useCallback(
    (type: 'success' | 'error' | 'info', title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      const timerId = window.setTimeout(() => {
        toastTimersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 4500);
      toastTimersRef.current.set(id, timerId);
    },
    []
  );

  const handleDismissToast = useCallback((id: string) => {
    const timerId = toastTimersRef.current.get(id);
    if (timerId !== undefined) {
      window.clearTimeout(timerId);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleEncrypted = useCallback(
    (result: EncryptionResult, title: string, qrGenerated: boolean) => {
      const updated = addHistoryRecord({
        title,
        operation: 'encrypt',
        status: 'success',
        algorithm: result.payload.alg,
        kdf: result.payload.kdf,
        iterations: result.payload.iter,
        payloadBytes: result.metadata.payloadBytes,
        note: qrGenerated ? 'Đã tạo mã QR PNG' : 'Chỉ xuất chuỗi mã hóa (vượt kích thước QR)',
      });
      setHistory(updated);
    },
    []
  );

  const handleDecrypted = useCallback(
    (success: boolean, iterations: number, payloadBytes: number, note?: string) => {
      const updated = addHistoryRecord({
        title: success ? 'Giải mã QR thành công' : 'Thử giải mã QR thất bại',
        operation: 'decrypt',
        status: success ? 'success' : 'error',
        algorithm: CRYPTO_CONSTANTS.ALGORITHM,
        kdf: CRYPTO_CONSTANTS.KDF,
        iterations,
        payloadBytes,
        note,
      });
      setHistory(updated);
    },
    []
  );

  const handleDeleteHistoryItem = useCallback(
    (id: string) => {
      setHistory(deleteHistoryRecord(id));
      handleNotify('info', 'Đã xóa bản ghi lịch sử');
    },
    [handleNotify]
  );

  const handleClearHistory = useCallback(() => {
    setHistory(clearHistory());
    handleNotify('info', 'Đã xóa toàn bộ lịch sử cục bộ');
  }, [handleNotify]);

  const handleTransferToDecrypt = useCallback((serializedPayload: string) => {
    setTransferredPayload(serializedPayload);
    setActiveTab('decrypt');
    const el = document.getElementById('cong-cu');
    el?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleJumpToEncrypt = useCallback(() => {
    setActiveTab('encrypt');
    const el = document.getElementById('cong-cu');
    el?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen bg-[#060B18] text-slate-100 cyber-grid-surface">
      <Header onSelectWorkspaceTab={setActiveTab} />

      <main>
        <HeroSection onSelectMode={setActiveTab} />

        {/* Core Encrypt / Decrypt Workspace */}
        <section id="cong-cu" className="border-b border-slate-800/80 py-16 sm:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
              <div>
                <p className="text-sm font-medium text-blue-400">
                  Không gian xử lý mật mã trực tiếp
                </p>
                <h2 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                  {activeTab === 'encrypt'
                    ? 'Mã hóa thông điệp thành mã QR'
                    : 'Quét mã QR & Giải mã thông điệp'}
                </h2>
              </div>

              {/* Clean Segmented Mode Switch — No page reload */}
              <div
                role="tablist"
                aria-label="Chuyển đổi chế độ mã hóa và giải mã"
                className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-slate-800 bg-[#0B1224] p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'encrypt'}
                  onClick={() => setActiveTab('encrypt')}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                    activeTab === 'encrypt'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Lock className="h-4 w-4" aria-hidden="true" />
                  <span>Mã hóa thông điệp</span>
                </button>

                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === 'decrypt'}
                  onClick={() => setActiveTab('decrypt')}
                  className={`inline-flex min-h-[40px] cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                    activeTab === 'decrypt'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                  }`}
                >
                  <Unlock className="h-4 w-4" aria-hidden="true" />
                  <span>Giải mã thông điệp</span>
                </button>
              </div>
            </div>

            {/* Single-elevation primary workspace container */}
            <div className="mt-7 rounded-2xl border border-slate-800 bg-[#0B1224] p-5 sm:p-8">
              {activeTab === 'encrypt' ? (
                <EncryptPanel
                  onEncrypted={handleEncrypted}
                  onPipelineUpdate={setPipelineTelemetry}
                  onTransferToDecrypt={handleTransferToDecrypt}
                  onNotify={handleNotify}
                />
              ) : (
                <DecryptPanel
                  externalPayload={transferredPayload}
                  onConsumeExternalPayload={() => setTransferredPayload(null)}
                  onDecrypted={handleDecrypted}
                  onPipelineUpdate={setPipelineTelemetry}
                  onNotify={handleNotify}
                />
              )}
            </div>
          </div>
        </section>

        <PipelineSimulator telemetry={pipelineTelemetry} />

        <HistorySection
          records={history}
          onDeleteOne={handleDeleteHistoryItem}
          onClearAll={handleClearHistory}
          onJumpToEncrypt={handleJumpToEncrypt}
        />

        <GuideSection />

        <TestSuiteSection onNotify={handleNotify} />
      </main>

      <Footer />

      <ToastContainer toasts={toasts} onDismiss={handleDismissToast} />
    </div>
  );
}
