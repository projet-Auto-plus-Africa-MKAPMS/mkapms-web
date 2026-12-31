#!/usr/bin/env python3
"""Real Android emulator capture. No browser frames, DOM injection, login or mutation.

Only the hard-coded, read-only UI actions for AL-HUDHUD M
below are attempted. A listing candidate requires expected visible WebView text
in the foreground package. If native accessibility cannot settle, a genuine
foreground screenshot may be saved solely for manual visual QA, never automatically
as a listing candidate. Private screens remain unavailable without an authorized
account. Credential-entry and private-access gates are QA evidence, not listing candidates;
the actual public Travail overview is explicitly labeled as visitor-only.
"""
import argparse
import hashlib
import io
import json
import re
import subprocess
import sys
import time
import unicodedata
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

from capture_release import load_manifest, TARGET_APPS

APPS = TARGET_APPS
PROFILES = {
    "phone": (1080, 1920, 420),
    "tablet7": (1080, 1920, 315),
    "tablet10": (1440, 2560, 294),
}

def norm(text):
    return " ".join("".join(c for c in unicodedata.normalize("NFKD", text)
                            if not unicodedata.combining(c)).casefold().split())

def sha(data):
    return hashlib.sha256(data).hexdigest()

def cmd(*args, timeout=30, binary=False):
    p = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                       timeout=timeout, check=True)
    return p.stdout if binary else p.stdout.decode("utf-8", "replace").strip()

def verify_apk_badging(badging, package, version_code, version_name):
    """Check exact APK identity and SDK bounds in old and new AAPT2 output.

    Build Tools 36.0.0 (AAPT2 2.20) emits minSdkVersion, while AAPT2 2.19
    emits sdkVersion. Reject absent, inconsistent or unexpected values.
    """
    if not re.search(rf"(?m)^package: name='{re.escape(package)}' versionCode='{version_code}' versionName='{re.escape(version_name)}'(?:\s|$)", badging):
        raise RuntimeError("APK identity/version mismatch")
    minimum = re.findall(r"(?m)^\s*(?:minSdkVersion|sdkVersion)\s*:\s*'([^']+)'[ \t]*$", badging)
    target = re.findall(r"(?m)^\s*targetSdkVersion\s*:\s*'([^']+)'[ \t]*$", badging)
    if set(minimum) != {"24"} or set(target) != {"36"}:
        raise RuntimeError(f"APK SDK bounds mismatch: min={minimum!r}, target={target!r}; expected 24/36")
    return {"min_sdk_version": 24, "target_sdk_version": 36}

def bounds(node, width, height):
    m = re.fullmatch(r"\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]", node.get("bounds", ""))
    if not m:
        return None
    x1, y1, x2, y2 = map(int, m.groups())
    if not (x2 > x1 and y2 > y1 and 0 <= x1 < width and 0 <= y1 < height
            and x2 <= width and y2 <= height):
        return None
    if node.get("visible-to-user") == "false" or node.get("enabled") == "false":
        return None
    return (x1, y1, x2, y2)

def labels(node):
    return [norm(node.get(a, "")) for a in ("text", "content-desc") if node.get(a)]

def match_label(nodes, text, width, height, exact=False, interactive=False, editor=False):
    seek = norm(text)
    found = []
    for node in nodes:
        box = bounds(node, width, height)
        if box:
            if interactive and (node.get("clickable") != "true" or box[2]-box[0] < 20 or box[3]-box[1] < 20):
                continue
            if editor and (not node.get("class", "").endswith("EditText") or box[2]-box[0] < 40 or box[3]-box[1] < 20):
                continue
            for label in labels(node):
                if (exact and label == seek) or (not exact and seek in label):
                    # Prefer exact UI names and explicit clickable nodes, not a long parent description.
                    found.append((label != seek, node.get("clickable") != "true", len(label), (box[2]-box[0])*(box[3]-box[1]), box))
    if not found:
        return None
    found.sort()
    return found[0][-1]

AUDIO_PERMISSION = "android.permission.RECORD_AUDIO"
AUDIO_APPOP = "RECORD_AUDIO"
HOME_MARKERS = ("Comment puis-je vous aider", "Voir les autres suggestions",
                "Préparer un message", "Traduire un texte", "Organiser vos idées")
