'use client';

import { useState } from 'react';
import { Loader2, Download, AlertCircle, AlertTriangle, CheckCircle2, X } from 'lucide-react';
import type { OutputFormat, MergeStatus } from '@/lib/types';

const INVALID_CHAR_PATTERN = /[/\\:*?"<>|]/g;
const INVALID_CHAR_REFERENCE = '/ \\ : * ? " < > |';

function getInvalidCharsInName(name: string): string[] {
  const matches = name.match(INVALID_CHAR_PATTERN);
  return matches ? Array.from(new Set(matches)) : [];
}

interface MergeModalProps {
  status: Exclude<MergeStatus, 'idle'>;
  progress: number;
  message: string;
  outputFormat: OutputFormat;
  onDownload: (filename: string) => void;
  onClose: () => void;
}

function sanitizeFilename(name: string) {
  return name.trim().replace(/[/\\:*?"<>|]/g, '_').slice(0, 200);
}

export default function MergeModal({
  status,
  progress,
  message,
  outputFormat,
  onDownload,
  onClose,
}: MergeModalProps) {
  const [filename, setFilename] = useState('merged_audio');
  const [hasWarned, setHasWarned] = useState(false);
  const invalidChars = getInvalidCharsInName(filename);
  const hasInvalid = invalidChars.length > 0;
  const finalName = sanitizeFilename(filename) || 'merged_audio';

  const handleFilenameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFilename(e.target.value);
    setHasWarned(false);
  };

  const handleDownloadClick = () => {
    if (hasInvalid && !hasWarned) {
      setHasWarned(true);
      return;
    }
    onDownload(finalName);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-content/40 backdrop-blur-sm p-4">
      <div className="bg-surface border border-border rounded-lg shadow-lg w-[360px]">
        {status === 'merging' && (
          <div className="p-8 flex flex-col items-center gap-5">
            <Loader2 className="w-7 h-7 text-primary animate-spin" />

            <div className="text-center">
              <h2 className="text-content text-base font-medium">結合中</h2>
              <p className="text-content-dim text-xs mt-1">{message}</p>
            </div>

            <div className="w-full">
              <div className="w-full h-1 bg-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
                />
              </div>
              <p className="text-content-dim text-xs text-right mt-1.5 tabular-nums">
                {Math.min(100, Math.max(0, progress))}%
              </p>
            </div>
          </div>
        )}

        {status === 'complete' && (
          <>
            <div className="p-6 flex flex-col items-center gap-2 border-b border-border">
              <CheckCircle2 className="w-8 h-8 text-primary" strokeWidth={1.5} />
              <h2 className="text-content text-base font-medium">結合が完了しました</h2>
            </div>
            <div className="p-4 flex flex-col gap-3">
              <div>
                <label className="block text-xs text-content-muted mb-1.5">
                  ファイル名
                </label>
                <div className={`flex items-stretch rounded-md border bg-subtle
                  transition-colors ${
                    hasWarned && hasInvalid
                      ? 'border-accent ring-2 ring-accent/20'
                      : 'border-border focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary'
                  }`}>
                  <input
                    type="text"
                    value={filename}
                    onChange={handleFilenameChange}
                    placeholder="merged_audio"
                    autoFocus
                    onFocus={(e) => e.target.select()}
                    className="flex-1 h-10 px-3 bg-transparent text-sm text-content
                      focus:outline-none rounded-l-md"
                  />
                  <span className="flex items-center px-3 text-sm text-content-muted
                    border-l border-border bg-surface rounded-r-md tabular-nums">
                    .{outputFormat}
                  </span>
                </div>

                {/* Always-visible reference for invalid characters */}
                <p className="mt-1.5 text-[11px] text-content-dim leading-snug">
                  ファイル名に使用できない文字：
                  <span className="font-mono ml-1 tracking-wide">{INVALID_CHAR_REFERENCE}</span>
                </p>

                {/* Warning notification (first download click with invalid chars) */}
                {hasWarned && hasInvalid && (
                  <div className="mt-2 p-2.5 rounded-md bg-accent/5 border border-accent/40 flex gap-2">
                    <AlertTriangle
                      className="w-4 h-4 text-accent flex-shrink-0 mt-0.5"
                      strokeWidth={2}
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-accent-hover leading-snug font-medium">
                        無効文字が含まれています。
                      </p>
                      <p className="text-xs text-accent-hover leading-snug mt-0.5">
                        もう一度ダウンロードを押すと「_」に置換され保存されます。
                      </p>
                      <p className="text-[11px] text-content-muted mt-1.5">
                        含まれる無効文字：
                        <span className="font-mono font-medium text-accent-hover ml-1 tracking-wider">
                          {invalidChars.join(' ')}
                        </span>
                      </p>
                    </div>
                  </div>
                )}
              </div>

              <button
                onClick={handleDownloadClick}
                className="h-11 rounded-md bg-primary text-white text-sm font-medium
                  hover:bg-primary-hover transition-colors duration-150 shadow-sm
                  flex items-center justify-center gap-2"
              >
                <Download className="w-[18px] h-[18px]" strokeWidth={2} />
                ダウンロード
              </button>
              <button
                onClick={onClose}
                className="h-11 rounded-md border border-border bg-surface text-sm text-content-muted
                  hover:bg-subtle hover:text-content transition-colors duration-150
                  flex items-center justify-center gap-2"
              >
                <X className="w-[18px] h-[18px]" />
                閉じる
              </button>
            </div>
          </>
        )}

        {status === 'error' && (
          <>
            <div className="p-8 flex flex-col items-center gap-3 border-b border-border">
              <AlertCircle className="w-8 h-8 text-danger" strokeWidth={1.5} />
              <h2 className="text-content text-base font-medium">エラーが発生しました</h2>
              <p className="text-content-muted text-xs text-center break-all">{message}</p>
            </div>
            <div className="p-4">
              <button
                onClick={onClose}
                className="w-full h-11 rounded-md border border-border bg-surface text-sm text-content-muted
                  hover:bg-subtle hover:text-content transition-colors duration-150
                  flex items-center justify-center gap-2"
              >
                <X className="w-[18px] h-[18px]" />
                閉じる
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
