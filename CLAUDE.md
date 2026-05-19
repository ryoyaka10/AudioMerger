# CLAUDE.md — Audio Merger プロジェクト

このファイルを読んだ場合、必ず以下の設計ドキュメントも読み込んでください：
- `要件定義書.md` — 機能要件・非機能要件の全詳細
- `システム設計書.md` — アーキテクチャ・技術スタック・ファイル構造
- `UI方針.md` — デザインシステム・カラーパレット・UI規約

## プロジェクト概要

ブラウザのみで完結する音声ファイル結合ツール（Web アプリ）。
複数の音声ファイルをアップロード・並べ替えしてマージ・ダウンロードできる。
PCのみ対応（モバイル不要）。

## 技術スタック

- **フレームワーク**: Next.js 14 (App Router) + TypeScript
- **スタイル**: Tailwind CSS（カスタムカラーシステム）
- **音声処理**: @ffmpeg/ffmpeg 0.12.x（ブラウザ内 WASM 処理）
- **D&D**: @dnd-kit/core + @dnd-kit/sortable
- **デプロイ**: Vercel

## ディレクトリ構造

```
app/          - Next.js App Router（layout.tsx, page.tsx, globals.css）
components/   - React コンポーネント（AudioMerger.tsx, MergeModal.tsx）
lib/          - ユーティリティ（types.ts, audioUtils.ts, ffmpegProcessor.ts）
```

## 重要な実装注意点

1. FFmpeg はクライアントサイドのみ → `'use client'` + `next/dynamic` で `ssr: false`
2. FFmpeg コアは CDN からロード: `unpkg.com/@ffmpeg/core@0.12.6`
3. 音声結合は `filter_complex concat` を使用（混合フォーマット対応）
4. 出力トリムは `atrim` フィルターで実装（start=N:end=N）
5. DnD の drag 中はファイルの × ボタンクリックのため `onPointerDown` で伝播停止

## 機能追加時の注意

- 新機能追加時は要件定義書・システム設計書・UI方針をすべて確認して整合性を保つこと
- カラーパレットは UI方針.md の3色システムから逸脱しないこと
- モバイル対応は追加しないこと

## 将来の追加候補（未実装）

- 各ファイルへの個別トリム機能
- 波形表示
- フェードイン/アウト効果
- AI ノイズ除去（外部 API 利用）
