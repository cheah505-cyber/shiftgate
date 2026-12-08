# 254 条命中，100% 属实，只有 2% 值得修

*一个只给自己仓库打满分的检查工具，证明不了什么。所以我把 Shiftgate 的 `doctor` 指向 84 个自己不维护的公开仓库，逐条回磁盘核对，然后按数字改了三处。*

Shiftgate 提供一个只读命令 `doctor`，检查编码 Agent 周边的接线问题：仓库上方的指令文件、全局配置、混用的包管理器、膨胀过头的入口文档。它对自己仓库的报告是零告警——这是关于它最没有信息量的一句话。

于是 2026-12-08 我把 `doctor` 0.2.3 跑在 84 个公开仓库上，记录全部命中，再用一个**不导入被检规则代码**的独立脚本，逐条回到磁盘复核。

结论不太好看，但有用：**254 条命中，254 条在事实上都成立，只有 5 条是维护者可能真会去修的。**

## 方法

候选仓库来自 GitHub 搜索 API，按 star 排序，限定 `archived:false fork:false` 和体积区间。七个查询：JavaScript、TypeScript、Python、Go、Rust，外加 `bun` 与 `deno` 两个 topic。每类取前 8–27 个，去重后得到 84 个：TypeScript 27、JavaScript 23、Python 12、Go 12、Rust 9，另有 1 个无主语言的清单仓库。star 区间 3,856–33,419。

有三个决定比样本本身更重要：

- **`--no-host`**。六条规则里 `SG-DOC-01`、`02`、`04` 审的是本机——全局指令、全局 skill、全局记忆。带上它们测的就是我这台机器，不是仓库。
- **`--config <空>`**。样本仓库自带的 `.shiftgate.json` 不能改变判定它的严重级别。否则一个仓库可以把自己被测试的那条规则关掉。
- **独立复核**。每条命中都回到克隆目录重读：锁文件在不在、那一行有没有那句话、入口文件按另一套计数方式重新数一遍。

`check`——九道 handoff 契约检查——完全没测。84 个仓库没有一个有 `HANDOFF.md`，它在这里无话可说。

## 结果

84 个仓库里 17 个至少产出一条命中，67 个干净。

| 命中码 | 规则 | 命中 | 仓库 | 磁盘属实 | 可触发的分母 |
|---|---|---|---|---|---|
| `foreign-runtime-api` | SG-DOC-05 | 229 | 11 | 229 | 有 JS/TS 源码的仓库 |
| `disallowed-lockfile` | SG-DOC-05 | 18 | 9 | 18 | 51 个有锁文件 |
| `oversized-entry-doc` | SG-DOC-06 | 3 | 3 | 3 | 33 个入口文件 |
| `multi-lockfile-dir` | SG-DOC-05 | 2 | 2 | 2 | 80 个锁文件目录 |
| `dual-entry-conflict` | SG-DOC-03 | 2 | 2 | 2 | 9 个两文件俱全 |
| `oversized-handoff` | SG-DOC-06 | 0 | 0 | — | 0 个有 `HANDOFF.md` |

分母才是重点。20 个仓库有 `AGENTS.md`，13 个有 `CLAUDE.md`，9 个两者都有——所以一条“双入口冲突”规则最多只能对这 9 个仓库说话。**无法适用的规则也谈不上漏报**；只报命中数、不报分母，是营销不是测量。

## 三类成色

**值得修：5 条（2.0%）。** 三份入口文档超过 200 行预算：`eggjs/egg` 206 行、`Automattic/harper` 228 行、`sqlc-dev/sqlc` 的 `CLAUDE.md` 269 行。两个目录同时躺着两份锁文件：`honojs/hono` 的基准测试夹具、`dmtrKovalenko/fff` 的 `packages/`。

**真实但无意义：246 条（96.9%）。** 被 `SG-DOC-05` 命中的 13 个仓库里，有 12 个是**自己声明了 Bun 或 Deno** 的项目：根目录 `bun.lock`、`packages/fff-bun`、`adapters/bun`、`src/core/deno/`、`tap/run-deno.ts`。规则的默认策略是 `allowedRuntimes: ["node"]`，所以它其实在猜“这是不是一个纯 Node 仓库”——而这个猜测恰恰在那些专门支持多运行时的项目上全错。

**与维护者意图相悖：3 条（1.2%）。**

