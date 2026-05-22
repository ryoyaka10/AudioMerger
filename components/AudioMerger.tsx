'use client';

import Link from 'next/link';
import { useState, useRef, useCallback, useEffect, type DragEvent } from 'react';
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  rectSortingStrategy,
  arrayMove,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Music2,
  X,
  ChevronDown,
  UploadCloud,
  GripVertical,
  Trash2,
  Combine,
  FilePlus2,
  Loader2,
} from 'lucide-react';
import type { AudioFile, OutputFormat, MergeStatus } from '@/lib/types';
import { getAudioDuration, formatTime, parseTime, formatFileSize } from '@/lib/audioUtils';
import MergeModal from '@/components/MergeModal';

// ─── SortableFileCard ────────────────────────────────────────────────────────

function SortableFileCard({
  file,
  index,
  onRemove,
  onHover,
  onHoverEnd,
}: {
  file: AudioFile;
  index: number;
  onRemove: (id: string) => void;
  onHover: (file: AudioFile, rect: DOMRect) => void;
  onHoverEnd: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: file.id,
  });

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`select-none ${isDragging ? 'opacity-50 z-10' : ''}`}
      onMouseEnter={(e) => {
        if (!isDragging) onHover(file, e.currentTarget.getBoundingClientRect());
      }}
      onMouseLeave={onHoverEnd}
    >
      <div className="group">
        {/* Card */}
        <div
          className="relative bg-surface border border-border rounded-md
            hover:border-border-strong transition-colors duration-150"
        >
          {/* Drag handle area (top half) */}
          <div
            {...attributes}
            {...listeners}
            className="cursor-grab active:cursor-grabbing px-3 pt-3 pb-2"
          >
            <div className="flex items-center gap-1.5 mb-2">
              <GripVertical className="w-3.5 h-3.5 text-content-dim opacity-0 group-hover:opacity-100 transition-opacity" />
              <span className="text-xs font-medium text-content-dim tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
            </div>

            <div className="flex items-center justify-center h-16 bg-subtle rounded">
              <Music2 className="w-6 h-6 text-content-muted" strokeWidth={1.5} />
            </div>
          </div>

          {/* File info */}
          <div className="px-3 pb-3">
            <p className="text-xs text-content truncate" title={file.name}>
              {file.name.replace(/\.[^/.]+$/, '')}
            </p>
            <div className="flex items-center justify-between mt-1">
              <span className="text-[10px] text-content-dim tabular-nums">
                {formatTime(file.duration)}
              </span>
              <span className="text-[10px] text-content-dim">
                {formatFileSize(file.size)}
              </span>
            </div>
          </div>

          {/* Remove button */}
          <button
            onClick={(e) => {
              e.stopPropagation();
              onRemove(file.id);
            }}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2 right-2 w-5 h-5 rounded
              flex items-center justify-center text-content-dim
              hover:bg-danger/10 hover:text-danger
              transition-colors duration-150 opacity-0 group-hover:opacity-100"
            title="削除"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Component ──────────────────────────────────────────────────────────

