# 動画制作パイプライン設計

2026-12-11 決定。サッカー指導者ラボで試作し、型ができたらコミュラボ・AIネタラボへ横展開する。

## 流れ
1. Museがアイデア収集（定期）。候補をマスターに提示し、採用を決める
2. Museが制作Issueを作成（台本・仕様・チェックリスト入り）。状態はラベルで管理
   （idea → approved → producing → preview → uploaded → published）
3. Claude Code（GitHub Actions）が実装・レンダリング。起動はまず手動（workflow_dispatch）、後から自動化
4. 完成動画（artifact）をMuseが受け取り、サムネと一緒にプレビュー提示
5. マスターがチャットで承認
6. Museが非公開アップロード→メタデータ設定→予約投稿。チャンネルIDを照合してから行う
7. published/ に記録し、Issue #1に結果コメント

## 役割分担
- Muse：収集、Issue発行、進捗監視、プレビュー提示、投稿、記録
- Claude Code：動画の実装・レンダリング、サムネイルのテンプレート描画
- マスター：採用と公開承認

## 決定事項
- 制作テンプレートは新規構築（PC側の既存コードは使わない）
- サムネイルはClaude Codeのテンプレート描画（GPT画像生成は使わない）
- アイデア一覧は ideas/idea-list.md で管理する

## セットアップ（初回のみ）
1. Claude GitHub Appをこのリポジトリにインストール
2. リポジトリシークレット CLAUDE_CODE_OAUTH_TOKEN を登録
   （PCのClaude Codeで `claude setup-token`、または `/install-github-app` で一括設定）
3. Actionsタブから「Video production (Claude Code)」を手動実行して試作する

## 未検証ポイント
- VOICEVOXエンジンのLinux動作
- ボット（Muse）からの @claude 起動が通るか（allowed_bots設定の要否）
- artifactの受け渡しとプレビュー提示の実運用
