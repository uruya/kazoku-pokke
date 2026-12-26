# RailwayからVercel Hobbyへの移行

確認日: 2026-12-26。対象: 夫婦二人の個人・非商用利用。

## 採用構成と費用

| 項目 | 移行先 | 料金の前提 |
| --- | --- | --- |
| Next.js Web / Server Actions | Vercel Hobby | 無料枠内で0円。超過時は停止・制限される |
| 毎日のメール・Push通知 | Vercel Cron | 1日1回、Functionsの無料枠を消費 |
| PostgreSQL / Auth | 既存Supabase | Freeの場合0円。現在の契約は管理画面で確認 |
| メール配信 | 既存Resend | 現在の契約・無料枠内の利用量を確認 |
| kazoku-pokke.jp | 既存ドメインを維持 | ドメイン更新料は残る |

Railwayの約900円/月を削減対象とする。Vercel Hobbyは個人・非商用限定なので、このアプリへの課金・広告導入時には再検討する。別サービスでの収益化とは分けて判断する。Supabase Freeは500 MBのDB枠と低稼働時の一時停止がある。無料枠・契約の確認なしに総額0円とは断定しない。

Cloudflare Workers Freeも候補だが、10ms CPU制限とNext.jsアダプター、Prisma/Web Pushの検証・変更が増えるため今回採用しない。既存のNext.js構成を直接動かせるVercelを選ぶ。

## 設定

- `vercel.json`: Next.js、既存DBに合わせたシンガポールリージョン、ビルドごとのPrisma生成、毎日23:00 UTCのCron。
- `sin1` に配置し、シンガポールのSupabaseへの往復遅延を抑える。
- `/api/cron/reminders`: VercelのGETと既存の手動POSTに対応。両方とも `CRON_SECRET` 必須。HEADでは送信しない。
- HobbyのCronは日本時間8:00〜8:59に実行される。再試行は自動では行わない。
- `.vercelignore`: ローカルの環境ファイル、バックアップ、デモ成果物をアップロードから除外。
- DBスキーマ変更はない。ビルド時に `prisma migrate deploy` は実行しない。将来スキーマを変更したときはバックアップ後に `npm run db:deploy` を別途実行する。

## 切り替え手順

1. Vercelの個人Hobbyアカウントにプロジェクト `kazoku-pokke` を作成。既存プロジェクトがあれば再利用する。有料チームやProトライアルを選択しない。
2. Railway Webサービスから次の本番設定をVercel **Production** へ引き継ぐ。ローカル `.env` にはVAPID鍵がないため、それだけで移行しない。
   - `DATABASE_URL`, `DIRECT_URL`
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   - `NEXT_PUBLIC_APP_URL=https://kazoku-pokke.jp`
   - `CONTACT_EMAIL`, `RESEND_API_KEY`, `REMINDER_EMAIL_FROM`, `CRON_SECRET`
   - `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`
3. DB接続先が既存Supabaseであることを確認。実行用はTransaction poolerの6543番と `pgbouncer=true&connection_limit=1`、管理用はSession poolerの5432番を使う。DBを作り直さない。
4. `npm run typecheck`、`npm run lint`、単体テスト、本番ビルドを検証する。DB統合テストは専用のテストDBで行い、本番DBへ向けない。
5. Vercelへデプロイし、生成URLで `/api/health`、`/login`、`/privacy`、認証なしのCronが401になることを確認する。環境変数はログやPRに貼らない。
6. RailwayのCronを停止してからVercelのProduction Cronを有効にする。二重実行を避け、切り替えは日本時間8時台を避ける。アプリの送信済みチェックは同時実行の排他制御ではない。
7. Vercelに `kazoku-pokke.jp` を追加。DNS管理画面でVercelが実際に提示するレコードへ変更する。メール用MX/TXTやResendのDKIM/SPFは変更しない。
8. TLS発行・DNS反映を確認。独自ドメイン、Supabase Auth Site URL、VAPID鍵を維持すると、既存CookieとPush購読の継続が可能。二人の端末でログイン・家庭データ・保存・通知設定を確認する。
9. 翌朝のCronログとメール・Push通知を確認。必要な場合のみ `npm run reminders:trigger` で手動送信する。この操作は実際の通知を送る。
10. 正常稼働確認後にRailwayの旧Web・Cronを停止。不要なVolume等を確認する。別プロジェクトが同じワークスペースにあれば影響を調べる。課金停止には **Billing → Active Plan → Cancel Plan** も確認する。サービス停止だけで基本料金がなくなるとは限らない。未精算の利用料は残り得る。
11. GitHub連携の自動デプロイをVercelへ設定し、Railway側の自動デプロイを無効にする。`.railway/` は復旧用として当面残す。`railway config apply` を不用意に実行しない。

## 復旧

切り替え中に障害が出た場合はVercel Cronを止め、DNSを保存しておいたRailwayの値へ戻し、旧Webと旧Cronを再開する。DBを共有しているためDBを巻き戻さない。Railway解約後は再契約・再配置が必要になる可能性があるため、先に動作確認を終える。

## 公式資料

- [Vercel Hobby](https://vercel.com/docs/plans/hobby)
- [Vercel Cronの制限](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing)
- [Vercel Cronの認証・運用](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs)
- [Cloudflare Workers料金](https://www.cloudflare.com/plans/developer-platform-pricing/)
- [Supabase Freeの休止](https://supabase.com/docs/guides/platform/free-project-pausing)
- [Railway課金・解約](https://docs.railway.com/pricing/faqs)

## 今回の作業状況（2026-12-26）

- Vercel: `uruyas-projects/kazoku-pokke`、Hobby。Node.js 22、sin1。
- 本番デプロイ: `dpl_Ezfbhwaz2jeuv9gKEtYYnzKg48zi`（ビルド成功・本番昇格済み）。
- Railwayの12項目をProductionへ引き継ぎ済み。DIRECT_URLだけlocalhostから既存Supabase Session poolerへ修正。
- DBの読み取り接続・既存家庭データの存在を確認。データ移行やスキーマ変更なし。
- `/api/health` 200、`/login` 200、認証なしCron 401を確認。64件の単体テスト、型チェック、Lint成功。ローカルの本番ビルドは環境制限で失敗したため、Vercel上の本番ビルドで検証済み。DB統合テストは接続制限で未完了。
- Vercel Cron登録済み。旧Railway remindersのcronScheduleを無効化済み。
- Cloudflare DNS切り替え・TLS発行済み。独自ドメインからVercelの応答を確認（ヘルスチェック200、ログイン200、Cron認証なし401、HEAD 405）。
- 利用者による独自ドメインでの家庭データ表示確認済み。
- 旧Railway Web/CronのGitHub自動デプロイ連携を解除済み。解約後の確認で両サービスのactiveDeploymentsは空、Cronと次回実行なし、Volumeは0件。
- Railwayの解約予約をAPIで確認: `cancelAtPeriodEnd=true`、契約終了は2026-12-30 11:00 JST。終了日までは契約表示がactiveのまま。未精算の利用料金が最終請求される可能性は残る。
- 翌朝の実際のメール・Push配信はまだ未確認。Cron定義と認証の動作を検証済み。
- DNSの推奨値: `@ CNAME 2b30eba1d230736e.vercel-dns-017.com`、DNSのみ（プロキシOFF）。MX/TXTやネームサーバーは維持する。
