#!/usr/bin/env python3
"""Offline tests only; no ADB, network, or GitHub CI."""
import copy
import importlib.util
import io
import json
import tempfile
import unittest
import zipfile
from pathlib import Path
from unittest.mock import patch
from PIL import Image
import capture_release as release

p=Path(__file__).with_name("capture-android-store-next.py")
spec=importlib.util.spec_from_file_location("capture_next",p)
cap=importlib.util.module_from_spec(spec);spec.loader.exec_module(cap)

def manifest():
    return {"native_commit":"a"*40,"hosted_commit":"b"*40,"version_code":10713,"version_name":"1.7.13",
            "artifact_id":123,"artifact_zip_sha256":"a"*64,
            "aabs":{pkg:"b"*64 for pkg in release.TARGET_APPS.values()},
            "hosted_assets":{"/assets/index-good.js":"c"*64,"/assets/index-good.css":"d"*64}}

class CaptureTests(unittest.TestCase):
    def test_manifest(self):
        self.assertEqual(release.validate(manifest())["version_code"],10713)
        for k,v in (("native_commit","bad"),("version_code",10712),("version_name","1.7.12"),("artifact_id",True),
                    ("artifact_zip_sha256","0"*64),("aabs",{"com.mkapms.app":"a"*64}),
                    ("hosted_assets",{"https://bad.example/x.js":"a"*64})):
            m=manifest();m[k]=v
            with self.subTest(k=k), self.assertRaises((ValueError,TypeError)):
                release.validate(m)
    def test_zip(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);zip_path=root/"artifact.zip";out=root/"out";m=manifest()
            with zipfile.ZipFile(zip_path,"w") as z:
                for pkg in release.TARGET_APPS.values():
                    blob=pkg.encode();z.writestr(pkg+".aab",blob);m["aabs"][pkg]=release.digest(blob)
                z.writestr("com.mkapms.app.aab",b"ignored")
                z.writestr("../never-written",b"ignored")
            m["artifact_zip_sha256"]=release.digest(zip_path.read_bytes())
            self.assertEqual(len(release.checked_zip(m,zip_path,out)),1)
            self.assertEqual(set(x.name for x in out.iterdir()),{p+".aab" for p in release.TARGET_APPS.values()})
            m["aabs"]["com.mkapms.intelligence"]="d"*64
            with self.assertRaises(ValueError): release.checked_zip(m,zip_path,root/"bad")
            self.assertFalse((root/"bad").exists())
            self.assertFalse((root.parent/"never-written").exists())
    def test_apk_version(self):
        def badging(code=10713,name="1.7.13",sdk=24,target=36):
            return f"package: name='com.mkapms.intelligence' versionCode='{code}' versionName='{name}'\nminSdkVersion:'{sdk}'\ntargetSdkVersion:'{target}'"
        self.assertEqual(cap.verify_apk_badging(badging(),"com.mkapms.intelligence",10713,"1.7.13"),{"min_sdk_version":24,"target_sdk_version":36})
        for v in (badging(10712,"1.7.12"),badging(sdk=23),badging(target=35)):
            with self.assertRaises(RuntimeError): cap.verify_apk_badging(v,"com.mkapms.intelligence",10713,"1.7.13")
    def test_hosted_verification(self):
        m=manifest();js=b"js";css=b"css"
        m["hosted_assets"]={"/assets/index-good.js":release.digest(js),"/assets/index-good.css":release.digest(css)}
        html=b'<script src="/assets/index-good.js"></script><link href="/assets/index-good.css">'
        def reply(path,agent):
            return {"/api/version":json.dumps({"version":"1.7.13","commit":"b"*7}).encode(),"/assets/index-good.js":js,"/assets/index-good.css":css}.get(path,html)
        with patch.object(release,"get_public",side_effect=reply) as get:
            result=release.check_hosted(m)
            self.assertEqual(result["assets_verified"],m["hosted_assets"])
            self.assertEqual(get.call_count,4)
        m["hosted_assets"]["/assets/index-good.js"]="e"*64
        with patch.object(release,"get_public",side_effect=reply):
            with self.assertRaises(ValueError): release.check_hosted(m)
    def test_png(self):
        with tempfile.TemporaryDirectory() as d:
            im=Image.new("RGBA",(1080,1920),(255,255,255,255));im.putpixel((1,1),(0,0,0,255))
            b=io.BytesIO();im.save(b,format="PNG");dest=Path(d)/"rgb.png"
            cap.rgb_screenshot(b.getvalue(),1080,1920,dest)
            with Image.open(dest) as out: self.assertEqual((out.mode,out.size),("RGB",(1080,1920)))
            with self.assertRaises(RuntimeError): cap.rgb_screenshot(b.getvalue(),1440,2560,Path(d)/"wrong.png")
            im.putpixel((2,2),(0,0,0,0));b=io.BytesIO();im.save(b,format="PNG")
            with self.assertRaises(RuntimeError): cap.rgb_screenshot(b.getvalue(),1080,1920,Path(d)/"alpha.png")
    def test_interactive_target_disambiguation(self):
        import xml.etree.ElementTree as ET
        def node(cls,txt,b,c="true"):
            return ET.Element("node",{"class":cls,"text":txt,"bounds":b,"clickable":c,"enabled":"true"})
        ns=[node("android.view.View","Votre question","[50,60][51,61]","false"),
            node("android.view.View","Votre question","[0,0][1080,1800]","true"),
            node("android.widget.EditText","Poser une question","[120,1500][900,1580]"),
            node("android.widget.Button","Conversation vocale","[900,1500][990,1580]"),
            node("android.view.View","Conversation vocale","[0,0][1080,1920]")]
        self.assertIsNone(cap.match_label(ns,"Votre question",1080,1920,exact=True,editor=True))
        self.assertEqual(cap.match_label(ns,"Poser une question",1080,1920,exact=True,editor=True),(120,1500,900,1580))
        self.assertEqual(cap.match_label(ns,"Conversation vocale",1080,1920,exact=True,interactive=True),(900,1500,990,1580))
    def test_audio_denial_evidence(self):
        requested = "requested permissions:\n  android.permission.RECORD_AUDIO\n"
        ignore = "RECORD_AUDIO: ignore"
        # Lazy Android permission records after a clear are accepted only
        # after a successful explicit revoke AND an independent AppOps deny.
        self.assertTrue(cap.audio_denial_evidence(requested,ignore,True)["denied"])
        self.assertTrue(cap.audio_denial_evidence(requested+" android.permission.RECORD_AUDIO: granted=false, flags=[]",ignore,True)["denied"])
        for pkg,ops,revoked in (
            (requested,ignore,False),
            ("requested permissions:\n android.permission.CAMERA\n",ignore,True),
            (requested,"No operations.",True),
            (requested,"RECORD_AUDIO: allow",True),
            (requested,"RECORD_AUDIO: ignore\nRECORD_AUDIO: allow",True),
            (requested+" android.permission.RECORD_AUDIO: granted=true, flags=[]",ignore,True),
            (requested+" android.permission.RECORD_AUDIO: granted=false, flags=[]\n android.permission.RECORD_AUDIO: granted=true",ignore,True),
        ):
            with self.subTest(pkg=pkg,ops=ops,revoked=revoked):
                self.assertFalse(cap.audio_denial_evidence(pkg,ops,revoked)["denied"])

    def test_plans_only_public_navigation(self):
        self.assertEqual(set(cap.APPS),{"intelligence"})
        class Fake:
            def __init__(self):self.actions=[];self.shots=[];self.route=None
            def shot(self,d,slug,markers,candidate,visual,all_required=False):
                self.shots.append((slug,candidate,markers,all_required))
            def attempt(self,name,fn):fn()
            def tap(self,*labels,**kw):self.actions.append(labels)
            def shell(self,*args):self.actions.append(args)
            def permission_audio_denied(self):return True
            def restart_guest(self):self.actions.append(("restart_guest",))
            def require_focused_editor(self):self.actions.append(("focused_editor",))
        f=Fake();cap.Device.plan(f,"intelligence",Path("/unused"))
        self.assertEqual([x[0] for x in f.shots],
                         ["chat","menu-ia","travail-visiteur","suggestions-ouvertes","brouillon-local"])
        self.assertEqual(sum(c for _,c,_,_ in f.shots),5)
        self.assertEqual(f.shots[2][-1],True)
        self.assertEqual(f.shots[3][-1],True)
        self.assertIn(("Préparer un message",),f.actions)
        self.assertIn(("Voir les autres suggestions",),f.actions)
        flat=" ".join(" ".join(a) for a in f.actions).casefold()
        for forbidden in ("autoriser","activer la conversation","envoyer","se connecter",
                          "publier","démarrer la dictée","conversation vocale","grant"):
            self.assertNotIn(forbidden,flat)
        with self.assertRaises(RuntimeError):cap.Device.plan(Fake(),"grandpublic",Path("/unused"))
        blocked=Fake();blocked.permission_audio_denied=lambda:False
        with self.assertRaises(RuntimeError):cap.Device.plan(blocked,"intelligence",Path("/unused"))
        self.assertEqual(blocked.actions,[])
if __name__=="__main__":
    unittest.main(verbosity=2)
