# 班级回忆网页 Cloudflare 部署

此目录是独立的 Cloudflare Worker 部署副本，原有 `最终成品` 文件未改动。

- `public/` 保存入口页、照片球页、场景图和姓名弹幕资源。
- `src/index.js` 提供活动卡 API，并使用 D1 保存卡片、R2 保存上传照片。
- `/api/classmates/:name` 保存启程页同学的图文故事，`/api/classmates/:name/profile` 保存生日、家乡、兴趣与个性签名等介绍资料。资料与图文页共存在 D1 的 `classmate_stories` 表。对个人介绍接口发送 `DELETE` 会清空个人资料并保留图文故事和照片。
- `seed-data/activities.json` 是首次部署时导入 D1 的 28 条活动数据。
- `migrations/0001_init.sql` 由 `npm run db:generate-migration` 生成。
- 生产 Worker 已部署到 `https://ustc2026cs2.com/`，Cloudflare Workers 地址为 `https://class2-web-page.2068482091.workers.dev/`。
- D1 数据库 `class-memory-2026cs2` 当前保存 28 条活动记录，R2 桶 `class-memory-2026cs2-images` 保存上传的图片。
- 管理写入接口通过 Cloudflare Worker Secret `ADMIN_TOKEN` 保护。浏览器第一次新增、编辑或删除时会提示管理员密码。
- 本地单元冒烟测试运行 `npm test`。线上连通性测试运行 `npm run test:live`，它会提示管理员密码，创建临时活动并上传、读取、删除测试图片，随后删除临时活动。
- 推荐通过 `npm run deploy` 发布。该命令会先备份 D1、活动和个人介绍数据及其引用的上传图片到 `backups/`，然后部署并逐项核对数据和图片哈希。备份目录已加入 `.gitignore`，不会推送到 GitHub。
- Worker 需要配置 Secret `ADMIN_TOKEN` 才能保存线上修改。安全部署会检查未授权写入请求返回 401，若 Secret 缺失导致 503 会在完成前报错。
- 根路径 `/` 与 `/entry/` 都必须提供完整的启程页弹窗结构，因为两者加载同一份 `entry.js`。

部署前需完成 Cloudflare 邮箱验证，并创建 D1 数据库与 R2 bucket。不要将 `.local-admin-token.txt` 上传到 `public/` 或提交到版本库。
