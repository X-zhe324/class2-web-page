# 班级回忆网页 Cloudflare 部署

当前站点导航层级与各页面返回规则以 SITE_STRUCTURE.md 为准，后续界面重构需要保留其中的父子关系。

此目录是独立的 Cloudflare Worker 部署副本，原有 `最终成品` 文件未改动。根路径 `/` 是新的班级总站，原启程页保留在 `/entry/`，照片球保留在 `/sphere/`。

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
- `/entry/` 和原先启程页的入口资源必须保留完整结构，因为它加载 `/entry/entry.js`。
- `migrations/0003_community_accounts.sql` 增加账号、会话和注册限流表。`npm run deploy` 会先完整导出线上 D1 和备份引用图片，再应用待执行迁移、部署 Worker 并核对活动、个人故事和账号数量。
- 账号模块位于 `src/modules/auth.js`、`src/modules/admin.js` 和 `src/modules/security.js`。注册使用 PBKDF2 加盐哈希，账号默认待管理员审核，登录后通过 HttpOnly 会话 Cookie 识别身份。开放注册本身不会授予社区访问权限。
- 管理员通过 `/admin/` 登录，使用现有 `ADMIN_TOKEN` 密钥。管理员可以审核、停用账号，并将已启用账号设为协管。注册用户不能被提升为根管理员。
- 注册资料包括姓名、用户名、手机号、邮箱和密码。联系方式目前未验证，短信/邮件推送、好友申请、实时聊天、公告发布和小游戏仍是后续模块，首页对应入口已预留。
- 注册时会记录账号资料使用同意时间，以及用户是否选择接收未来班级通知。当前不会发送短信或邮件。
- 首页及认证弹窗位于 `public/index.html` 和 `public/portal/`。共享认证客户端位于 `public/modules/auth-client.js`。社区、公告栏和小游戏的模块入口分别位于 `public/community/`、`public/bulletin/` 和 `public/games/`。

部署前需完成 Cloudflare 邮箱验证，并创建 D1 数据库与 R2 bucket。不要将 `.local-admin-token.txt` 上传到 `public/` 或提交到版本库。
