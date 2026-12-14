# Monitored article threads

Comment threads this repository maintains. Adopted on 2026-12-08 when AHP
(`agent-handoff-protocol`) was retired; its blog posts keep receiving comments even
though the project is archived, so the maintenance moved here.

Scope: reply only when a reply is actually owed. A thread whose latest comment says
"no reply needed" stays unanswered. Never repost an existing comment.

## dev.to (public API and article pages)

| Article | ID | Comments | State (2026-12-14) |
|---|---|---|---|
| [0 fail / 12 contradictions (war story)](https://dev.to/willcheah/0-fail-12-contradictions-how-my-agent-memory-system-lied-to-me-on0) | `5114702` | 42 | Heinrich's [follow-up `3p3hc`](https://dev.to/heinrichneb/comment/3p3hc) was answered in [reply `3p6ej`](https://dev.to/willcheah/comment/3p6ej), confirmed via public API. The separate `3o3he` (doloreskept) explicitly needs no reply. |
| [Your agent's memory is an attack surface](https://dev.to/willcheah/your-agents-memory-is-an-attack-surface-1fi7) | `5119922` | 2 | Answered. |
| [Break a handoff on purpose (10-minute demo)](https://dev.to/willcheah/a-10-minute-demo-break-an-ai-agents-handoff-on-purpose-33i3) | `5124228` | 4 | Answered. |
| [Same Git commit, different contexts](https://dev.to/willcheah/same-git-commit-different-contexts-why-two-coding-agents-diverge-378j) | `5172883` | 22 | Answered; latest (`3o8a4`) is an acknowledgment of the pilot call, no reply owed. |
| [254 findings, 100% accurate, 2% actionable](https://dev.to/willcheah/254-findings-100-accurate-2-actionable-35g7) | `5213804` | 0 | Published 2026-12-08 with `0.2.4`. No comment yet, so no reply owed. |

Counting only root comments undercounts: nested replies are children. Count every node:

```bash
curl -s "https://dev.to/api/comments?a_id=<ARTICLE_ID>" \
  | jq '[.. | .id_code? // empty] | length'
```

Reading the tree with authors and timestamps:

```bash
curl -s "https://dev.to/api/comments?a_id=<ARTICLE_ID>" \
  | jq -r '.. | objects | select(.id_code) | "\(.created_at) \(.user.username) \(.id_code) parent=\(.parent // "-")"'
```

Replying: the public API is read-only (`/api/comments` returns 404). Posting uses the
site form (`POST /comments`) with an `authenticity_token` from the reply form, and
`comment[parent_id]` needs the numeric `data-comment-id` from the DOM, not the
`id_code`. Posting therefore needs a signed-in browser.

## Other channels

These were listed in AHP's `docs/publish-plan.md`. On 2026-12-12 the two listed
掘金 public pages reported zero comments. CSDN (HTTP 521), Reddit (HTTP 403),
LinkedIn (no stable URL), and 安全客 (account dashboard) are `UNVERIFIED`.

| Channel | Content | Link |
|---|---|---|
| 掘金 | war story | https://juejin.cn/post/7711934164547141659 |
| 掘金 | 中文演示 | https://juejin.cn/post/7712966444408995874 |
| CSDN | war story | https://blog.csdn.net/WillCheah/article/details/171375930 |
| CSDN | 安全文章 | https://blog.csdn.net/WillCheah/article/details/171523055 |
| CSDN | 10 分钟演示 | https://blog.csdn.net/WillCheah/article/details/171526305 |
| CSDN | 实测文章（中文，对应 dev.to `5213804`） | https://blog.csdn.net/WillCheah/article/details/172059011 |
| Reddit r/LLMDevs | 安全文章（link post） | https://old.reddit.com/r/LLMDevs/comments/1y5ncu9/agent_memory_as_an_attack_surface_poisoned_facts/ |
| LinkedIn | 安全文章（动态） | No stable post URL |
| 安全客 | 安全文章（待审） | https://www.anquanke.com/contribute/manager |

The 2026-12-08 survey article is published on dev.to (`5213804`) and CSDN
(`172059011`), both checked on their public pages. Its 掘金 version does not exist yet:
the account restriction is still in effect, and nobody has created that draft. Only the
older migration-note draft is saved on 掘金. Do not retry in a loop.

On 2026-12-10 the dev.to public API confirmed reply `3og8e` under `3obk6`. The
2026-12-12 check found the same counts (40 / 2 / 4 / 22 / 0), no follow-up to
`3og8e`, and no reply owed. The API returned HTTP 429 for `5119922`; its
public article page showed the same two November 26 comments.

On 2026-12-14 the dev.to API showed counts 41 / 2 / 4 / 22 / 0 before the
reply; Heinrich's `3p3hc` answered `3og8e`. Reply `3p6ej` was posted and its
author and parent were confirmed via the API, bringing the first count to 42.
CSDN returned HTTP 521, Reddit HTTP 403, and the 掘金 comment counts could not
be reliably confirmed; LinkedIn and 安全客 were not checked.

Migration notice state (2026-12-08): the three CSDN articles and the first two 掘金
articles carry the dated note at the top, each confirmed on its public page. The third
掘金 article (`7712966444408995874`, 10-minute demo) does **not**: after two successful
updates in quick succession, publishing returned
"抱歉，您的账户目前受到限制，暂时无法发布文章。" (the account is temporarily restricted
from posting). Its draft already contains the note, so one more publish attempt after the
restriction lifts is all that remains. Do not retry in a loop; that is what triggered the
restriction.

## Related

- All three AHP articles carry a dated migration note at the top (added 2026-12-08):
  AHP is archived, the protocol continues as Shiftgate Level 1, and `agent-handoff-cli`
  is deprecated. The original text is kept as published, so one article still shows the
  old `npx agent-handoff-cli` command below the note.
- The retired project: `cheah505-cyber/agent-handoff-protocol` (archived, read-only).
- Its npm package `agent-handoff-cli` is deprecated with a pointer to `shiftgate`.
- The predecessor repository is preserved, so history and the old publish plan can still
  be read: `git clone https://github.com/cheah505-cyber/agent-handoff-protocol.git`.