DRAFT_MARKER = "Aide-moi à rédiger un message"

def audio_denial_evidence(package_dump, appops_dump, revoke_succeeded):
    """Treat omitted lazy runtime records as unknown except after an explicit
    successful revoke and confirmed AppOps ignore in this disposable emulator.
    A granted record is always rejected, regardless of appops."""
    requested = bool(re.search(r"(?m)^\s*android\.permission\.RECORD_AUDIO\s*$", package_dump))
    grant_states = re.findall(r"(?m)^\s*android\.permission\.RECORD_AUDIO:\s*granted=(true|false)(?:,|\s|$)", package_dump)
    op_lines = re.findall(r"(?m)^\s*RECORD_AUDIO:\s*([a-z_]+)(?:[;\s]|$)", appops_dump)
    ignored = bool(op_lines) and set(op_lines) == {"ignore"}
    denied = bool(revoke_succeeded and requested and ignored and "true" not in grant_states)
    return {"requested":requested, "runtime_states":grant_states,
            "appops_ignore":ignored, "revoke_succeeded":bool(revoke_succeeded),
            "denied":denied}

def optional_measurement_refusal(nodes, width, height):
    """Only the disposable emulator's optional measurement banner; do not consent."""
    title = any(match_label(nodes, name, width, height) for name in
                ("Mesure d’audience facultative", "Mesure d'audience facultative"))
    if not title:
        return None
    return match_label(nodes, "Refuser", width, height, exact=True)

def rgb_screenshot(data, width, height, target):
    """Only convert opaque PNG to RGB. No resize, cropping, frames or retouch."""
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if im.format != "PNG" or im.size != (width, height):
            raise RuntimeError(f"Screen size mismatch: {im.format} {im.size}")
        if min(im.size) < 320 or max(im.size) > 3840 or max(im.size) * 9 != min(im.size) * 16:
            raise RuntimeError("Image outside Play screenshot dimensions or required 9:16/16:9 format")
        if "A" in im.getbands() and im.getchannel("A").getextrema() != (255, 255):
            raise RuntimeError("Screenshot is not fully opaque")
        rgb = im.convert("RGB")
        # Never accept an empty or single-colour screenshot.
        if all(lo == hi for lo, hi in rgb.getextrema()):
            raise RuntimeError("Empty screenshot")
        rgb.save(target, format="PNG", optimize=True)
    if target.stat().st_size > 8 * 1024 * 1024:
        target.unlink()
        raise RuntimeError("Screenshot > 8 MiB; review without resizing")
    with Image.open(target) as output:
        if output.mode != "RGB" or output.size != (width, height):
            raise RuntimeError("RGB verification failed")

