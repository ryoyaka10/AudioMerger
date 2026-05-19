# UI 方針書 — Audio Merger

最終更新: 2026-05-19 (v2 — プロフェッショナル基準で全面改訂)

---

## 1. デザインコンセプト

**"Quiet Confidence"** — 静かな自信。
落ち着いたライトベース × ディープネイビー × 控えめなアンバーアクセントで、
プロフェッショナル・ビジネス向けのオーディオツールとしての信頼感と
モダンな先進性を両立させる。

### 旧コンセプトからの転換点（v1 → v2）

| v1 (Dark Precision) | v2 (Quiet Confidence) |
|---|---|
| ネオンバイオレット (#7c3aed) を主役 | ディープネイビー (#1e3a5f) を主役 |
| 暗背景 #09091a + 発光グロウ | ライト基調 #f5f7fa + 無装飾 |
| `rounded-xl / 2xl` の強い角丸 | `rounded-md / lg` の節度ある角丸 |
| 色付き巨大シャドウ | `shadow-sm / md` の精細シャドウ |
| `animate-bounce` の遊び心 | 控えめな `transition-colors / pulse` |
| Unicode ♪ + 自作 SVG | lucide-react の統一アイコンセット |
| Inter のみ | Inter + Noto Sans JP（日本語品質向上） |

---

## 2. カラーパレット（3色システム）

ユーザー要件「最大3色（メイン・サブ・強調色）」を厳守。
グレースケールは構造色として別枠で扱う。

| 役割 | 色名 | HEX | Tailwind |
|------|------|-----|----------|
| **メインカラー** | Deep Navy | `#1e3a5f` | `primary` |
| **サブカラー** | Off-White | `#f5f7fa` | `bg`（ページ背景） |
| **アクセントカラー** | Amber | `#d97706` | `accent` |

### グレースケール（構造色）

| 用途 | HEX | Tailwind |
|------|-----|----------|
| サーフェス（カード）背景 | `#ffffff` | `bg-surface` |
| サブトル背景（入力欄等） | `#f8fafc` | `bg-subtle` |
| 細ボーダー | `#e2e8f0` | `border` |
| 強ボーダー | `#cbd5e1` | `border-strong` |
| 主要テキスト | `#0f172a` | `content` |
| サブテキスト | `#475569` | `content-muted` |
| 補助テキスト | `#94a3b8` | `content-dim` |
| エラー | `#dc2626` | `danger` |

**禁則**: 上記以外の有彩色を一切使わない。透明度 (`/10` `/20` 等) は構造色のみ可、メイン/アクセントカラーには使わない（ネオン感を避けるため）。

---

## 3. タイポグラフィ

- **欧文**: Inter（next/font で自己ホスト）
- **和文**: Noto Sans JP（next/font で自己ホスト）
- **数字**: `tabular-nums` クラスで等幅化（時間表記の安定性）

### サイズ・ウェイトのスケール

| 用途 | クラス | 補足 |
|------|--------|------|
| ページタイトル | `text-2xl font-semibold` | tracking-tight |
| セクション見出し | `text-base font-medium` | |
| 本文 | `text-sm` | デフォルト |
| ラベル | `text-xs font-medium uppercase tracking-wider` | content-muted |
| 補助 | `text-xs` | content-dim |
| 数値（時間） | `text-sm tabular-nums` | |

**禁則**: `font-bold` の濫用禁止。`semibold` 以上は見出しのみ。

---

## 4. 角丸・シャドウ規則

| 要素 | 角丸 | シャドウ |
|------|------|---------|
| カード（メイン） | `rounded-lg` (8px) | `shadow-sm` |
| カード（浮上要素・モーダル） | `rounded-lg` | `shadow-lg` |
| ボタン | `rounded-md` (6px) | なし（プライマリのみ `shadow-sm`） |
| 入力欄 | `rounded-md` | なし |
| バッジ・小要素 | `rounded` (4px) | なし |

**禁則**:
- `rounded-xl` 以上の強い角丸は使わない
- `shadow-xl` `shadow-2xl` の大シャドウ禁止
- 色付きシャドウ (`shadow-primary/30` 等) 禁止

---

## 5. コンポーネントスタイル規則

### プライマリボタン
```
h-9 px-5 rounded-md bg-primary text-white text-sm font-medium
hover:bg-primary-hover transition-colors duration-150
disabled:opacity-50 disabled:cursor-not-allowed
shadow-sm
```

### セカンダリボタン
```
h-9 px-4 rounded-md border border-border bg-surface text-sm text-content
hover:border-border-strong hover:bg-subtle transition-colors duration-150
```

### アイコンボタン
```
w-9 h-9 rounded-md border border-border bg-surface
flex items-center justify-center text-content-muted
hover:border-border-strong hover:text-content hover:bg-subtle
transition-colors duration-150
```

### 入力欄
```
h-8 px-3 rounded-md border border-border bg-subtle text-sm text-content
text-center tabular-nums
focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary
transition-colors
```

### カード
```
bg-surface border border-border rounded-lg shadow-sm
```

### モーダル背景
```
fixed inset-0 bg-content/40 backdrop-blur-sm
```
（backdrop は黒 40% 透過。ボケすぎないよう backdrop-blur-sm に抑える）

---

## 6. アイコン

- **lucide-react** で統一（音符・追加・閉じる・ダウンロード・チェック等）
- Unicode アイコン（♪・☕・✓等）は使用禁止
- アイコンサイズは `w-4 h-4`（標準）または `w-5 h-5`（強調）

---

## 7. アニメーション・インタラクション

| 用途 | 方法 |
|------|------|
| ホバー色変化 | `transition-colors duration-150` |
| ローディング | `animate-pulse` または lucide の `Loader2` を `animate-spin` |
| プログレスバー | `transition-all duration-300` |
| ドラッグ中 | `opacity-50` のみ |

**禁則**:
- `animate-bounce` 禁止
- `active:scale-95` 等のスケール変化禁止
- バックグラウンドグロー（`blur-3xl` 等の発光装飾）禁止

---

## 8. レイアウト

- **対象**: PC のみ。最小幅 1024px 想定
- **コンテンツ最大幅**: `max-w-3xl`（896px → よりコンパクトに）
- **垂直配置**: 中央揃え。ページ上部から `py-12` のゆとり
- **カード間隔**: `gap-4`（16px）
- **セクション間 padding**: `p-6`（24px）

---

## 9. NG ルール（禁則一覧）

- ❌ 3色を超える有彩色の追加
- ❌ メイン/アクセントカラーの透明度変調（ネオン感）
- ❌ 暗背景・ダークモードへの逆戻り
- ❌ `rounded-xl` 以上の強い角丸
- ❌ `shadow-xl` 以上の大シャドウ・色付きシャドウ
- ❌ `animate-bounce` `active:scale-*` 等の派手アニメーション
- ❌ Unicode 絵文字・記号によるアイコン代用
- ❌ 背景グロー・発光装飾
- ❌ Google Fonts CDN 実行時ロード（next/font 必須）
- ❌ モバイル対応コードの追加