1. `JoeanAmier/TikTokDownloader` 是个 **Python** 项目。命中在 `static/js/sdk-glue.js:2991`——一段带版本号 banner 的压缩第三方 SDK，落在一句环境探测里：`"object" == typeof Deno && Deno && "object" == typeof Deno.version`。这行确实访问了 `Deno.version`；但这个仓库不是纯 Node 项目，这段代码也不是它自己写的。
2. `NVIDIA/auto-ontology` 的 `AGENTS.md` 正文自己写明：部署与嵌入指引放这里，维护者约定留在 `CLAUDE.md`。拆分是有意且成文的；规则只看到“两个实质文件”。
3. `ahmedkhaleel2004/gitdiagram` 的 `AGENTS.md` 是 `next dev` 写在 `<!-- BEGIN:nextjs-agent-rules -->` 之间的五行生成块。规则给的建议是“把 `CLAUDE.md` 改成指针”——照着做会删掉真正的文档，留下生成的空壳。

## 0.2.4 改了什么

三处修复，每一处都能指回上面某一行证据；还有一处**故意不改**：

- **默认策略改为跟随仓库自己的声明。** 树里出现 `bun.lock`、`bun.lockb` 或 `deno.lock`，该运行时就被加进本次的有效集合。而 `.shiftgate.json` 里显式写下的 `allowedRuntimes` 原样使用、永不被扩展——显式列表是决定，不是猜测。
- **`foreign-runtime-api` 只扫 JavaScript 项目。** 要求树里存在 `package.json`、`deno.json`、`bunfig.toml`、`jsr.json`、`tsconfig.json` 等清单，或任意一份锁文件；并跳过 `vendor/`、`vendors/`、`third_party/`、`third-party/` 下的内容。
- **`dual-entry-conflict` 接受双向指针**，并豁免由工具重新生成的文件。
- **`oversized-entry-doc` 原样保留。** 三条命中、三条为真、零噪声，它配得上自己的位置。

用 0.2.4 重扫同一批 84 个克隆：

| | 0.2.3 | 0.2.4 |
|---|---|---|
| 命中总数 | 254 | 17 |
| 有命中的仓库 | 17 | 9 |
| 干净仓库 | 67 | 76 |

剩下 17 条再次逐条回盘复核：17 条全部属实。其中 11 条集中在三个仓库——`panva/jose`、`capricorn86/happy-dom`、`serverless-dns`——它们确实用了 Deno 或 Bun，但**没有**对应的锁文件，工具无法从树里推断出来。现在这是“值得一问”，而不是伪装成结论的猜测。

## 修复本身也有 bug，是复测抓出来的

第一版的“生成文件豁免”还匹配了 `do not edit` 这个短语。而这是普通文档里常见的句子——`auto-ontology` 的 `CLAUDE.md` 写着 “Do not edit `pyproject.toml` manually for deps”——于是该文件被当成机器生成，一条真实冲突被悄悄吞掉。

同一批样本重跑时才暴露：命中数少掉的比我能解释的多了一条。

现在标记集合是 `BEGIN:<name>`、`auto-generated`、`machine-generated`、`generated automatically`。教训一点也不微妙：**一个只把数字推向你想要的方向的修复，不构成它有效的证据。**

## 局限

- **`SG-DOC-03` 的冒泡部分从未被触发。** 克隆都放在 `/tmp` 下，上方没有指令文件，`parent-instruction-bubbling` 按构造就是 0。本次实测对它没有任何结论。
- **浅克隆缺子模块**，子模块里的 `Bun.*` 调用看不到。误差方向是漏报。
- **一个样本、一天、按 star 排序。** 热门仓库被过度代表；更接近目标用户的个人小仓库反而不足。
- **“值得修”是判断。** 机械结论（磁盘上是否为真）可复现；认定 206 行的入口文件是个问题，是我的判断。
- **样本里没有任何 `HANDOFF.md`**，九道 `check` 门禁在这里没有数据。

## 方法比指标重要

写基于规则的检查器，如果只有一条可迁移的经验，那就是：**会响的规则不等于有用的规则。**“2%”这个数字之所以存在，只因为每条命中都被回读了一遍；少了这一步，254 听起来像发现，而 17 听起来像退步。

同一个项目、同一天，两个数字。差别只是一个 `--config`、三处诚实的修复，以及愿意重跑那批让工具难看的样本。

实测样本、脚本与逐条记录都在仓库的 `tools/survey/` 下；带分母和局限的完整表格是 `docs/REPO-SURVEY-2026-12.md`。

```sh
npx --yes shiftgate@0.2.4 doctor
```

同一个仓库里用两个以上编码 Agent 的话，种子试点还开着：欢迎贴一份脱敏的首次运行结果，包括什么都没查出来的那种。
