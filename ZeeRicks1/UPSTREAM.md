# Upstream

ZeeRicks1 is a fork of OpenCode.

| | |
|---|---|
| Repository | https://github.com/anomalyco/opencode |
| Commit | `2b296cabc843fb76e7d65c53e10ce29833630aa1` |
| Commit date | 2026-11-25 14:25:18 -0500 |
| Subject | feat(site): replace header product dropdown with flat docs sub-links (#66439) |
| Licence | MIT, "Copyright (c) 2025 opencode" (`LICENSE`, unchanged) |
| Reference checkout | `../OpenCode-reference`, a clean clone at that commit |
| Fork branch | `zeericks1` |

Dependencies keep their own licences. Their versions are pinned by `bun.lock`; the only lockfile change is the new workspace package `@zeericks1/core`, which adds no third-party dependency. The upstream repository is shallow-cloned (depth 1), so earlier history is not present locally.

To see exactly what the fork changed: `git diff 2b296cabc843fb76e7d65c53e10ce29833630aa1 -- . ':!packages/zeericks1'`.