export default function AudioMerger() {
  const [files, setFiles] = useState<AudioFile[]>([]);
  const [startTime, setStartTime] = useState('0:00');
  const [endTime, setEndTime] = useState('0:00');
  const [totalDuration, setTotalDuration] = useState(0);
  const [outputFormat, setOutputFormat] = useState<OutputFormat>('mp3');
  const [showFormatMenu, setShowFormatMenu] = useState(false);
  const [mergeStatus, setMergeStatus] = useState<MergeStatus>('idle');
  const [mergeProgress, setMergeProgress] = useState(0);
  const [mergeMessage, setMergeMessage] = useState('');
  const [outputBlob, setOutputBlob] = useState<Blob | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [hoveredFile, setHoveredFile] = useState<{ file: AudioFile; rect: DOMRect } | null>(null);
  const [conversionInfo, setConversionInfo] = useState<{
    current: number;
    total: number;
    progress: number;
    message: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  useEffect(() => {
    const total = files.reduce((sum, f) => sum + f.duration, 0);
    setTotalDuration(total);
    setEndTime(formatTime(total));
    if (files.length === 0) setStartTime('0:00');
  }, [files]);

  const addFiles = useCallback(async (incoming: FileList | File[]) => {
    const arr = Array.from(incoming).filter(
      (f) =>
        f.type.startsWith('audio/') ||
        f.type === 'video/mp4' ||
        f.name.match(/\.(mp3|m4a|wav|flac|ogg|aac|opus|wma|mp4)$/i)
    );
    if (arr.length === 0) return;

    const isMp4 = (f: File) => /\.mp4$/i.test(f.name) || f.type === 'video/mp4';
    const mp4Files = arr.filter(isMp4);
    const otherFiles = arr.filter((f) => !isMp4(f));

    let convertedMp4Files: File[] = [];
    if (mp4Files.length > 0) {
      try {
        const { convertToMp3 } = await import('@/lib/ffmpegProcessor');
        for (let i = 0; i < mp4Files.length; i++) {
          setConversionInfo({
            current: i + 1,
            total: mp4Files.length,
            progress: 0,
            message: '準備中...',
          });
          const mp3 = await convertToMp3(mp4Files[i], (progress, message) => {
            setConversionInfo({
              current: i + 1,
              total: mp4Files.length,
              progress,
              message: message ?? '変換中...',
            });
          });
          convertedMp4Files.push(mp3);
        }
      } catch (err) {
        console.error('MP4 conversion error:', err);
      } finally {
        setConversionInfo(null);
      }
    }

    const allFiles = [...otherFiles, ...convertedMp4Files];
    if (allFiles.length === 0) return;

    const audioFiles: AudioFile[] = await Promise.all(
      allFiles.map(async (file) => ({
        id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
        file,
        name: file.name,
        duration: await getAudioDuration(file),
        size: file.size,
      }))
    );
    audioFiles.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' })
    );
    setFiles((prev) => [...prev, ...audioFiles]);
  }, []);

  const removeFile = useCallback((id: string) => {
    setFiles((prev) => prev.filter((f) => f.id !== id));
  }, []);

  const clearAll = useCallback(() => {
    setFiles([]);
    setStartTime('0:00');
    setEndTime('0:00');
    setTotalDuration(0);
    setOutputBlob(null);
  }, []);

  const handleDragEnd = useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setFiles((prev) => {
        const oldIndex = prev.findIndex((f) => f.id === active.id);
        const newIndex = prev.findIndex((f) => f.id === over.id);
        return arrayMove(prev, oldIndex, newIndex);
      });
    }
  }, []);

  const handleExternalDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDragOver(false);
      if (e.dataTransfer.files.length > 0) addFiles(e.dataTransfer.files);
    },
    [addFiles]
  );

  const handleMerge = useCallback(async () => {
    if (files.length === 0) return;

    setMergeStatus('merging');
    setMergeProgress(0);
    setMergeMessage('準備中...');
    setOutputBlob(null);

    try {
      const { mergeAudioFiles } = await import('@/lib/ffmpegProcessor');
      const startSec = parseTime(startTime);
      const endSec = parseTime(endTime);

      const blob = await mergeAudioFiles(
        files,
        outputFormat,
        startSec > 0 ? startSec : undefined,
        endSec < totalDuration ? endSec : undefined,
        (progress, msg) => {
          setMergeProgress(progress);
          if (msg) setMergeMessage(msg);
        }
      );

      setOutputBlob(blob);
      setMergeStatus('complete');
    } catch (err) {
      console.error('Merge error:', err);
      setMergeStatus('error');
      setMergeMessage(
        err instanceof Error
          ? err.message
          : '不明なエラーが発生しました。コンソールをご確認ください。'
      );
    }
  }, [files, outputFormat, startTime, endTime, totalDuration]);

  const handleDownload = useCallback((customName: string) => {
    if (!outputBlob) return;
    const name = customName?.trim() || 'merged_audio';
    const url = URL.createObjectURL(outputBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${name}.${outputFormat}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [outputBlob, outputFormat]);

  const closeMergeModal = useCallback(() => {
    setMergeStatus('idle');
    setMergeProgress(0);
    setMergeMessage('');
  }, []);

  return (
    <div className="min-h-screen bg-bg py-6 px-6">
      <div className="max-w-3xl mx-auto">
        {/* Header */}
        <header className="mb-3">
          <div className="flex items-center justify-between">
            <div>
              <Link href="/">
                <h1 className="text-2xl font-semibold text-content tracking-tight hover:text-accent transition-colors duration-150 cursor-pointer">
                  Audio Merger
                </h1>
              </Link>
              <p className="text-content-muted text-sm mt-1">
                音声ファイルをブラウザ上で結合・ダウンロードできます
              </p>
            </div>
            <div className="flex items-center gap-2 text-xs text-content-dim">
              <span className="w-1.5 h-1.5 rounded-full bg-accent" />
              <span>ブラウザ内処理</span>
            </div>
          </div>
        </header>

        {/* Main card */}
        <section className="bg-surface border border-border rounded-lg shadow-sm">
          {/* Files section */}
          <div className="p-4 border-b border-border">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-3">
                <h2 className="text-xs font-medium uppercase tracking-wider text-content-muted">
                  ファイル
                </h2>
                {files.length > 0 && (
                  <span className="text-xs text-content-dim tabular-nums">
                    {files.length} 件 · 合計 {formatTime(totalDuration)}
                  </span>
                )}
              </div>
              {files.length > 0 && (
                <button
                  onClick={clearAll}
                  className="w-9 h-9 rounded-md flex items-center justify-center text-content-muted
                    hover:bg-danger/10 hover:text-danger transition-colors duration-150"
                  title="すべてクリア"
                  aria-label="すべてクリア"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setIsDragOver(false);
                }
              }}
              onDrop={handleExternalDrop}
              className="relative"
            >
              {files.length === 0 ? (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className={`flex flex-col items-center justify-center gap-3 py-12 px-6 rounded-md border border-dashed
                    cursor-pointer transition-colors duration-150 ${
                      isDragOver
                        ? 'border-primary bg-primary/5'
                        : 'border-border hover:border-border-strong hover:bg-subtle'
                    }`}
                >
                  <UploadCloud
                    className={`w-8 h-8 ${isDragOver ? 'text-primary' : 'text-content-dim'}`}
                    strokeWidth={1.5}
                  />
                  <div className="text-center">
                    <p className="text-sm text-content">
                      ファイルをドラッグ＆ドロップ
                    </p>
                    <p className="text-xs text-content-muted mt-1">
                      または クリックしてファイルを選択
                    </p>
                    <p className="text-[11px] text-content-dim mt-2">
                      MP3 · M4A · MP4 · WAV · FLAC · OGG · AAC
                    </p>
                    <p className="text-[10px] text-content-dim mt-0.5">
                      MP4 は自動で MP3 に変換されます
                    </p>
                  </div>
                </div>
              ) : (
                <div
                  className={`relative rounded-md border bg-subtle p-4 ${
                    isDragOver ? 'border-primary' : 'border-border'
                  } transition-colors duration-150`}
                >
                  {isDragOver && (
                    <div className="absolute inset-0 rounded-md bg-primary/5 flex items-center justify-center z-20 pointer-events-none">
                      <p className="text-primary text-sm font-medium">
                        ここにドロップして追加
                      </p>
                    </div>
                  )}

                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={files.map((f) => f.id)}
                      strategy={rectSortingStrategy}
                    >
                      <div className="grid grid-cols-4 gap-3 max-h-[320px] overflow-y-auto pr-1">
                        {files.map((file, i) => (
                          <SortableFileCard
                            key={file.id}
                            file={file}
                            index={i}
                            onRemove={removeFile}
                            onHover={(f, rect) => setHoveredFile({ file: f, rect })}
                            onHoverEnd={() => setHoveredFile(null)}
                          />
                        ))}
                      </div>
                    </SortableContext>
                  </DndContext>

                  <p className="text-[10px] text-content-dim mt-3">
                    ドラッグで順序を変更できます
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Output settings */}
          <div className="p-4 border-b border-border">
            <h2 className="text-xs font-medium uppercase tracking-wider text-content-muted mb-4">
              出力設定
            </h2>

            <div className="grid grid-cols-2 gap-6">
              {/* Time range */}
              <div>
                <label className="block text-xs text-content-muted mb-2">
                  トリム範囲
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    placeholder="0:00"
                    className="w-20 h-8 px-2 rounded-md border border-border bg-subtle text-sm text-content
                      text-center tabular-nums
                      focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary
                      transition-colors"
                  />
                  <span className="text-content-dim text-xs">〜</span>
                  <input
                    type="text"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    placeholder="0:00"
                    className="w-20 h-8 px-2 rounded-md border border-border bg-subtle text-sm text-content
                      text-center tabular-nums
                      focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary
                      transition-colors"
                  />
                </div>
              </div>

              {/* Format */}
              <div>
                <label className="block text-xs text-content-muted mb-2">
                  出力フォーマット
                </label>
                <div className="relative">
                  <button
                    onClick={() => setShowFormatMenu(!showFormatMenu)}
                    className="h-8 w-32 px-3 rounded-md border border-border bg-subtle
                      text-sm text-content text-left
                      hover:border-border-strong hover:bg-surface
                      transition-colors duration-150
                      flex items-center justify-between"
                  >
                    <span>{outputFormat.toUpperCase()}</span>
                    <ChevronDown className="w-3.5 h-3.5 text-content-dim" />
                  </button>

                  {showFormatMenu && (
                    <>
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setShowFormatMenu(false)}
                      />
                      <div className="absolute left-0 top-full mt-1 bg-surface border border-border
                        rounded-md shadow-md z-30 w-32 overflow-hidden">
                        {(['mp3', 'wav', 'flac'] as OutputFormat[]).map((fmt) => (
                          <button
                            key={fmt}
                            onClick={() => {
                              setOutputFormat(fmt);
                              setShowFormatMenu(false);
                            }}
                            className={`block w-full px-3 py-2 text-sm text-left transition-colors duration-150 ${
                              outputFormat === fmt
                                ? 'bg-primary/5 text-primary font-medium'
                                : 'text-content hover:bg-subtle'
                            }`}
                          >
                            {fmt.toUpperCase()}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="p-4 flex items-center justify-between gap-3">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="h-11 px-5 rounded-md border border-border bg-surface text-sm font-medium text-content
                hover:border-border-strong hover:bg-subtle
                transition-colors duration-150
                flex items-center gap-2"
            >
              <FilePlus2 className="w-[18px] h-[18px]" strokeWidth={1.75} />
              ファイル追加
            </button>

            <button
              onClick={handleMerge}
              disabled={files.length === 0}
              className="h-11 px-6 rounded-md bg-primary text-white text-sm font-medium
                hover:bg-primary-hover transition-colors duration-150 shadow-sm
                disabled:bg-content-dim disabled:cursor-not-allowed disabled:shadow-none
                flex items-center gap-2"
            >
              <Combine className="w-[18px] h-[18px]" strokeWidth={2} />
              結合する
            </button>
          </div>
        </section>

        {/* Footer hint */}
        <p className="text-center text-content-dim text-xs mt-4">
          すべての処理はブラウザ内で完結し、音声データは外部に送信されません
        </p>
      </div>

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="audio/*,video/mp4,.mp3,.m4a,.wav,.flac,.ogg,.aac,.opus,.wma,.mp4"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* File info tooltip */}
      {hoveredFile && (
        <div
          className="fixed z-50 bg-content text-white rounded-md shadow-lg px-3 py-2 pointer-events-none"
          style={{
            left: hoveredFile.rect.left + hoveredFile.rect.width / 2,
            top: hoveredFile.rect.top - 8,
            transform: 'translate(-50%, -100%)',
            maxWidth: '320px',
          }}
        >
          <p className="text-xs font-medium break-all leading-snug">
            {hoveredFile.file.name}
          </p>
          <div className="flex gap-2 mt-1.5 text-[11px] text-white/70 tabular-nums">
            <span>再生時間 {formatTime(hoveredFile.file.duration)}</span>
            <span className="text-white/30">·</span>
            <span>{formatFileSize(hoveredFile.file.size)}</span>
          </div>
        </div>
      )}

      {/* MP4 → MP3 conversion modal */}
      {conversionInfo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-content/40 backdrop-blur-sm p-4">
          <div className="bg-surface border border-border rounded-lg shadow-lg w-[360px] p-8 flex flex-col items-center gap-5">
            <Loader2 className="w-7 h-7 text-primary animate-spin" />
            <div className="text-center">
              <h2 className="text-content text-base font-medium">
                MP4 を MP3 に変換中
              </h2>
              <p className="text-content-dim text-xs mt-1 tabular-nums">
                {conversionInfo.current} / {conversionInfo.total} ファイル · {conversionInfo.message}
              </p>
            </div>
            <div className="w-full">
              <div className="w-full h-1 bg-subtle rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-300"
                  style={{ width: `${Math.min(100, Math.max(0, conversionInfo.progress))}%` }}
                />
              </div>
              <p className="text-content-dim text-xs text-right mt-1.5 tabular-nums">
                {Math.min(100, Math.max(0, conversionInfo.progress))}%
              </p>
            </div>
          </div>
        </div>
      )}

      {mergeStatus !== 'idle' && (
        <MergeModal
          status={mergeStatus}
          progress={mergeProgress}
          message={mergeMessage}
          outputFormat={outputFormat}
          onDownload={handleDownload}
          onClose={closeMergeModal}
        />
      )}
    </div>
  );
}
