<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## 本地开发工作流（用户偏好）

- 启动 dev server 时**直接打开**开发页面，不要询问。
  - **端口以 `package.json` 的 `dev` 脚本为准**（当前 `next dev -p 3126` → `http://localhost:3126/`），不要写死：每次启动先看一眼 `-p` 后面的数字，以后改了端口就跟着打开新端口。
  - 一律用 `localhost`，**不要**用 `127.0.0.1`（dev 资源会被 `allowedDevOrigins` 拦截导致页面不水合）。
  - **每次启动 dev 之前先删掉 `.next`**（`Remove-Item .next -Recurse -Force`）：避免旧产物/旧 RSC 缓存导致「改了没生效」的假象；启动成功后立刻打开页面。
- 以"停止 dev server"结尾的流水线（lint / build / 提交等）跑完后，**不要**自动重启 dev。
- 改动完成后**不要**自动跑 `lint` / `build`（`tsc` 同理）：只有明确说了"跑 lint""build""提交"这类指令时才跑。
  - 日常改完只在浏览器里（`localhost:<package.json dev 里的端口>`）自测效果，汇报保持简短，不要每次都附一大串检查报告。
- **PowerShell 的命令分隔符是 `;`**（本机默认是 Windows PowerShell 5.1，不支持 `&&` 连接多条命令）：需要串行执行多条命令时写成 `cmd1; cmd2`，不要用 `&&`。

## 打包与部署（Windows 本机必读）

- `pnpm deploy`（= `pnpm i && pnpm build && pnpm copy`）会产出 `.next/standalone`，这一步要在
  `node_modules` 里建**大量符号链接**。Windows 普通用户没有 `SeCreateSymbolicLinkPrivilege`，
  直接跑必然报：

  ```
  Error: EPERM: operation not permitted, symlink '..\..\..\@swc+helpers@0.5.15\node_modules\@swc\helpers' ...
  ```

  所以本机要打可 `node server.js` 启动的包时：**以管理员身份运行终端**，再执行 `pnpm deploy`
  （或开启「设置 → 隐私和安全性 → 开发者选项 → 开发人员模式」，`AllowDevelopmentWithoutDevLicense=1`）。
  Linux / 容器 / CI 上没有这个限制，这也是打正式包的首选环境。
- 只在本机验证 / 用 `pnpm start` 起服务时，用 `NEXT_SKIP_STANDALONE=1 pnpm build`：
  跳过 standalone（只出普通 `.next`），代价是没有 `server.js`，也就跑不了 `pnpm copy`。

## 提交与推送（用户偏好，优先级最高）

- **不要自动 `git commit` / `git push`**：改完文件就把改动留在工作区，等用户确认。
- 只有用户明确说了「提交」「commit」「push」「推上去」这类指令时才提交；说了「push」也才推送。
- 一次指令只覆盖当次：这次的提交不构成下次的默认行为，下轮改完仍然不主动提交。
- 「版本号工作流」同样只在用户明确要求时才执行。

## 提交规范（Commit 质量）

