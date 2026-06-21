#!/usr/bin/env python3
"""
validate.py — manage validation environments for git branches.

Usage:
  ./validate.py up <branch>     create worktree + start containers with remapped ports
  ./validate.py down <branch>   stop containers + remove worktree
  ./validate.py logs <branch>   tail logs from validation containers
  ./validate.py status          list active validation environments
"""
import os
import re
import socket
import subprocess
import sys
from pathlib import Path

# ── paths ─────────────────────────────────────────────────────────────────────
SCRIPT_DIR = Path(__file__).parent.resolve()
PROJECT_NAME = SCRIPT_DIR.name
PARENT_DIR = SCRIPT_DIR.parent
COMPOSE_FILE = SCRIPT_DIR / "docker-compose.yml"


# ── helpers ───────────────────────────────────────────────────────────────────
def die(msg):
    print(f"ERROR: {msg}", file=sys.stderr)
    sys.exit(1)


def info(msg):
    print(f"▶ {msg}")


def slug(s):
    return re.sub(r"[^a-z0-9]+", "-", s.lower()).strip("-")


def compose_project(branch):
    return f"val-{slug(PROJECT_NAME)}-{slug(branch)}"


def worktree_dir(branch):
    return PARENT_DIR / compose_project(branch)


def run(*args, cwd=None, env=None, check=True, capture=False):
    kwargs = dict(cwd=str(cwd or SCRIPT_DIR), env=env)
    if capture:
        kwargs["capture_output"] = True
        kwargs["text"] = True
    return subprocess.run(list(args), check=check, **kwargs)


def find_free_port(start):
    port = start
    while True:
        try:
            with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
                s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                s.bind(("", port))
                return port
        except OSError:
            port += 1


def parse_service_ports(compose_path):
    """
    Return {service_name: [(host_port, container_port), ...]} by walking the
    docker-compose.yml line by line — no external YAML library needed.
    """
    content = Path(compose_path).read_text()
    result = {}
    current_service = None
    in_ports = False

    for line in content.splitlines():
        # Top-level service name (2-space indent, ends with colon)
        svc_match = re.match(r"^  ([a-zA-Z0-9_-]+):\s*$", line)
        if svc_match:
            current_service = svc_match.group(1)
            in_ports = False
            continue

        # `ports:` key inside a service block
        if current_service and re.match(r"^\s{4}ports:\s*$", line):
            in_ports = True
            continue

        # Port entry under `ports:`
        if in_ports and current_service:
            port_match = re.match(r'^\s+-\s+"?(\d+):(\d+)"?\s*$', line)
            if port_match:
                result.setdefault(current_service, []).append(
                    (int(port_match.group(1)), int(port_match.group(2)))
                )
                continue
            # Any non-port line ends the ports block
            if re.match(r"^\s{4}\S", line):
                in_ports = False

    return result


def generate_override(compose_path, override_path):
    """Write docker-compose.validate.yml with remapped host ports."""
    service_ports = parse_service_ports(compose_path)
    lines = ["services:"]

    for svc, ports in service_ports.items():
        lines.append(f"  {svc}:")
        lines.append("    ports:")
        for host_p, container_p in ports:
            new_port = find_free_port(host_p + 1000)
            lines.append(f'      - "{new_port}:{container_p}"')
            print(f"    {svc}: {host_p} → {new_port}")

    if not service_ports:
        lines.append("  {}")

    Path(override_path).write_text("\n".join(lines) + "\n")


def compose_env(branch):
    return {**os.environ, "COMPOSE_PROJECT_NAME": compose_project(branch)}


def compose_args(branch):
    wt = worktree_dir(branch)
    return [
        "docker", "compose",
        "-f", str(wt / "docker-compose.yml"),
        "-f", str(wt / "docker-compose.validate.yml"),
    ]


# ── commands ──────────────────────────────────────────────────────────────────
def cmd_up(branch):
    if not COMPOSE_FILE.exists():
        die(f"docker-compose.yml not found in {SCRIPT_DIR}")

    wt = worktree_dir(branch)
    override = wt / "docker-compose.validate.yml"

    # Worktree
    if wt.exists():
        info(f"Worktree already exists at {wt}")
    else:
        info(f"Creating worktree for '{branch}' → {wt}")
        run("git", "worktree", "add", str(wt), branch)

    # Port override
    info("Remapping host ports:")
    generate_override(wt / "docker-compose.yml", override)

    # Start
    project = compose_project(branch)
    info(f"Starting containers (project: {project})")
    run(*compose_args(branch), "up", "--build", "-d", cwd=wt, env=compose_env(branch))

    info("Done.")
    info(f"  Logs:  ./validate.py logs {branch}")
    info(f"  Stop:  ./validate.py down {branch}")


def cmd_down(branch):
    wt = worktree_dir(branch)

    if (wt / "docker-compose.yml").exists():
        info(f"Stopping containers (project: {compose_project(branch)})")
        run(
            *compose_args(branch), "down",
            cwd=wt, env=compose_env(branch), check=False,
        )

    result = run("git", "worktree", "list", capture=True)
    if str(wt) in result.stdout:
        info("Removing worktree")
        run("git", "worktree", "remove", "--force", str(wt))
    else:
        info("No worktree found, nothing to remove")

    info(f"Validation environment for '{branch}' cleaned up")


def cmd_logs(branch):
    wt = worktree_dir(branch)
    run(*compose_args(branch), "logs", "-f", cwd=wt, env=compose_env(branch))


def cmd_status():
    info("Active validation worktrees:")
    result = run("git", "worktree", "list", capture=True)
    lines = [l for l in result.stdout.splitlines() if str(SCRIPT_DIR) not in l]
    for l in lines:
        print(f"  {l}")
    if not lines:
        print("  (none)")

    print()
    info("Running validation containers:")
    run(
        "docker", "ps",
        "--filter", f"name=val-{slug(PROJECT_NAME)}-",
        "--format", "table {{.Names}}\t{{.Status}}\t{{.Ports}}",
        check=False,
    )


# ── main ──────────────────────────────────────────────────────────────────────
USAGE = """
validate.py — manage validation environments for git branches

Usage:
  ./validate.py up <branch>     create worktree + start containers with remapped ports
  ./validate.py down <branch>   stop containers + remove worktree
  ./validate.py logs <branch>   tail logs from validation containers
  ./validate.py status          list active validation environments
""".strip()


def main():
    args = sys.argv[1:]
    if not args:
        print(USAGE)
        sys.exit(1)

    cmd, rest = args[0], args[1:]

    if cmd == "up" and rest:
        cmd_up(rest[0])
    elif cmd == "down" and rest:
        cmd_down(rest[0])
    elif cmd == "logs" and rest:
        cmd_logs(rest[0])
    elif cmd == "status":
        cmd_status()
    else:
        print(USAGE)
        sys.exit(1)


if __name__ == "__main__":
    main()
