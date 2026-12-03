#!/usr/bin/env python3
"""Create a scoped Cortex Memory API token without printing the secret."""
import argparse
import getpass
import hashlib
import json
import os
import pathlib
import secrets

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--scope", required=True, help="Workspace/memory scope, e.g. personal")
parser.add_argument("--principal", default=getpass.getuser(), help="Token owner identity")
parser.add_argument("--read-only", action="store_true", help="Disallow memory handoff writes")
args = parser.parse_args()

if not all(c.isalnum() or c in "_.-" for c in args.scope) or not args.scope:
    parser.error("scope may contain only letters, digits, dot, underscore and hyphen")
if not all(c.isalnum() or c in "_.-" for c in args.principal) or not args.principal:
    parser.error("principal may contain only letters, digits, dot, underscore and hyphen")

root = pathlib.Path(__file__).resolve().parents[1]
config_dir = root / "config"
config_dir.mkdir(mode=0o700, exist_ok=True)
os.chmod(config_dir, 0o700)
access_path = config_dir / "memory-access.json"
access = {"tokens": {}}
if access_path.exists():
    access = json.loads(access_path.read_text())
    if not isinstance(access.get("tokens"), dict):
        raise SystemExit("Invalid memory-access.json; refusing to overwrite it.")

token = secrets.token_urlsafe(32)
digest = hashlib.sha256(token.encode()).hexdigest()
access["tokens"][digest] = {
    "principal": args.principal,
    "scopes": [args.scope],
    "read_only": args.read_only,
}
tmp = access_path.with_suffix(".json.tmp")
tmp.write_text(json.dumps(access, indent=2) + "\n")
os.chmod(tmp, 0o600)
tmp.replace(access_path)

credential = pathlib.Path.home() / ".config" / "cortex-okla" / "memory.token"
credential.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
os.chmod(credential.parent, 0o700)
credential.write_text(token + "\n")
os.chmod(credential, 0o600)
print(f"Token created. Secret saved only in {credential}; hash stored in {access_path}.")
print("The token is scoped to:", args.scope)
