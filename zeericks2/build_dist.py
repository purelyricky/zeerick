"""Builds the three deliverables from one source, the skill in skills/hashlist-task:
  - syncs it into ../zeericks-plugin/skills/hashlist-task (the Claude Code plugin)
  - dist/hashlist-task-skill.zip   the skill alone: claude.ai (Settings > Capabilities > Skills) or ~/.claude/skills/
  - dist/zeericks-plugin.zip       the plugin folder
  - dist/zeericks2-harness.zip     this workspace (OpenCode / Codex / Claude Code in repo mode)
Run: python3 build_dist.py"""
import os
import shutil
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
SKILL = os.path.join(HERE, "skills", "hashlist-task")
PLUGIN = os.path.join(os.path.dirname(HERE), "zeericks-plugin")
DIST = os.path.join(HERE, "dist")
SKIP_DIRS = {"__pycache__", ".git", "dist", "node_modules"}


def zipdir(src, out, top):
    n = 0
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for dp, dn, fn in os.walk(src):
            dn[:] = sorted(d for d in dn if d not in SKIP_DIRS)
            for f in sorted(fn):
                if f.endswith(".pyc"):
                    continue
                p = os.path.join(dp, f)
                z.write(p, os.path.join(top, os.path.relpath(p, src)))
                n += 1
    print(f"{os.path.relpath(out, HERE)}: {n} files, {os.path.getsize(out) // 1024} KB")


def main():
    os.makedirs(DIST, exist_ok=True)
    if os.path.isdir(PLUGIN):
        dst = os.path.join(PLUGIN, "skills", "hashlist-task")
        if os.path.isdir(dst):
            shutil.rmtree(dst)
        shutil.copytree(SKILL, dst, ignore=shutil.ignore_patterns("__pycache__", "*.pyc"))
        print("synced the skill into zeericks-plugin/skills/hashlist-task")
        zipdir(PLUGIN, os.path.join(DIST, "zeericks-plugin.zip"), "zeericks-plugin")
    zipdir(SKILL, os.path.join(DIST, "hashlist-task-skill.zip"), "hashlist-task")
    zipdir(HERE, os.path.join(DIST, "zeericks2-harness.zip"), "zeericks2")


if __name__ == "__main__":
    main()
