<div align="center">
<p><a href="README.md">English</a> | <b>日本語</b></p>
    
<img src="docs/icons/icon-192.png" width="96" alt="Kotoba アイコン" />

# Kotoba 言葉

**無料で使える小さな日本語学習アプリ：単語カード・毎日の読解・シャドーイング**

Android・iPhone・PC対応 · インストール可能 · オフラインで使える · 広告なし・アカウント不要

[English](README.md) | **日本語**

[**アプリを開く →**](https://tana-jouhou72.github.io/kotoba/)

</div>

---

## 主な機能

| タブ | 内容 |
|---|---|
| **学 Study** | Ankiのような単語カード。日本語 → 英語、英語 → 日本語の2方向で学習できます。毎日決まった数の新しい単語と、間隔を少しずつ広げる復習（Again / Hard / Good / Easy）があります。 |
| **読 Read** | AIが作る短いレッスン。LINEのチャット、SNSの投稿、会話など、日常で使うカジュアルな日本語で書かれています。重要単語、カジュアルな表現パターン、問題、「書いてみよう」の作文課題つきです。 |
| **話 Shadow** | 自分のYouTubeプレイリストから毎日1本の動画でシャドーイングします。途中の動画は翌日に続きから、終わった動画は新しいランダムな動画に替わります。AIによる文字起こし、文のリピート、スロー再生つきです。 |
| **語 Words** | 単語を1つずつ、またはまとめて貼り付けて追加できます。読み、日本語の意味、ニュアンス、例文2つをAIが自動で入力します。 |

その他の機能：

- 🔔 **毎日のリマインダー：** 単語・レッスン・シャドーイングの通知を好きな時間に設定できます。単語の通知は、両方のカードデッキが終わるまで1時間ごとに届きます（オフにもできます）。
- 🔄 **同期：** スマホとパソコンの間でデータを同期できます。
- 📚 **単語リスト：** N2の入門デッキ122語と、JLPT N5〜N1のリストを50語ずつ追加できます。
- 🌏 **翻訳：** 英語またはクメール語で表示できます。

## 仕組み

```mermaid
flowchart LR
    A["📱 アプリ<br/>GitHub Pages"] -- "パスワード" --> B["⚙️ 自分のサーバー<br/>Cloudflare Worker"]
    B --> C["✦ Gemini<br/>AIテキスト"]
    B --> D["▶ YouTube<br/>自分のプレイリスト"]
    B --> E["🗄️ KVストレージ<br/>単語・同期・レッスン"]
    B -. "プッシュ通知" .-> A
```

- **アプリ**（`docs/`）はHTML・CSS・JavaScriptだけで作られています。単語は端末に保存されるので、オフラインでも使えます。
- **サーバー**（`worker/`）は小さなCloudflare Workerで、AI・同期・通知を担当します。
- **すべて無料プランで動きます：** GitHub Pages、Cloudflare Workers、Gemini API、YouTube Data API。支払い設定は不要です。

> 🔒 **このリポジトリにAPIキーは含まれていません。** APIキーとアプリのパスワードはCloudflareのシークレットにだけ保存しているので、リポジトリを公開できます。

## 自分用のコピーを作る

所要時間は約25分、すべて無料です。

1. **このリポジトリをフォーク**し、**Settings → Pages** でブランチ `main`、フォルダ `/docs` からデプロイします。アプリは `https://<あなたのユーザー名>.github.io/kotoba/` で開けます。
2. [aistudio.google.com/apikey](https://aistudio.google.com/apikey) で **Gemini APIキーを取得**します。
3. 無料の [Cloudflare](https://dash.cloudflare.com/sign-up) アカウントで **サーバーをデプロイ**します：
   ```bash
   cd worker
   npx wrangler login
   npx wrangler kv namespace create KOTOBA   # 表示されたidをwrangler.tomlに貼り付け
   npx wrangler deploy
   npx wrangler secret put APP_PASSWORD      # 長いパスワードを自分で決める
   npx wrangler secret put GEMINI_API_KEY
   ```
4. **シャドーイングを使う場合（任意）：** Google CloudでYouTube APIキーを作成し（*YouTube Data API v3* を有効化）、`npx wrangler secret put YOUTUBE_API_KEY` を実行します。プレイリストは **公開** または **限定公開** にしてください。
5. **アプリを開いて Settings へ。** WorkerのURLとパスワードを貼り付けて **Save & test** をタップし、ホーム画面にインストールして、リマインダーをオンにします。

## ヒント

- ⌨️ **PCでは：** `Space` で答えを表示、`1`〜`4` で評価、`H` でヒント、`Esc` で終了。Shadowでは `Space` で再生・一時停止、`←` で5秒戻る、`R` で文をリピートします。
- 🌙 **学習日の切り替えは午前4時です。** 夜中の1時に勉強しても前日の分としてカウントされます。
- 💾 **Settings → Export backup** で全単語のバックアップを保存できます。
- ⏰ **リマインダー** は設定した時間から約5分以内に届きます。

## クレジット

- JLPT単語リストは [open-anki-jlpt-decks](https://github.com/jamsinclair/open-anki-jlpt-decks)（MIT）を使用しています。元はJonathan Wallerさんの [tanos.co.uk](http://www.tanos.co.uk/jlpt/) のリスト（CC BY）です。
- フォント：Google FontsのNoto Serif JP、Zen Kaku Gothic New、Noto Sans Khmer。

## 作り方について

アプリの設計とプロンプトは自分で考え、コードはClaudeをコーディングアシスタントとして使い、動くまで改善を繰り返して作りました。このプロジェクトを通して、LLMのAPIを実際に使えるプロダクトにする方法を学びました。

<div align="center"><sub>頑張って！ 一日一歩。</sub></div>
