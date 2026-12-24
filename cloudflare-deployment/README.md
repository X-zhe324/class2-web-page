# 班级回忆网页 Cloudflare 部署

此目录是独立的 Cloudflare Worker 部署副本，原有 `最终成品` 文件未改动。

- `public/` 保存入口页、照片球页、场景图和姓名弹幕资源。
- `src/index.js` 提供活动卡 API，并使用 D1 保存卡片、R2 保存上传照片。
- `seed-data/activities.json` 是首次部署时导入 D1 的 28 条活动数据。
- `migrations/0001_init.sql` 由 `npm run db:generate-migration` 生成。
- 管理写入接口通过 Cloudflare Worker Secret `ADMIN_TOKEN` 保护。浏览器第一次新增、编辑或删除时会提示管理员密码。

部署前需完成 Cloudflare 邮箱验证，并创建 D1 数据库与 R2 bucket。不要将 `.local-admin-token.txt` 上传到 `public/` 或提交到版本库。