> 来源：[Arcadi4/skills · commit](https://github.com/Arcadi4/skills/blob/main/commit/SKILL.md)（CC-BY-SA-4.0），中文整理；与上一节同时生效。

### 原子提交

一次提交 = 一个逻辑变更、一个意图。**如果一句话里不得不写「并且」，就该拆开。**

- 通过：「修结算流程里的空指针解引用」
- 失败：「修购物车内商品数量 bug、更新用户模型、补测试」→ 这是三个提交

每次提交都要**独立**（单独看也能懂）、**可构建**（能编译、测试能过）、**完整**（不留半成品）。原子不等于小：只做一件事的重构改 20 个文件也可以是一次原子提交。检验标准是**能否单独 revert**。

**红旗信号**（出现任意一条就拆）：

- 主题里出现「和 / and」，或一个提交同时像两种类型（feat + fix）
- 想写「杂项」「各种」「清理」「更新」这类词
- 正文描述的是互不相关的改动
- 改动 A 可以独立于改动 B 回滚

**回滚边界门**：提交一个大暂存区之前，先用一句话一条列出其中独立可回滚的边界。如果需要列超过一条，即使它们相互耦合、或者只有全部改完测试才能通过，也要拆。**「它们耦合」不是原子性的理由**——用每一步都可构建的过渡提交，或者说明为什么确实不存在独立的回滚边界。

常见借口：

| 说法 | 现实 |
| --- | --- |
| 「做 X 的时候顺手修的」 | 工作上下文 ≠ 提交边界；存在的理由不同 = 不同的提交 |
| 「两个都是 `chore`」 | 同一类型 ≠ 同一意图；`chore: update prettier` ≠ `chore: add dependency` |
| 「拆得太较真了」 | 非原子提交会破坏 bisect、让回滚变复杂、让 review 变难 |
| 「测试文件太小了」 | 没有最小行数；测试是 `test:` 类型，永远单独提交 |
| 「它们深度耦合」 | 耦合只解释暂存顺序，不解释提交边界；提交之间互相依赖很正常 |
| 「我自己数一下字符就行」 | 手数一定会错，永远用长度门脚本 |

### 提交信息

**先看仓库约定**：`git log --oneline -20`，照抄现有格式。

- 前缀：Conventional types（`feat:` / `fix:`）？模块名（`auth:` / `ui:`）？还是没有？
- 大小写与标点：首字母大写还是全小写？结尾有没有句号？
- scope：仓库已有括号 scope（`feat(auth):`）就只用现存的，**不要发明 scope**，也不要把类型当 scope（`fix(perf):` 是错的）。
- 没有历史可参考？选一种并保持一致：Conventional Commits（`type(scope): summary`）或纯前缀（`area: summary`）。

**主题行**：

- 最长 72 个字符。把下面的脚本写成临时可执行文件来运行，**不要裸跑 `git commit`，也不要自己数字符**。
- 前缀之后以祈使动词开头：`add`、`fix`、`extract`、`remove`；不要用 `the <名词>`、`make`、`let's` 这类。
- 用正式的技术语言，不要口语化的句式（如 "make X Y, not Z"、"do X instead of Y"）。

```bash
#!/usr/bin/env bash
# commit-length-gate.sh "subject" ["body paragraph" ...] — 主题之后的每个参数成为一段 -m 正文
set -euo pipefail
[[ $# -ge 1 ]] || { echo "usage: $0 \"subject\" [\"body\"...]" >&2; exit 1; }
s=$1; shift
((${#s} <= 72)) || { echo "Subject too long: ${#s} chars (max 72): $s" >&2; exit 1; }
a=(-m "$s"); for b in "$@"; do a+=(-m "$b"); done
exec git commit "${a[@]}"
```

```powershell
# commit-length-gate.ps1 "subject" ["body paragraph" ...] — 主题之后的每个参数成为一段 -m 正文
param([Parameter(Mandatory, Position = 0)][string]$Subject, [Parameter(ValueFromRemainingArguments)][string[]]$Body)
if ($Subject.Length -gt 72) { throw "Subject too long: $($Subject.Length) chars (max 72)`n$Subject" }
$c = @('-m', $Subject) + @(foreach ($p in $Body) { '-m', $p })
git commit @c
```

**正文**：

- **尽量不写正文**。让主题自解释；只有主题需要进一步论证时才写。
- 正文解释**为什么**，不是「改了什么」（diff 已经说明）。写散文，**不要用项目符号或清单**。一句 why 通常就够；如果超过 3 个 `-m` 段，说明这个提交不够原子。
- 绝不写：
  - **文件清单**：「3 个文件变更、5 个测试」是噪音；
  - **计划内部术语**：不要任务编号、wave/phase、步骤标签，提交要在 `git log` 里独立成立；引用 issue tracker 的 ticket ID，而不是计划产物；
  - **代码符号**：不要 `foo()`、`bar`、`x.y.z`，diff 里本来就能看到标识符，用散文描述改动的效果。

**提交类型**（参考；始终以仓库现有约定为准）：

| 类型 | 含义 |
| --- | --- |
| `feat` | 面向用户的新功能 |
| `fix` | 面向用户的 bug 修复 |
| `docs` | 仅文档或注释 |
| `style` | 格式、空白、lint ——**永远不要用于 CSS 改动** |
| `refactor` | 代码重构、无行为变更 |
| `perf` | 性能优化 |
| `test` | 测试相关（修测试也用 `test:`，不用 `fix:`） |
| `chore` | 构建过程、依赖、工具 |
| `ci` | CI 配置与脚本 |

一个改动既是重构又是性能优化时，选一个强调的重点。

### 常见错误

| 错误 | 修法 |
| --- | --- |
| 「杂项清理」提交 | 每个清理项单独一个提交 |
| 生成文件与手写代码混在一起 | 生成文件单独提交 |
| 重命名与语义修改合在一起 | 先用 `git mv` 重命名，下一次提交再改内容 |
| 重命名拆到两次提交（删旧 + 加新） | 新旧一起暂存、一起提交，git 才能识别成 rename |
| 一个文件一个提交 | 按逻辑变更提交，不按文件 |
| 子代理的产出留在工作区没提交 | 合并子代理改动并适当提交 |
| 直接 `git commit` | 永远用长度门脚本，裸 commit 会绕过 72 字符限制 |
| 「机械倾倒式」正文（把变量、结构体、方法调用逐条追一遍） | 用 1–2 句说清人看得见的缺陷和修法 |
| 主题里用含糊动词（account for / handle / deal with） | 用具体动作（count / prevent / allow / clamp / strip） |

## 版本号工作流（用户偏好）

- 仅在用户要求升版本时执行；升版本前先判断「这轮够不够格」：跨多个功能或修复、或自上个 tag 以来积累了较多提交 → 该升。
- **顺序固定：先把功能提交 push 完，再更新版本号**，不要混在同一个提交里。
  1. 提交并推送功能改动；
  2. 改 `package.json` 的 `version`（功能新增升 minor，纯修复升 patch），单独提交 `chore(release): vX.Y.Z`；
  3. 推送后再打同名 tag（`git tag vX.Y.Z && git push origin vX.Y.Z`）——
     站点 `/update` 页的前端更新日志就是读 GitHub 的 tag/release，不打 tag 就不会出现新版本。
- 升版本时可以在提交说明里写清这轮的主线（换行分段、`【小节】` 可用），它会作为该版本的更新说明展示。
