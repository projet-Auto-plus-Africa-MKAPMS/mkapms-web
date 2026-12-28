#!/usr/bin/env python3
"""Real Android emulator capture. No browser frames, DOM injection, login or mutation.

Only the hard-coded, read-only UI actions and trusted MAIN public App Links
below are attempted. A listing candidate requires expected visible WebView text
in the foreground package. If native accessibility cannot settle, a genuine
foreground screenshot may be saved solely for manual visual QA, never automatically
as a listing candidate. Private screens remain unavailable without an authorized
account. Login/gate shots are QA evidence, not suitable for a Play listing.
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

APPS = {
    "grandpublic": "com.mkapms.app",
    "pro": "com.mkapms.pro",
    "intelligence": "com.mkapms.intelligence",
    "investor": "com.mkapms.investor",
    "command": "com.mkapms.command",
}
PROFILES = {
    "phone": (1080, 1920, 420),
    "tablet7": (1080, 1920, 315),
    "tablet10": (1440, 2560, 294),
}
VERSION = 10712
# The exact 10712 MAIN manifest exposes HTTPS App Links and TrustedPublicAppLink
# allows these paths. Dedicated variants must never be redirected this way.
MAIN_PUBLIC_PATHS = ("/", "/acheter", "/louer", "/pieces")
PLAY_APK_SHA = {}  # Only populate after independent exact Play APK verification.
# Exact verified signed Android App Bundle artifacts from run 52287594665.
AAB_SHA = {
    "com.mkapms.app": "dbfc5ce09ef1ecca4c5345ab43f8d628ae174bd5a8b28123d5ffe654820c8d97",
    "com.mkapms.command": "5d869c583a3d57848da47bde73264801a6d6ec4751835706966439e5af87aa8d",
    "com.mkapms.intelligence": "2b701a11c169e4ce16dcaa0484462e41b39c50594ea406bc46e405fbde189bf9",
    "com.mkapms.investor": "19006e2370d8033e5fb4dd41bf4b20e89dc6a7ed44f72ba8b6d9abad40dba670",
    "com.mkapms.pro": "2f22260b16a909f65481ba15e529c0c09d607df56dcd4c77624cef156dc7d754"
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

def verify_apk_badging(badging, package):
    """Check exact APK identity and SDK bounds in old and new AAPT2 output.

    Build Tools 36.0.0 (AAPT2 2.20) emits minSdkVersion, while AAPT2 2.19
    emits sdkVersion. Reject absent, inconsistent or unexpected values.
    """
    if not re.search(rf"(?m)^package: name='{re.escape(package)}' versionCode='{VERSION}' versionName='1\.7\.12'(?:\s|$)", badging):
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

def match_label(nodes, text, width, height, exact=False):
    seek = norm(text)
    found = []
    for node in nodes:
        box = bounds(node, width, height)
        if box:
            for label in labels(node):
                if (exact and label == seek) or (not exact and seek in label):
                    # Prefer exact UI names and explicit clickable nodes, not a long parent description.
                    found.append((label != seek, node.get("clickable") != "true", len(label), box))
    if not found:
        return None
    found.sort()
    return found[0][-1]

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
    def __init__(self, serial, profile, output, aapt2, apks, source, aabs=None):
        self.serial, self.profile = serial, profile
        self.width, self.height, self.density = PROFILES[profile]
        self.output, self.aapt2, self.apks, self.source, self.aabs = output, aapt2, apks, source, aabs
        self.metadata = {}
        self.pkg = None
        self.shots = []
        self.route = None
        self.failure = []
        self.log = []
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
    def wait_markers(self, expected, timeout=45):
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
                    for marker in expected:
                        if match_label(nodes, marker, self.width, self.height):
                            return nodes, marker
                    last = "Expected visible text not yet found"
            except RuntimeError as e:
                last = str(e)
            time.sleep(1)
        raise RuntimeError(f"{last}; expected screen {expected!r}")
    def tap(self, *texts, scroll=False):
        # These labels are hard-coded navigation-only actions in the plans below.
        for _ in range(4 if scroll else 2):
            nodes = self.tree()
            for text in texts:
                point = match_label(nodes, text, self.width, self.height, exact=True)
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
    def open_menu(self, label):
        nodes = self.tree()
        if not match_label(nodes, "Menu MKA.P-MS", self.width, self.height):
            self.tap("Menu")
            self.wait_markers(["Menu MKA.P-MS"], timeout=20)
        self.tap(label, scroll=True)
    def open_main_public(self, path):
        # The exact native MAIN app handles these allowlisted links with
        # onNewIntent/TrustedPublicAppLink, retaining its own WebView and package.
        if self.pkg != APPS["grandpublic"] or path not in MAIN_PUBLIC_PATHS:
            raise RuntimeError("Only verified MAIN public App Links are allowed")
        if not self.foreground():
            raise RuntimeError("MAIN must already be launched")
        self.shell("am", "start", "-W", "-a", "android.intent.action.VIEW",
                   "-d", "https://www.mkapms.fr" + path,
                   "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
        time.sleep(2)
        if not self.foreground():
            raise RuntimeError("App Link left the expected native package")
        self.route = path
    def reopen_pro_entry(self):
        # Fresh process only, not a cleared profile; no account or private data.
        if self.pkg != APPS["pro"]:
            raise RuntimeError("Only PRO can reopen this entry")
        self.shell("am", "force-stop", self.pkg)
        self.shell("am", "start", "-W", "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
        self.wait_markers(["Connectez-vous pour accéder à votre espace professionnel",
                           "Espace Professionnel"], timeout=45)
    def install(self, variant, apk):
        self.pkg = APPS[variant]
        apk_sha = sha(apk.read_bytes())
        if self.source == "official-10712-play-signed" and apk_sha != PLAY_APK_SHA.get(self.pkg):
            raise RuntimeError("Not the exact verified Google Play-signed APK")
        if self.source == "verified-10712-aab-qa-resigned":
            if self.aabs is None or sha((self.aabs/f"{self.pkg}.aab").read_bytes()) != AAB_SHA[self.pkg]:
                raise RuntimeError("Exact source AAB verification failed")
        badging = cmd(self.aapt2, "dump", "badging", str(apk), timeout=30)
        self.metadata.update(verify_apk_badging(badging, self.pkg))
        self.adb("install", "-r", str(apk), timeout=90)
        package_info = self.shell("dumpsys", "package", self.pkg)
        if f"versionCode={VERSION}" not in package_info:
            raise RuntimeError("Installed package version mismatch")
        # Only the dedicated, freshly created emulator. No owner account exists.
        self.shell("pm", "clear", self.pkg)
        self.shell("am", "start", "-W", "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
        deadline = time.monotonic()+35
        while time.monotonic()<deadline and not self.foreground():
            time.sleep(1)
        if not self.foreground():
            raise RuntimeError("Actual native package did not launch")
        self.metadata["apk_sha256"] = apk_sha
        self.metadata["source_aab_sha256"] = AAB_SHA[self.pkg]
        self.metadata["package_id"] = self.pkg
        self.metadata["version_code"] = VERSION
        self.metadata["version_name"] = "1.7.12"
        self.metadata["web_origin"] = "https://www.mkapms.fr"
        self.route = {"grandpublic":"/","pro":"/espace-pro","intelligence":"/intelligence","investor":"/investissement","command":"/admin"}[variant]
    def shot(self, directory, slug, markers, candidate=True, visual_qa=False):
        if len(self.shots) >= 8:
            raise RuntimeError("Play maximum eight screenshots")
        try:
            _, marker = self.wait_markers(markers)
            time.sleep(1.0) # allow visible fonts/images to paint, then check exact screen again
            _, marker = self.wait_markers([marker], timeout=15)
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


    def permission_audio_denied(self):
        # No microphone permission may be granted during the signed-AAB QA.
        info=self.shell("dumpsys","package",self.pkg,timeout=15)
        m=re.findall(r"(?m)^\s*android\.permission\.RECORD_AUDIO:\s*granted=(true|false)(?:,|\s|$)",info)
        return bool(m) and set(m)=={"false"}

    def native_consent_cancel(self,directory):
        if self.pkg!=APPS["intelligence"]:
            raise RuntimeError("Signed native voice QA only applies to IA")
        report={"actual_signed_aab_qa_resigned":True,"initial_microphone_denied":self.permission_audio_denied(),
                "native_bridge_text_verified":False,"actual_native_consent_dialog":False,
                "cancelled":False,"audio_allowed":False,"provider_call_intended":False,
                "status":"incomplete"}
        self.metadata["native_voice_qa"]=report
        if not report["initial_microphone_denied"]:
            raise RuntimeError("Microphone denial not proven before read-only QA")
        # Never start from a fallback or a missing-bridge message. The positive
        # native status text proves the hosted JS discovered the actual bridge.
        self.wait_markers(["Dictée Android : le système vous demande votre accord avant d’écouter."],timeout=18)
        report["native_bridge_text_verified"]=True
        self.tap("Démarrer la dictée")
        deadline=time.monotonic()+18
        while time.monotonic()<deadline:
            try:
                self.shell("uiautomator","dump","--compressed","/sdcard/mka-native-voice-qa.xml",timeout=8)
                raw=self.adb("exec-out","cat","/sdcard/mka-native-voice-qa.xml",timeout=6,binary=True)
                root=ET.fromstring(raw)
                nodes=[n for n in root.iter("node") if n.get("package")==self.pkg]
                title=match_label(nodes,"Dicter un message",self.width,self.height,exact=True)
                # The actual Android AlertDialog buttons have these resource IDs.
                cancel=next((bounds(n,self.width,self.height) for n in nodes
                    if n.get("resource-id")=="android:id/button2" and norm(n.get("text",""))==norm("Annuler")
                       and bounds(n,self.width,self.height)),None)
                positive=next((n for n in nodes if n.get("resource-id")=="android:id/button1"
                    and norm(n.get("text",""))==norm("Autoriser la dictée")),None)
                if title and cancel and positive:
                    report["actual_native_consent_dialog"]=True
                    # Capture evidence only; never a public listing candidate.
                    # Cancel even if the image cannot be accepted.
                    try:
                        self.save_screen(directory,"preuve-dialogue-natif","Dicter un message",False,["Dicter un message"])
                    finally:
                        x1,y1,x2,y2=cancel
                        self.shell("input","tap",str((x1+x2)//2),str((y1+y2)//2))
                        report["cancelled"]=True
                    break
                if any(match_label(nodes,m,self.width,self.height) for m in
                        ("Aucun service de dictée Android disponible","Aucun service de dictée compatible disponible")):
                    report["status"]="bridge-visible-recognizer-unavailable"
                    break
            except (RuntimeError,subprocess.SubprocessError,ET.ParseError):
                pass
            time.sleep(.5)
        if not report["cancelled"]:
            # Nothing ever approves audio. Back closes pending disclosure/dialog.
            self.shell("input","keyevent","KEYCODE_BACK")
        report["final_microphone_denied"]=self.permission_audio_denied()
        if not report["final_microphone_denied"]:
            raise RuntimeError("Microphone denial not proven after QA")
        if report["cancelled"]:
            self.wait_markers(["Demander à AL-HUDHUD·M","Comment puis-je vous aider","Dicter la question"],timeout=20)
            report["status"]="bridge-visible-real-consent-cancelled"
        elif report["status"]=="incomplete":
            raise RuntimeError("Native consent dialog not independently proven")

    def plan(self, variant, directory):
        def shot(slug, markers, candidate=True, visual_qa=False):
            self.shot(directory, slug, markers, candidate, visual_qa)
        def menu_page(label, slug, markers, candidate=True):
            self.open_menu(label)
            shot(slug, markers, candidate)
        if variant == "grandpublic":
            # Use official Android App Links instead of depending on the
            # animated home page ever becoming idle. First a static page
            # where the optional measurement banner can be refused, then
            # other public services and finally the authentic home page.
            def link_page(path, slug, markers):
                self.open_main_public(path)
                shot(slug, markers, visual_qa=True)
            # The welcome portal is intentionally distinct from the ordinary home.
            self.attempt("bienvenue", lambda: shot("bienvenue", ["Bienvenue sur MKA.P-MS"], visual_qa=True))
            self.attempt("decouvrir", lambda: self.tap("Découvrir"))
            self.attempt("pieces", lambda: link_page("/pieces", "pieces", ["Catalogue de pièces"]))
            self.attempt("achat", lambda: link_page("/acheter", "achat", ["Types de véhicules", "Acheter un véhicule", "Catégories et énergies"]))
            self.attempt("location", lambda: link_page("/louer", "location", ["Louer un véhicule", "Choisissez le lieu de départ"]))
            self.attempt("accueil", lambda: link_page("/", "accueil", ["Achetez, vendez, louez, réparez", "Rechercher un véhicule", "Recherche intelligente", "Véhicules à vendre"]))
        elif variant == "pro":
            self.route="/b2b"
            self.attempt("portail-pro", lambda: shot("portail-pro", ["Quel est votre métier", "Portail professionnel"], visual_qa=True))
            def pro_page(label, slug, markers, route):
                self.shell("am", "force-stop", self.pkg)
                self.shell("am", "start", "-W", "-n", f"{self.pkg}/com.mkapms.app.MainActivity", timeout=40)
                self.wait_markers(["Quel est votre métier", "Portail professionnel"])
                self.tap(label, scroll=True)
                self.route=route
                shot(slug, markers, visual_qa=True)
            self.attempt("partenaires", lambda: pro_page("Partenaires", "partenaires", ["Rejoindre le réseau", "Votre activité"], "/b2b?metier=partenaires"))
            self.attempt("transport", lambda: pro_page("Transport & Livraison", "transport", ["Proposez vos trajets", "Transport & livraison"], "/b2b?metier=transport"))
        elif variant == "intelligence":
            self.attempt("conversation-directe", lambda: shot("conversation-directe", ["Comment puis-je vous aider", "Demander à AL-HUDHUD·M", "Votre question"]))
            def gauge():
                self.tap("Régler l'intensité de réflexion")
                shot("intensite", ["Intensité de réflexion"])
                self.tap("Fermer ce réglage", "Fermer le réglage en dehors", "Fermer le réglage d'intensité")
            self.attempt("intensite", gauge)
            def voice():
                self.tap("Voix et réglages de dictée")
                shot("reglages-voix", ["Voix et dictée", "Conversation vocale directe"])
                # Native UI round trip. No positive consent, OS mic grant, recording,
                # external recognition or message submission is allowed here.
                if self.pkg==APPS["intelligence"]:
                    self.attempt("verification-pont-natif",lambda:self.native_consent_cancel(directory))
                # If the button cancelled consent, composer may already be visible.
                try: self.tap("Fermer ce réglage")
                except RuntimeError: pass
            self.attempt("reglages-voix", voice)
            def pro_info():
                self.tap("Travail", "Travail & activité professionnelle", "Travail & activité professionnelle · abonnement")
                shot("activite-pro", ["Offres IA professionnelles", "Connectez-vous pour vérifier votre abonnement IA professionnel"])
            self.attempt("activite-pro", pro_info)
            def offres():
                self.tap("Offres IA professionnelles", "Offres et abonnements IA", scroll=True)
                self.route="/ia/abonnements?audience=professionnel"
                shot("offres-ia", ["Abonnements par profil", "Choisir cette formule"])
            self.attempt("offres-ia", offres)
        elif variant == "investor":
            self.route="/investisseurs/espace-investisseurs"
            self.attempt("portail-investisseur", lambda: shot("portail-investisseur", ["Développons ensemble les marchés de demain", "Un portail international pour explorer nos univers"], visual_qa=True))
            def scroll_to(slug, marker):
                # Move past the previous screenshot, and require the section
                # marker in the upper 65% so content is actually showcased.
                # This avoids near-duplicate hero images on large tablets.
                self.scroll()
                for _ in range(12):
                    try:
                        nodes=self.tree(retries=1)
                        box=match_label(nodes, marker, self.width, self.height)
                        if box and box[1] < self.height * .65:
                            shot(slug, [marker]); return
                    except RuntimeError:
                        pass
                    self.scroll()
                raise RuntimeError("Public section not reached")
            self.attempt("modele-economique", lambda: scroll_to("modele-economique", "Un droit économique défini, jamais une part de MKA.P-MS"))
            self.attempt("univers-investisseur", lambda: scroll_to("univers-investisseur", "Explorez les univers d’activité"))
            self.attempt("parcours-investisseur", lambda: scroll_to("parcours-investisseur", "De la candidature au dossier contractuel"))
        elif variant == "command":
            self.attempt("acces-reserve", lambda: shot("acces-reserve", ["Espace sécurisé réservé aux comptes autorisés", "MKA.P-MS COMMAND"], False))
            self.attempt("connexion", lambda: (self.tap("Connexion"), setattr(self,"route","/connexion"), shot("connexion", ["Accédez à votre espace MKA.P-MS"], False)))
            # No real staff/demo credentials and no fabricated dashboards. These
            # two screens are QA proof only; listing-specific evidence remains blocked.
        else:
            raise RuntimeError("Unknown variant")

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
            try:
                self.install(variant, self.apks / f"{pkg}.apk")
                self.plan(variant, directory)
            except (RuntimeError, subprocess.SubprocessError, OSError) as exc:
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
                    "listing_status": ("manual-review-required" if candidates >= 2
                                       else "insufficient-verified-listing-candidates"),
                    "publication_status": "manual-review-required"}
            # Ensure no stale metadata from a failed previous variant.
            data["package_id"] = pkg
            (directory/"capture.json").write_text(json.dumps(data, ensure_ascii=False, indent=2))
            final.append(data)
        (self.output/f"summary-{self.profile}.json").write_text(json.dumps(final, ensure_ascii=False, indent=2))
        for d in final:
            print(f"{d['variant']}/{self.profile}: {d['capture_count']} native shots; {d['listing_candidates']} candidate(s); {d['status']}")
        return all(d["capture_count"] >= 2 for d in final)

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--serial", default="emulator-5554")
    parser.add_argument("--device", required=True, choices=PROFILES)
    parser.add_argument("--apks", required=True, type=Path)
    parser.add_argument("--aapt2", required=True)
    parser.add_argument("--aabs", type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--source", required=True, choices=("verified-10712-aab-qa-resigned", "official-10712-play-signed"))
    parser.add_argument("--variants", nargs="+", choices=APPS, required=True,
                        help="Selected existing apps on this isolated emulator")
    args=parser.parse_args()
    if args.source=="verified-10712-aab-qa-resigned" and args.aabs is None:
        parser.error("--aabs is required to verify the exact original bundle source")
    args.out.mkdir(parents=True, exist_ok=True)
    return 0 if Device(args.serial,args.device,args.out,args.aapt2,args.apks,args.source,args.aabs).capture_all(list(dict.fromkeys(args.variants))) else 1

if __name__ == "__main__":
    sys.exit(main())
