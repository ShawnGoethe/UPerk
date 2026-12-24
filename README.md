# UPerk · 会员权益目录

适用于 WorkBuddy、OpenClaw、Hermes、LightVela 和其他 AI 助手 的通用接入指令。可联网时读取接入文档和目录，无法联网时请附上技能说明与目录 CSV。能否保存记录、定时提醒和原生安装技能取决于助手版本与权限。

打开站点，复制一段话给 WorkBuddy、OpenClaw、Hermes、LightVela 和其他 AI 助手。公开目录无需注册、登录、密钥或配对码。个人平台选择、到期日、使用记录及提醒留在你选择的助手环境。

## 复制即用

1. 打开自己的 UPerk 首页，点「复制接入指令」。
2. 在 WorkBuddy 的私人任务或 OpenClaw 的私人会话中粘贴并发送。助手会读取 [技能说明](public/skill.md) 和完整目录。无法联网时可手动附上首页下载的 JSON 和技能说明。
3. 说明需求，例如「我有美团黑金，会员到 2027-08-31。本季度免费升房已用 1 次，额度到 2027-03-31。北京时间每天 9 点检查，截止前 7 天还有剩余就提醒我」。
4. 核对助手报告的剩余次数、定时任务 ID 和下次检查时间。没有持久存储或定时工具时，聊天本身无法保证跨会话记账或主动通知。

**WorkBuddy** 可直接在私人项目里使用接入指令。需要重复调用时，将 skills/uperk/SKILL.md 打包成 ZIP，通过「技能 → 添加技能 → 上传技能」导入，再提供站点地址。[官方技能说明](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market)

**OpenClaw** 可直接使用接入指令，或将 skills/uperk 复制到目标 Agent 工作区的 skills 目录。新建会话，指定 UPerk 站点地址。确保定时任务能读取同一份个人台账并发往私人渠道。[官方技能说明](https://docs.openclaw.ai/tools/skills)

## 公共接口

| GET 路径 | 内容 |
|---|---|
| /skill.md | 接入、记账、提醒和隐私规则 |
| /api/catalog/version | 权益更新时间 updated_ms，首次或版本不同时全量刷新目录，保留个人台账 |
| /api/catalog | 全部平台与等级的 JSON 数组，无分页 |
| /api/catalog.csv | UTF-8 CSV，含次数及周期 |

初始目录有 10 个平台、35 组等级。美团 6 个等级共 66 条明细，京东 PLUS 收录 17 条明细（外卖月卡与餐补分列），携程 7 档共 119 条，农业银行 VISA尊然白金卡（精粹）10 条，其余 20 组待补充。高价值标签为整理建议。空次数不代表零次。导出的目录不包含任何用户信息。助手侧的数据存储与隐私取决于所用服务。

## 部署

使用 Node.js 22.13+ 和 npm。复制 wrangler.example.jsonc 为 wrangler.jsonc，在下列创建步骤后填入 D1 数据库 ID，保留 DB 绑定。

~~~bash
node test.mjs
npx wrangler login
npx wrangler d1 create uperk
# 填好数据库 ID 再继续，以下为新库初始化
npx wrangler d1 execute uperk --remote --file schema.sql
npx wrangler d1 execute uperk --remote --file templates.sql
npx wrangler d1 execute uperk --remote --file meituan.sql
npx wrangler d1 execute uperk --remote --file jd.sql
npx wrangler d1 execute uperk --remote --file ctrip.sql
npx wrangler d1 execute uperk --remote --file cards.sql
npx wrangler d1 execute uperk --remote --file review.sql
npx wrangler d1 execute uperk --remote --file catalog-clock.sql
npx wrangler deploy
~~~

首页自动使用当前域名生成指令。已有京东目录的站点执行 ctrip.sql 更新携程并移除全球通及 PP 卡模板。旧版私有接口继续要求授权，注册已关闭，旧数据不会自动迁移至助手。skills/legacy_tracker.py 仅供已有密钥的旧版用户使用。请勿将个人台账保存在公开仓库中。

## 本地编辑

在首页选择「编辑本地副本」，可直接编辑、新增、删除和导出 CSV。草稿仅保存在当前浏览器，不会更新公共目录。运行 node offline.mjs 可生成内嵌完整初始数据的 UPerk-local.html。离线文件的浏览器存储可能受限，请导出 CSV 备份。

## 投稿与审核

网页可直接贡献、逐行纠错或附一张已脱敏的图片。助手使用 [投稿协议](public/skill.md)，须先让用户确认。每个来源 IP 每个整点小时允许 15 次请求。公开 GitHub Issues 请以「【权益】」开头，不要附个人信息。管理员点击导入后，从最近 100 个开放条目中筛选前 40 个匹配项，按编号去重。导入只读取内容，不会回复或关闭 Issue。

在 /admin 检查原始记录、来源与证据，可改后发布、驳回，或从纠错单下架原权益。GitHub 来稿需先手动核对并填写结构化字段。同名纠错请勾选覆盖。通过后刷新公共目录即可见。历史记录保存在 D1，未同步到 Git 文件或离线快照。图片仅供审核，审核后清除；超过 30 天的待审图片在后续新限流时段有请求时清理。文字与处理历史持续保存。AI 来源为投稿者自报。限流不能完全阻止垃圾信息。

### 部署或恢复后台

1. 部署前在本地 wrangler.jsonc 设置 vars.ADMIN_ID 和 vars.REPO_ID，均为 GitHub 数字 ID 的字符串。可从 api.github.com/users/用户名 和 api.github.com/repos/用户名/仓库名 的 id 字段获取。未设置管理员时仍需初始化 review.sql 才能读取目录。
2. 在受信任的项目目录运行以下命令。已有初始化码文件时，请先安全移走旧文件。恢复操作会替换旧初始化码。只有具备 D1 写入权限的维护者可重新生成。

~~~bash
node setup-admin.mjs
npx wrangler d1 execute uperk --remote --file .admin-init.sql --yes
npx wrangler d1 execute uperk --remote --file catalog-clock.sql
npx wrangler deploy
~~~

3. 打开 /admin，在首次配置中输入 .admin-code.txt 的内容。初始化码 24 小时内仅有效一次，登录会话有效 8 小时。使用后删除本地明文副本。不要分享或提交这些文件。
4. 点击后台的创建 OAuth App 链接，填写本站首页及后台显示的回调地址。仅在后台输入 Client ID 和 Client Secret。凭据保存在私有 D1，限制数据库访问和备份权限。使用另一浏览器窗口测试 GitHub 登录，只有配置的管理员编号可进入。无需授予仓库写入权限。

本地测试先运行 node test.mjs，再运行 node review-test.mjs。