class Device:
    def __init__(self, serial, profile, output, aapt2, apks, aabs, release):
        self.serial, self.profile = serial, profile
        self.width, self.height, self.density = PROFILES[profile]
        self.output, self.aapt2, self.apks, self.aabs = output, aapt2, apks, aabs
        self.source = 'verified-signed-aab-qa-resigned'
        self.release = release
        self.metadata = {}
        self.pkg = None
        self.shots = []
        self.route = None
        self.failure = []
        self.log = []
        self._audio_revoke_done = False
    def adb(self, *args, timeout=30, binary=False):
        return cmd("adb", "-s", self.serial, *args, timeout=timeout, binary=binary)
    def shell(self, *args, timeout=30):
        return self.adb("shell", *args, timeout=timeout)
    def check_device(self):
        if not self.serial.startswith("emulator-"):
            raise RuntimeError("Only a dedicated Android emulator is allowed")
        if self.shell("getprop", "ro.kernel.qemu") != "1":
            raise RuntimeError("Native emulator not proven")
        if self.shell("getprop", "sys.boot_completed") != "1":
            raise RuntimeError("Emulator boot incomplete")
        size = self.shell("wm", "size")
        density = self.shell("wm", "density")
        effective_size = re.findall(r"(?:Physical|Override) size:\s*(\d+)x(\d+)", size)
        effective_density = re.findall(r"(?:Physical|Override) density:\s*(\d+)", density)
        # Ensure actual physical virtual-device dimensions, not a resized web view.
        if not effective_size or any(tuple(map(int, v)) != (self.width, self.height) for v in effective_size):
            raise RuntimeError(f"Unexpected emulator display: {size}")
        if not effective_density or any(int(v) != self.density for v in effective_density):
            raise RuntimeError(f"Unexpected emulator density: {density}")
        self.metadata = {
            "profile": self.profile, "width": self.width, "height": self.height,
            "density": self.density, "play_aspect_ratio": "9:16", "virtual_diagonal_inches": round(
                (self.width ** 2 + self.height ** 2) ** .5 / self.density, 2),
            "model": self.shell("getprop", "ro.product.model"),
            "android_api": self.shell("getprop", "ro.build.version.sdk"),
            "virtual_device": True,
            "source": self.source,
            "native_commit": self.release["native_commit"],
            "hosted_commit_verified_by_manifest": self.release["hosted_commit"],
        }
    def foreground(self):
        lines = self.shell("dumpsys", "activity", "activities", timeout=15).splitlines()
        resumed = [l.strip() for l in lines if "mResumedActivity:" in l or "topResumedActivity=" in l]
        return any(re.search(rf"\b{re.escape(self.pkg)}/", l) for l in resumed)
    def tree(self, retries=3):
        if not self.foreground():
            raise RuntimeError(f"Expected foreground package {self.pkg}")
        # A video may keep the UI busy; retry bounded native dumps, never inject a page.
        err = None
        for _ in range(retries):
            try:
                self.shell("rm", "-f", "/sdcard/mka-capture.xml", timeout=5)
                self.shell("uiautomator", "dump", "--compressed", "/sdcard/mka-capture.xml", timeout=18)
                data = self.adb("exec-out", "cat", "/sdcard/mka-capture.xml", timeout=8, binary=True)
                root = ET.fromstring(data)
                nodes = [n for n in root.iter("node") if n.get("package") == self.pkg]
                if not nodes or not any("WebView" in n.get("class", "") for n in nodes):
                    raise RuntimeError("No accessible in-app WebView")
                return nodes
            except (subprocess.SubprocessError, ET.ParseError, RuntimeError) as e:
                err = e
                time.sleep(1)
        raise RuntimeError(f"UI hierarchy unavailable: {type(err).__name__}")
    def wait_markers(self, expected, timeout=45, all_required=False):
        deadline = time.monotonic() + timeout
        last = None
        refused = False
        while time.monotonic() < deadline:
            try:
                # The outer loop owns the deadline. A busy animated page must
                # not cause three full dump timeouts per single polling attempt.
                nodes = self.tree(retries=1)
                refusal = optional_measurement_refusal(nodes, self.width, self.height)
                banner = any(match_label(nodes, name, self.width, self.height) for name in
                             ("Mesure d’audience facultative", "Mesure d'audience facultative"))
                if banner:
                    if refusal and not refused:
                        x1,y1,x2,y2 = refusal
                        self.shell("input", "tap", str((x1+x2)//2), str((y1+y2)//2))
                        refused = True
                    last = "Optional measurement banner still visible"
                    time.sleep(1)
                    continue
                if any(match_label(nodes, t, self.width, self.height) for t in
                       ("Connexion indisponible", "ERR_INTERNET_DISCONNECTED", "ERR_NAME_NOT_RESOLVED",
                        "ERR_CONNECTION", "Page Web non disponible", "L’univers est momentanément indisponible")):
                    last = "Online screen unavailable"
                else:
                    matched = [marker for marker in expected
                               if match_label(nodes, marker, self.width, self.height)]
                    if matched and (not all_required or len(matched) == len(expected)):
                        return nodes, matched[0]
                    last = "Expected visible text not yet found"
            except RuntimeError as e:
                last = str(e)
            time.sleep(1)
        raise RuntimeError(f"{last}; expected screen {expected!r}")
    def tap(self, *texts, scroll=False, editor=False):
        # These labels are hard-coded navigation-only actions in the plans below.
        for _ in range(4 if scroll else 2):
            nodes = self.tree()
            for text in texts:
                point = match_label(nodes, text, self.width, self.height, exact=True, interactive=not editor, editor=editor)
                if point:
                    x1,y1,x2,y2 = point
                    self.shell("input", "tap", str((x1+x2)//2), str((y1+y2)//2))
                    time.sleep(.8)
                    return
            if scroll:
                self.scroll()
            else:
                time.sleep(.7)
        raise RuntimeError(f"Visible UI navigation unavailable: {texts!r}")
    def scroll(self):
        self.shell("input", "swipe", str(self.width//2), str(int(self.height*.76)),
                   str(self.width//2), str(int(self.height*.28)), "500")
        time.sleep(.8)
    def install(self, variant, apk):
        self.pkg = APPS[variant]
        apk_sha = sha(apk.read_bytes())
        expected = self.release["aabs"][self.pkg]
        if sha((self.aabs/f"{self.pkg}.aab").read_bytes()) != expected:
            raise RuntimeError("Exact source AAB verification failed")
        badging = cmd(self.aapt2, "dump", "badging", str(apk), timeout=30)
        self.metadata.update(verify_apk_badging(badging, self.pkg, self.release['version_code'], self.release['version_name']))
        self.adb("install", "-r", str(apk), timeout=90)
        package_info = self.shell("dumpsys", "package", self.pkg)
        if not re.search(rf"(?m)\bversionCode={self.release['version_code']}(?:\s|$)", package_info):
            raise RuntimeError("Installed package version mismatch")
        # Only the dedicated, freshly created emulator. No owner account exists.
        if self.shell("pm", "clear", self.pkg) != "Success":
            raise RuntimeError("Disposable guest package data reset not confirmed")
        self.configure_audio_denial()
        self.shell("am", "start", "-W", "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
        deadline = time.monotonic()+35
        while time.monotonic()<deadline and not self.foreground():
            time.sleep(1)
        if not self.foreground():
            raise RuntimeError("Actual native package did not launch")
        self.metadata["apk_sha256"] = apk_sha
        self.metadata["source_aab_sha256"] = expected
        self.metadata["package_id"] = self.pkg
        self.metadata["version_code"] = self.release["version_code"]
        self.metadata["version_name"] = self.release["version_name"]
        self.metadata["web_origin"] = "https://www.mkapms.fr"
        self.route = "/intelligence"
    def shot(self, directory, slug, markers, candidate=True, visual_qa=False, all_required=False):
        if len(self.shots) >= 8:
            raise RuntimeError("Play maximum eight screenshots")
        try:
            _, marker = self.wait_markers(markers, all_required=all_required)
            time.sleep(1.0) # allow visible fonts/images to paint, then check exact screen again
            _, marker = self.wait_markers(markers if all_required else [marker], timeout=15,
                                          all_required=all_required)
        except RuntimeError as exc:
            # A busy native accessibility hierarchy is not a failed rendering.
            # The actual screenshot stays QA-only, awaiting visual validation.
            # Never mistake an offline/error page or another foreground for a listing.
            message = str(exc)
            recoverable = ("UI hierarchy unavailable" in message or
                           "Expected visible text not yet found" in message)
            if not visual_qa or not recoverable or not self.foreground():
                raise
            self.save_screen(directory, slug, None, False, markers, message[:300])
            return
        self.save_screen(directory, slug, marker, candidate, markers)
    def save_screen(self, directory, slug, marker, candidate, markers, manual_reason=None):
        if not self.foreground():
            raise RuntimeError("Wrong foreground package")
        if not self.permission_audio_denied():
            raise RuntimeError("Microphone denial not maintained before screencap")
        raw = self.adb("exec-out", "screencap", "-p", timeout=15, binary=True)
        target = directory / f"{len(self.shots)+1:02d}-{slug}.png"
        rgb_screenshot(raw, self.width, self.height, target)
        digest = sha(target.read_bytes())
        if digest in {s["sha256"] for s in self.shots}:
            target.unlink()
            raise RuntimeError("Duplicate screenshot")
        data = {
            "file": target.name, "screen": slug, "expected_visible_text": marker,
            "planned_visible_text": markers, "visible_text_verified": marker is not None,
            "sha256": digest, "raw_native_png_sha256": sha(raw),
            "listing_candidate": bool(candidate and marker is not None),
            "capture": "adb exec-out screencap -p",
            "expected_route": self.route,
            "captured_at_utc": __import__("datetime").datetime.now(__import__("datetime").timezone.utc).isoformat(),
        }
        if manual_reason:
            data["manual_visual_review_required"] = True
            data["manual_review_reason"] = manual_reason
        self.shots.append(data)
        print(f"{self.pkg} {self.profile} captured {target.name} (candidate={data['listing_candidate']})", flush=True)
    def attempt(self, name, action):
        try:
            action()
        except (RuntimeError, subprocess.SubprocessError, OSError) as exc:
            self.failure.append({"screen": name, "reason": str(exc)[:300]})
            print(f"{self.pkg} {self.profile} {name} NOT CAPTURED: {str(exc)[:300]}", flush=True)


    def configure_audio_denial(self):
        # Dedicated wiped emulator user0 only; explicitly *revoke*, never grant.
        if self.pkg != APPS["intelligence"] or not self.serial.startswith("emulator-"):
            raise RuntimeError("Audio denial fixture may only touch disposable IA emulator")
        if self.shell("am", "get-current-user") != "0":
            raise RuntimeError("Dedicated emulator user0 not independently proven")
        self._audio_revoke_done = False
        self.shell("pm", "revoke", "--user", "0", self.pkg, AUDIO_PERMISSION)
        self._audio_revoke_done = True
        self.shell("cmd", "appops", "set", "--user", "0", self.pkg, AUDIO_APPOP, "ignore")
        if not self.permission_audio_denied():
            raise RuntimeError("Initial microphone denial not independently proven")

    def permission_audio_denied(self):
        # Android can lazily omit runtime records after a fresh pm clear.
        # Require explicit revoke + appops ignore + package manifest declaration.
        # Do not accept ANY observed runtime AUDIO grant or unknown app-op.
        for _ in range(3):
            info = self.shell("dumpsys","package",self.pkg,timeout=15)
            ops = self.shell("cmd","appops","get","--user","0",self.pkg,AUDIO_APPOP,timeout=15)
            evidence = audio_denial_evidence(info, ops, self._audio_revoke_done)
            self.metadata["audio_denial"] = evidence
            if evidence["denied"]:
                return True
            if "true" in evidence["runtime_states"]:
                return False
            time.sleep(.8)
        return False

    def restart_guest(self):
        # A new independent screen from the same package and public guest session;
        # no back key can accidentally return to Android's launcher.
        self.shell("am", "force-stop", self.pkg)
        self.shell("am", "start", "-W", "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
        deadline=time.monotonic()+35
        while time.monotonic()<deadline and not self.foreground():
            time.sleep(1)
        if not self.foreground() or not self.permission_audio_denied():
            raise RuntimeError("Unable to re-open verified guest application without microphone permission")
        self.wait_markers(HOME_MARKERS)
    def require_focused_editor(self):
        # Use the actual public suggestion to focus/populate the editor; do not
        # tap the off-screen sr-only label, never enter or submit a prompt.
        nodes,_=self.wait_markers([DRAFT_MARKER],timeout=20)
        if not any(n.get("class","").endswith("EditText") and n.get("focused")=="true"
                   and bounds(n,self.width,self.height) and
                   any(norm(DRAFT_MARKER) in label for label in labels(n)) for n in nodes):
            raise RuntimeError("Actual populated text editor focus not proven")
    def plan(self, variant, directory):
        def shot(slug, markers, candidate=True, all_required=False):
            self.shot(directory, slug, markers, candidate, False, all_required)
        if variant != "intelligence":
            raise RuntimeError("Unknown variant; only AL-HUDHUD M allowed")
        if not self.permission_audio_denied():
            raise RuntimeError("Initial microphone denial not independently proven")
        self.route="/intelligence"
        # Independent authentic public screens only; no simulated response.
        # A true expanded suggestion panel is a distinct product feature, not a
        # screenshot of a voice control we cannot exercise safely.
        def home():
            self.restart_guest()
            shot("chat", HOME_MARKERS)
        self.attempt("chat", home)
        def menu():
            self.restart_guest()
            self.tap("Ouvrir le menu")
            shot("menu-ia", ["Offres et abonnements"])
        self.attempt("menu-ia", menu)
        def work():
            self.restart_guest()
            self.tap("Travail")
            shot("travail-visiteur", ["Espace Travail", "Se connecter"], all_required=True)
        self.attempt("travail-visiteur", work)
        def suggestions():
            self.restart_guest()
            self.tap("Voir les autres suggestions")
            shot("suggestions-ouvertes",
                 ["Replier les suggestions", "Traduire un texte", "Organiser vos idées"],
                 all_required=True)
        self.attempt("suggestions-ouvertes", suggestions)
        def editor():
            self.restart_guest()
            # This exact visible source-grounded suggestion sets a local draft
            # and focuses the textarea, without a model call or network send.
            self.tap("Préparer un message")
            self.require_focused_editor()
            shot("brouillon-local", [DRAFT_MARKER])
        self.attempt("brouillon-local", editor)
        if not self.permission_audio_denied():
            for screen in self.shots:
                screen["listing_candidate"] = False
            raise RuntimeError("Microphone denial not maintained; abort IA capture")

    def capture_all(self, variants=None):
        self.check_device()
        final = []
        device_meta = dict(self.metadata)
        for variant in (variants or APPS):
            pkg = APPS[variant]
            self.metadata = dict(device_meta)
            directory = self.output / variant / self.profile
            directory.mkdir(parents=True, exist_ok=True)
            self.shots, self.failure = [], []
            self._audio_revoke_done = False
            try:
                self.install(variant, self.apks / f"{pkg}.apk")
                self.plan(variant, directory)
            except (RuntimeError, subprocess.SubprocessError, OSError) as exc:
                for screen in self.shots:
                    screen["listing_candidate"] = False
                self.failure.append({"screen": "package", "reason": str(exc)[:300]})
                print(f"{pkg} {self.profile} PACKAGE NOT CAPTURED: {str(exc)[:300]}", flush=True)
            finally:
                # The output must never contain APKs, keys or user data.
                self.adb("shell", "am", "force-stop", pkg)
            candidates = sum(x["listing_candidate"] for x in self.shots)
            data = {**self.metadata, "variant": variant, "screens": list(self.shots),
                    "failures": list(self.failure), "capture_count": len(self.shots),
                    "listing_candidates": candidates,
                    "private_screens_blocked": variant in ("pro","intelligence","investor","command"),
                    "status": "captured" if len(self.shots)>=2 else "incomplete",
                    "listing_status": ("manual-review-required" if candidates >= 4
                                       else "insufficient-verified-listing-candidates"),
                    "publication_status": "manual-review-required"}
            # Ensure no stale metadata from a failed previous variant.
            data["package_id"] = pkg
            (directory/"capture.json").write_text(json.dumps(data, ensure_ascii=False, indent=2))
            final.append(data)
        (self.output/f"summary-{self.profile}.json").write_text(json.dumps(final, ensure_ascii=False, indent=2))
        for d in final:
            print(f"{d['variant']}/{self.profile}: {d['capture_count']} native shots; {d['listing_candidates']} candidate(s); {d['status']}")
        return all(d["listing_candidates"] >= 4 and
                   not any(f["screen"]=="package" for f in d["failures"]) for d in final)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", default="emulator-5554")
    parser.add_argument("--device", required=True, choices=PROFILES)
    parser.add_argument("--apks", required=True, type=Path)
    parser.add_argument("--aapt2", required=True)
    parser.add_argument("--aabs", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--release-manifest", required=True, type=Path)
    parser.add_argument("--variants", nargs="+", choices=APPS, default=list(APPS))
    args=parser.parse_args()
    if args.aabs is None:
        parser.error("--aabs mandatory; exact source bundle required")
    release = load_manifest(args.release_manifest)
    args.out.mkdir(parents=True, exist_ok=True)
    return 0 if Device(args.serial,args.device,args.out,args.aapt2,args.apks,args.aabs,release).capture_all(list(dict.fromkeys(args.variants))) else 1

if __name__ == "__main__":
    sys.exit(main())
