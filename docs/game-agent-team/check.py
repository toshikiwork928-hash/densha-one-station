"""Check this team's files and, with --cli, the local Codex startup prompt. Python 3.11+."""

import argparse
import json
import re
import subprocess
import tomllib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
GUIDE = ROOT / "docs/game-agent-team/README.md"
ROLES = "architect scenery vehicle render ui operations qa release".split()


def require(ok, message):
    if not ok:
        raise SystemExit(message)


def check_files():
    guide = GUIDE.read_text(encoding="utf-8")
    commands = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))["scripts"]
    pages = [ROOT / "AGENTS.md", *GUIDE.parent.glob("*.md")]
    agents = {}
    for role in ROLES:
        name = f"densha_{role}"
        path = ROOT / f".codex/agents/{name}.toml"
        agent = tomllib.loads(path.read_text(encoding="utf-8"))
        keys = {"name", "description", "developer_instructions"}
        require(set(agent) == keys and all(isinstance(v, str) and v.strip() for v in agent.values()),
                f"{path}: このチームの定義は必須の3項目のみ")
        require(agent["name"] == name and f"`{name}`" in guide, f"{name}: 役割名を確認")
        skill = f".agents/skills/densha-{role}/SKILL.md"
        require(skill in agent["developer_instructions"] and skill in guide,
                f"{name}: 手順への参照を確認")
        body = (ROOT / skill).read_text(encoding="utf-8")
        header, sep, steps = body.partition("\n---\n")
        require(sep and header.startswith(f"---\nname: densha-{role}\n")
                and re.search(r'^description: "\S.+"$', header, re.M)
                and "docs/game-agent-team/README.md#共通手順" in steps,
                f"{skill}: 名前、説明、共通手順を確認")
        pages.append(ROOT / skill)
        agents[name] = agent["description"]

    for page in pages:
        body = page.read_text(encoding="utf-8")
        for link in re.findall(r"\]\(([^)]+)\)", body):
            if "://" in link:
                continue
            path, _, anchor = link.partition("#")
            target = (page.parent / path).resolve() if path else page
            require(target.is_relative_to(ROOT) and target.exists(), f"{page}: {link}")
            if anchor:
                headings = re.findall(r"^#+ (.+)$", target.read_text(encoding="utf-8"), re.M)
                slugs = [re.sub(r"[^\w -]", "", h.lower()).replace(" ", "-") for h in headings]
                require(anchor in slugs, f"{page}: {link}")
        for command in re.findall(r"\bnpm run ([\w:-]+)", body):
            require(command in commands, f"{page}: 未定義の npm run {command}")
    print(f"OK  {len(agents)}役の定義、スキル、資料リンク、npmスクリプト名")
    return agents


def check_cli(agents):
    # Inspect the tool schema itself. A role name mentioned in AGENTS.md is insufficient.
    result = subprocess.run(["codex", "--sandbox", "read-only", "debug", "prompt-input"],
                            cwd=ROOT, capture_output=True, check=True, timeout=30)
    items = json.loads(result.stdout)
    available = [
        tool["parameters"]["properties"].get("agent_type", {}).get("description", "")
        for item in items if item.get("type") == "additional_tools"
        for group in item["tools"] for tool in group.get("tools", [])
        if tool.get("name") == "spawn_agent"
    ]
    skills = "\n".join(part.get("text", "") for item in items if item.get("role") == "developer"
                       for part in item.get("content", []))
    for name, description in agents.items():
        require(any(f"{name}:" in roles and description in roles for roles in available),
                f"{name}: CLIの役割一覧で未確認。信頼状態・対応版・設定を確認")
    for skill in ["train-sim-look", *(f"densha-{role}" for role in ROLES)]:
        require(f"/{skill}/SKILL.md" in skills, f"{skill}: CLIの初期一覧で未確認")
    print("OK  Codex CLIの役割一覧と新旧スキルの初期一覧")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cli", action="store_true", help="inspect codex debug prompt-input")
    args = parser.parse_args()
    definitions = check_files()
    if args.cli:
        try:
            check_cli(definitions)
        except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError) as exc:
            raise SystemExit(f"Codex CLIでの読み込みを確認できませんでした。{exc}") from exc
