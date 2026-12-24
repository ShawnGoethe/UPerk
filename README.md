# UPerk · 会员权益管家

把分散在酒店、外卖、银行和各类会员卡里的权益放进一份可查询的个人台账。网页维护配额快照，WorkBuddy 或 OpenClaw 在本地记录使用情况。

- 12 个平台、39 组等级模板，其中美团覆盖 6 个等级、66 条明细。高价值标记为整理建议，具体规则以平台实际展示为准。
- 支持 CSV 导入、到期与低余量提示。折扣和不限次权益可查阅，有明确次数的权益可录入台账。
- 网页使用 Cloudflare Workers 和 D1。个人 Agent 使用 Python 3.10+ 标准库和本地 SQLite。无需向 Agent 提供网页登录密码。

## 已有站点？先连接个人账号

1. 在自己的 UPerk 站点注册并登录。展开「平台与等级模板」，选择一项有次数的权益，核对本期总次数、已用次数和日期后保存。公共模板不会自动加入个人台账。
2. 打开「微信 / OpenClaw 接入准备」，生成只读密钥并立即安全保存。密钥有效期 30 天，重新生成会使旧密钥失效。丢失时在同一处撤销。
3. 下载本仓库并解压，在项目根目录打开 PowerShell 7。下面的地址换成你自己的可信 HTTPS 站点根地址，不带 /api。请在本机隐藏输入框粘贴密钥，勿发到聊天、提交到仓库或写入技能文件。

~~~powershell
$env:BENEFITS_URL = 'https://your-site.example'
$env:BENEFITS_TOKEN = Read-Host '只读密钥' -MaskInput
$env:BENEFITS_AGENT_DB = "$HOME/.uperk-personal.sqlite3"
python ./skills/uperk/agent_tracker.py list
~~~

返回 JSON 即可继续。空列表表示该用户尚无记录。Windows 如果只有 py 启动器，可将 python 换成 py -3。上述变量只在当前进程和它启动的子进程有效。桌面程序或后台服务需要在其实际运行环境单独配置。

## WorkBuddy 接入

1. 在项目根目录运行下面的命令，生成包含 SKILL.md 和 agent_tracker.py 的技能包。
~~~powershell
Compress-Archive -Path ./skills/uperk/* -DestinationPath ./uperk.zip -Force
~~~
2. 在 WorkBuddy 打开「技能 → 添加技能 → 上传技能」，选择 uperk.zip，检查「已安装」列表。也可直接把本仓库作为工作目录，指定运行 skills/uperk/agent_tracker.py。
3. 完全退出已运行的 WorkBuddy，再从配置好三个变量的终端启动桌面程序，或在任务执行环境注入同名变量。确认执行环境能运行 Python、访问站点并读写指定 SQLite 文件。
4. 新建会话，选择 uperk，输入「查询我的酒店早餐权益，列出剩余次数和到期日，只查询」。若找不到脚本，请指定解压目录下脚本的完整路径。

[WorkBuddy 官方技能说明](https://www.codebuddy.cn/docs/workbuddy/From-Beginner-to-Expert-Guide/Function-Description/Skills-Market)

## OpenClaw 接入

1. 将整个 skills/uperk 目录复制到目标 Agent 的工作区，确保结构是 <工作区>/skills/uperk/SKILL.md 和同目录的 agent_tracker.py。默认工作区示例见下方。
~~~bash
mkdir -p ~/.openclaw/workspace/skills
cp -R skills/uperk ~/.openclaw/workspace/skills/
~~~
2. 在运行 OpenClaw 的进程或服务中设置 BENEFITS_URL、BENEFITS_TOKEN 和 BENEFITS_AGENT_DB。使用服务的密钥管理功能注入令牌。数据库建议使用持久卷上的绝对路径。使用沙箱时确保三个变量、Python 和技能文件在沙箱中可用。
3. 重启服务以加载变量，开启新会话，输入「用 uperk 列出近期到期或次数不足的权益」。若没有结果，在同一执行环境运行下方 reminders 命令比对。

[OpenClaw 官方技能说明](https://docs.openclaw.ai/tools/skills)

## 查询和本地记账

每个账号选一个主 Agent 记账。两套独立数据库之间不会同步。以下命令在技能目录中执行。

~~~bash
python agent_tracker.py list --q 酒店
python agent_tracker.py reminders
python agent_tracker.py history
~~~

一次早餐实际使用后，请先确认权益 ID、次数和事件编号。下面是示例，执行会修改本地账本，重试同一次使用须复用相同事件编号。

~~~bash
python agent_tracker.py use 12 1 --confirm --event-id breakfast-001 --note "早餐"
~~~

remaining 等于总次数减去中心已用及本地额外已用。过期或未生效时 available 为 0。快照变化后若返回 null，核实新快照之外的额外已用次数，再运行 reconcile。请先备份本地数据库。

~~~bash
python agent_tracker.py reconcile 12 0 --confirm --note "已核实中心包含此前全部使用"
~~~

只读 API 使用 Authorization 头，格式为 Bearer 加空格和密钥。GET /api/me 查看身份，GET /api/templates 查模板，GET /api/benefits?q=酒店 查个人台账，GET /api/benefits/12 查单项。401 时检查密钥是否过期或被替换。403 时检查调用是否为只读请求。

微信绑定、自动领取和定时主动推送均需另行实现。技能包提供本地脚本与使用说明，尚未完成两款客户端的端到端实机验证。

## 自行部署 Cloudflare

准备 Node.js 22+、npm 和 Cloudflare 账号。在仓库根目录运行以下命令。

~~~bash
npx wrangler login
npx wrangler d1 create uperk
~~~

复制 wrangler.example.jsonc 为 wrangler.jsonc，将 YOUR_D1_DATABASE_ID 替换为上一步返回的数据库 ID。保留 DB 绑定名。新库依次执行以下命令。

~~~bash
npx wrangler d1 execute uperk --remote --file schema.sql
npx wrangler d1 execute uperk --remote --file templates.sql
npx wrangler d1 execute uperk --remote --file meituan.sql
npx wrangler deploy
~~~

访问部署输出的 HTTPS 地址，注册并添加一条测试权益，再按本文开头验证。已有数据库先备份并核对表结构，初始化脚本不会自动迁移旧表。站点默认开放注册，个人部署建议限制访问并为注册和登录设置速率限制。请勿录入银行卡号、验证码或账户密码等资料。
