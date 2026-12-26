# 本番運用・障害復旧手順

最終更新: 2026-12-26

移行先はVercel Hobby。切り替えが完了するまではRailwayの稼働状況も確認する。具体的な切り替え・課金停止手順は [Vercel移行](vercel-migration.md) を参照。

## 監視方針

- デプロイ後に `GET /api/health` を確認する。このエンドポイントはDBへ接続しないため、別途ログインして家庭データが表示できることも確認する。
- 外部監視を利用する場合は `https://kazoku-pokke.jp/api/health` を監視する。二人の利用では5分間隔の監視は必須とせず、無料枠の消費も確認する。
- VercelのDeploymentsとRuntime Logsでデプロイ・実行エラーを確認する。Cronの実行履歴と通知結果を毎日確認する。失敗時は `npm run reminders:trigger` で手動再実行する（自動再試行はない）。
- ログへ子どもの名前、メール本文、招待トークンなどの個人情報を追加しない。

## バックアップ方針

子どもの名前・生年月日・予定を扱うため、バックアップを公開リポジトリへ保存しない。

- 目標復旧時点（RPO）: 最大24時間前。最低7日分を保持する。
- 目標復旧時間（RTO）: 障害を確認してから8時間以内。
- 有料構成の選択肢: Supabase Proの自動日次バックアップ（7日保持）。現在の低コスト運用ではFreeと手動バックアップを使う。
- Freeプランの場合: 週1回とDBマイグレーション前にSupabase CLIで論理バックアップを取得する。この場合のRPOは最大7日となる。
- 手動バックアップは暗号化した個人用ストレージへ保存し、30日後に削除する。接続文字列やDBパスワードをファイル名・ログ・Gitへ残さない。

### 手動バックアップ

1. Supabase Dashboardの **Connect** からSession poolerの接続文字列を取得する。
2. リポジトリ外に日付付きの空ディレクトリを作る。
3. 端末の環境変数 `SUPABASE_DB_URL` に接続文字列を一時設定する。
4. 次を実行する。

```bash
supabase db dump --db-url "$SUPABASE_DB_URL" -f roles.sql --role-only
supabase db dump --db-url "$SUPABASE_DB_URL" -f schema.sql
supabase db dump --db-url "$SUPABASE_DB_URL" -f data.sql --use-copy --data-only -x "storage.buckets_vectors" -x "storage.vector_indexes"
```

5. 3ファイルが空でないことを確認し、まとめて暗号化して個人用ストレージへ移す。
6. 環境変数を解除し、暗号化前のファイルを削除する。

## 復旧手順

1. 変更作業を止め、障害発生時刻と影響範囲を記録する。
2. アプリだけの障害ならVercelで直前の正常なデプロイへRollbackする。DBは巻き戻さない。
3. DB破損・誤削除なら復旧対象時刻を決め、Supabaseの **Database → Backups** から直前の正常なバックアップを選ぶ。復元中は停止時間が発生する。
4. 手動復旧はSupabase公式手順に従い、新規プロジェクトでroles、schema、dataの順に検証する。本番DBへ直接試行しない。
5. 復旧後に、新規ログイン、家庭データ表示、招待、TODO作成、リマインド送信を確認する。
6. 原因、失われた可能性がある期間、再発防止策を記録する。

## Push通知の鍵管理

- WebとCronは同じVercelプロジェクトのProduction環境変数を使う。移行時は既存のVAPID鍵を引き継ぐ。
- VAPID秘密鍵はGitやログへ残さず、VercelのProduction環境変数で管理する。
- VAPID鍵を変更すると既存端末は通知を再設定する必要があるため、漏えい対応以外では不用意にローテーションしない。

## 定期確認

- 毎月、Vercelのエラー履歴、Supabaseのバックアップ、ResendとWeb Pushの送信失敗、各サービスの利用上限を確認する。
- 3か月に1回、最新バックアップを使った別環境への復元テストを行う。
- Vercel、Supabase、Resend、Cloudflareの管理者アカウントで多要素認証を使う。
