#!/usr/bin/env python3
"""Fail-closed release manifest for native Android screenshot QA; no publish."""
import argparse
import hashlib
import json
import re
import urllib.request
import zipfile
from pathlib import Path

TARGET_APPS = {"intelligence": "com.mkapms.intelligence"}
ORIGIN = "https://www.mkapms.fr"
BASELINE = "6e881486dd65226b5956aae7916be41f91a0c0b7"
def digest(data):
    return hashlib.sha256(data).hexdigest()

def validate(m):
    if not isinstance(m,dict) or set(m)!={"native_commit","hosted_commit","version_code","version_name","artifact_id","artifact_zip_sha256","aabs","hosted_assets"}:
        raise ValueError("Invalid release manifest fields")
    for k in ("native_commit","hosted_commit"):
        if not isinstance(m[k],str) or not re.fullmatch(r"[a-f0-9]{40}",m[k]) or m[k]=="0"*40:
            raise ValueError("Invalid exact commit "+k)
    parts = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)",m["version_name"]) if isinstance(m["version_name"],str) else None
    if not parts or any(int(i)>99 for i in parts.groups()[1:]):
        raise ValueError("Invalid version_name")
    a,b,c=map(int,parts.groups())
    if type(m["version_code"]) is not int or m["version_code"] != a*10000+b*100+c or m["version_code"] <= 10712:
        raise ValueError("New signed native AAB required, >10712")
    if type(m["artifact_id"]) is not int or m["artifact_id"]<1:
        raise ValueError("Artifact ID required")
    def check_digest(v):
        return isinstance(v,str) and re.fullmatch(r"[a-f0-9]{64}",v) and v!="0"*64
    if not check_digest(m["artifact_zip_sha256"]):
        raise ValueError("Invalid pinned ZIP hash")
    if not isinstance(m["aabs"],dict) or set(m["aabs"])!=set(TARGET_APPS.values()) or not all(check_digest(v) for v in m["aabs"].values()):
        raise ValueError("Only independently verified AL-HUDHUD M AAB hash required")
    assets=m["hosted_assets"]
    if not isinstance(assets,dict) or not all(isinstance(p,str) and re.fullmatch(r"/assets/[A-Za-z0-9_.-]+\.(js|css)",p) and check_digest(h) for p,h in assets.items()):
        raise ValueError("Invalid hosted asset paths or hashes")
    if not any(p.endswith(".js") for p in assets) or not any(p.endswith(".css") for p in assets):
        raise ValueError("Hosted JS and CSS digests required")
    return m

def load_manifest(path):
    return validate(json.loads(Path(path).read_text()))

def checked_zip(manifest, zip_path, target):
    raw=Path(zip_path).read_bytes()
    if digest(raw)!=manifest["artifact_zip_sha256"]:
        raise ValueError("Artifact ZIP digest mismatch")
    with zipfile.ZipFile(zip_path) as z:
        verified={}
        for package, expected in manifest["aabs"].items():
            file=package+".aab"
            if z.namelist().count(file)!=1:
                raise ValueError("Missing or repeated exact AAB: "+file)
            blob=z.read(file)
            if digest(blob)!=expected:
                raise ValueError("AAB digest mismatch: "+file)
            verified[file]=blob
        target=Path(target);target.mkdir(parents=True,exist_ok=True)
        for file,blob in verified.items():
            (target/file).write_bytes(blob)
    return list(verified)

def get_public(path, agent):
    url=ORIGIN+path
    req=urllib.request.Request(url,headers={"User-Agent":agent})
    with urllib.request.urlopen(req,timeout=30) as reply:
        if reply.status!=200 or reply.url!=url:
            raise ValueError("Unexpected hosted URL/status: "+url)
        return reply.read()

def check_hosted(manifest):
    version=json.loads(get_public("/api/version","MKA native capture QA"))
    if version.get("version")!=manifest["version_name"] or version.get("commit") not in {manifest["hosted_commit"],manifest["hosted_commit"][:7]}:
        raise ValueError("Unexpected hosted version/commit")
    for variant, route in {"intelligence":"/intelligence"}.items():
        user_agent=f"Mozilla/5.0 (Linux; Android 15; Pixel 7; wv) AppleWebKit/537.36 Chrome/136.0.0.0 Mobile Safari/537.36 MKAPMSApp/{manifest['version_name']} ({variant})"
        html=get_public(route,user_agent).decode()
        for path,expected in manifest["hosted_assets"].items():
            if path not in html or digest(get_public(path,user_agent))!=expected:
                raise ValueError("Hosted web assets changed: "+variant+" "+path)
    return {"hosted_commit_verified":manifest["hosted_commit"],"origin":ORIGIN,"assets_verified":manifest["hosted_assets"]}

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--manifest",required=True)
    parser.add_argument("action",choices=("validate","artifact-id","native-commit","check-hosted","unpack"))
    parser.add_argument("--zip",type=Path)
    parser.add_argument("--out",type=Path)
    a=parser.parse_args()
    m=load_manifest(a.manifest)
    if a.action=="artifact-id": print(m["artifact_id"])
    elif a.action=="native-commit": print(m["native_commit"])
    elif a.action=="validate": print("release manifest structurally valid")
    elif a.action=="check-hosted":
        result=check_hosted(m)
        if a.out: a.out.write_text(json.dumps(result,indent=2))
        print(json.dumps(result))
    elif a.action=="unpack":
        if not a.zip or not a.out: parser.error("--zip and --out are required")
        print(checked_zip(m,a.zip,a.out))
if __name__=="__main__":
    main()
