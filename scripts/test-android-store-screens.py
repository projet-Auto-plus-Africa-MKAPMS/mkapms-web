#!/usr/bin/env python3
"""Unit checks for capture tooling only; not Android execution or listing assets."""
import importlib.util
import io
import tempfile
import unittest
from unittest.mock import patch
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

spec=importlib.util.spec_from_file_location("capture_android",
    Path(__file__).with_name("capture-android-store-screens.py"))
capture=importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)

class CaptureToolsTest(unittest.TestCase):
    def test_native_voice_qa_refuses_already_granted(self):
        class Fake(capture.Device):
            def shell(self,*args,**kwargs):
                return "android.permission.RECORD_AUDIO: granted=true, flags=[ USER_SET ]"
        dev=Fake("emulator-5554","phone",Path("."),"aapt2",Path("."),"verified-10712-aab-qa-resigned")
        dev.pkg="com.mkapms.intelligence"
        self.assertFalse(dev.permission_audio_denied())
        with self.assertRaises(RuntimeError): dev.native_consent_cancel(Path("."))
        self.assertFalse(dev.metadata["native_voice_qa"]["audio_allowed"])

    def test_native_voice_qa_requires_a_reported_denial(self):
        class Fake(capture.Device):
            def shell(self,*args,**kwargs): return self.text
        dev=Fake("emulator-5554","phone",Path("."),"aapt2",Path("."),"verified-10712-aab-qa-resigned")
        dev.pkg="com.mkapms.intelligence"
        dev.text="requested permissions:\n android.permission.RECORD_AUDIO"
        self.assertFalse(dev.permission_audio_denied())
        dev.text="runtime permissions:\n android.permission.RECORD_AUDIO: granted=false, flags=[ USER_SET ]"
        self.assertTrue(dev.permission_audio_denied())

    def test_virtual_profiles(self):
        for name, (w,h,dpi) in capture.PROFILES.items():
            self.assertGreaterEqual(min(w,h),1080)
            self.assertEqual(w * 16, h * 9)
            inches=(w*w+h*h)**.5/dpi
            if name=="tablet7": self.assertTrue(6.7 <= inches <= 7.4)
            if name=="tablet10": self.assertTrue(9.7 <= inches <= 10.4)

    def test_visible_accessibility_labels(self):
        root=ET.fromstring("""<hierarchy>
          <node text="Menu" bounds="[5,8][100,50]" clickable="true" enabled="true"/>
          <node content-desc="Découvrir comment le devenir" bounds="[10,80][300,120]" clickable="true"/>
          <node text="Acheter" bounds="[-150,80][-1,100]" clickable="true"/>
          <node text="Invisible" bounds="[20,80][100,120]" visible-to-user="false"/>
          <node text="Menu très long" bounds="[5,100][300,200]"/>
          <node text="Autre" bounds="[20,2200][300,2300]"/>
        </hierarchy>""")
        nodes=list(root.iter("node"))
        self.assertEqual(capture.match_label(nodes,"Menu",1080,2160,exact=True),(5,8,100,50))
        self.assertEqual(capture.match_label(nodes,"decouvrir comment le devenir",1080,2160,exact=True),(10,80,300,120))
        self.assertIsNone(capture.match_label(nodes,"Acheter",1080,2160,exact=True))
        self.assertIsNone(capture.match_label(nodes,"Invisible",1080,2160))
        self.assertIsNone(capture.match_label(nodes,"Autre",1080,2160))
        self.assertIsNone(capture.match_label(nodes,"Menu très",1080,2160,exact=True))

    def test_png_rgb_no_resize_and_no_fake_empty(self):
        # Tiny artificial colours are only a temporary image-validation unit fixture.
        # It is deleted at exit, never uploaded or represented as a capture.
        image=Image.new("RGBA",(324,576),(20,30,40,255))
        image.putpixel((0,0),(255,100,10,255))
        raw=io.BytesIO()
        image.save(raw,format="PNG")
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/"unit-fixture.png"
            capture.rgb_screenshot(raw.getvalue(),324,576,out)
            with Image.open(out) as result:
                self.assertEqual(result.mode,"RGB")
                self.assertEqual(result.size,(324,576))
                self.assertEqual(result.getpixel((0,0)),(255,100,10))
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(raw.getvalue(),324,600,out)
            non_play=Image.new("RGB",(320,500),(20,30,40))
            non_play.putpixel((0,0),(255,100,10))
            wrong_ratio=io.BytesIO(); non_play.save(wrong_ratio,format="PNG")
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(wrong_ratio.getvalue(),320,500,out)
            image.putpixel((0,0),(10,20,30,0))
            transparent=io.BytesIO()
            image.save(transparent,format="PNG")
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(transparent.getvalue(),324,576,out)
            plain=Image.new("RGB",(324,576),(20,30,40))
            empty=io.BytesIO()
            plain.save(empty,format="PNG")
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(empty.getvalue(),324,576,out)

    def test_no_physical_or_wrong_geometry(self):
        class Fake(capture.Device):
            def shell(self,*args,**kwargs):
                vals={("getprop","ro.kernel.qemu"):"1",
                      ("getprop","sys.boot_completed"):"1",
                      ("wm","size"):"Physical size: 1080x1920",
                      ("wm","density"):"Physical density: 420",
                      ("getprop","ro.product.model"):"SDK virtual fixture",
                      ("getprop","ro.build.version.sdk"):"35"}
                return vals[args]
        device=Fake("emulator-5554","phone",Path("."),"aapt2",Path("."),"official-10712-play-signed")
        device.check_device()
        self.assertTrue(device.metadata["virtual_device"])
        wrong=Fake("emulator-5554","tablet7",Path("."),"aapt2",Path("."),"official-10712-play-signed")
        with self.assertRaises(RuntimeError):
            wrong.check_device()
        physical=Fake("real-phone","phone",Path("."),"aapt2",Path("."),"official-10712-play-signed")
        with self.assertRaises(RuntimeError):
            physical.check_device()

    def test_exact_sdk_bounds_across_aapt2_versions(self):
        manifest = ("package: name='com.mkapms.app' versionCode='10712' "
                    "versionName='1.7.12' compileSdkVersion='36'\n")
        expected = {"min_sdk_version": 24, "target_sdk_version": 36}
        for minimum in ("sdkVersion:'24'", "minSdkVersion:'24'", "minSdkVersion: '24'",
                        "sdkVersion:'24'\nminSdkVersion:'24'"):
            with self.subTest(minimum=minimum):
                self.assertEqual(capture.verify_apk_badging(
                    manifest + minimum + "\ntargetSdkVersion:'36'\n",
                    "com.mkapms.app"), expected)
        for invalid in ("minSdkVersion:'23'\ntargetSdkVersion:'36'",
                        "minSdkVersion:'24'\ntargetSdkVersion:'35'",
                        "targetSdkVersion:'36'",
                        "minSdkVersion:'24'",
                        "sdkVersion:'23'\nminSdkVersion:'24'\ntargetSdkVersion:'36'",
                        "minSdkVersion:'24'\ntargetSdkVersion:'36'\ntargetSdkVersion:'35'"):
            with self.subTest(invalid=invalid):
                with self.assertRaises(RuntimeError):
                    capture.verify_apk_badging(manifest + invalid + "\n", "com.mkapms.app")
        with self.assertRaises(RuntimeError):
            capture.verify_apk_badging(manifest + "minSdkVersion:'24'\ntargetSdkVersion:'36'",
                                       "com.mkapms.command")
        with self.assertRaises(RuntimeError):
            capture.verify_apk_badging(manifest.replace("10712", "10708") +
                                       "minSdkVersion:'24'\ntargetSdkVersion:'36'", "com.mkapms.app")

    def test_only_optional_measurement_refusal_is_targeted(self):
        tree=ET.fromstring("""<hierarchy>
          <node text="Mesure d’audience facultative" bounds="[10,5][400,70]"/>
          <node text="Refuser" bounds="[20,80][200,130]" clickable="true"/>
          <node text="Accepter" bounds="[220,80][400,130]" clickable="true"/>
        </hierarchy>""")
        nodes=list(tree.iter("node"))
        self.assertEqual(capture.optional_measurement_refusal(nodes,1080,2160),(20,80,200,130))
        self.assertIsNone(capture.optional_measurement_refusal(nodes[2:],1080,2160))
        without_title=[n for n in nodes if n.get("text") != "Mesure d’audience facultative"]
        self.assertIsNone(capture.optional_measurement_refusal(without_title,1080,2160))

    def test_read_only_main_links_do_not_redirect_other_apps(self):
        class Fake(capture.Device):
            def foreground(self): return True
            def shell(self,*args,**kwargs): self.calls.append(args); return ""
        dev=Fake("emulator-5554","phone",Path("."),"aapt2",Path("."),"official-10712-play-signed")
        dev.calls=[]; dev.pkg="com.mkapms.app"
        with patch.object(capture.time,"sleep"):
            dev.open_main_public("/pieces")
            self.assertEqual(dev.calls[-1],("am","start","-W","-a","android.intent.action.VIEW",
                "-d","https://www.mkapms.fr/pieces","-n","com.mkapms.app/com.mkapms.app.MainActivity"))
            for unsafe in ("/compte","/admin","/pieces?email=x","https://elsewhere.test/"):
                with self.assertRaises(RuntimeError): dev.open_main_public(unsafe)
            dev.pkg="com.mkapms.pro"
            with self.assertRaises(RuntimeError): dev.open_main_public("/pieces")
        self.assertEqual(len(dev.calls),1)

    def test_busy_screen_is_genuine_qa_only_never_auto_candidate(self):
        class Fake(capture.Device):
            def foreground(self): return True
            def wait_markers(self,*args,**kwargs):
                raise RuntimeError(self.error)
            def adb(self,*args,**kwargs): return self.png
        # Artificial pixels are ONLY an ephemeral verification fixture.
        image=Image.new("RGB",(324,576),(20,30,40)); image.putpixel((0,0),(255,100,10))
        stream=io.BytesIO(); image.save(stream,format="PNG")
        with tempfile.TemporaryDirectory() as td:
            dev=Fake("emulator-5554","phone",Path(td),"aapt2",Path("."),"official-10712-play-signed")
            dev.width,dev.height=324,576
            dev.pkg="com.mkapms.app"; dev.error="UI hierarchy unavailable: TimeoutExpired"; dev.png=stream.getvalue()
            dev.shot(Path(td),"home",["Recherche intelligente"],True,True)
            self.assertEqual(len(dev.shots),1)
            saved=dev.shots[0]
            self.assertFalse(saved["listing_candidate"])
            self.assertFalse(saved["visible_text_verified"])
            self.assertTrue(saved["manual_visual_review_required"])
            self.assertIsNone(saved["expected_visible_text"])
            self.assertEqual(saved["planned_visible_text"],["Recherche intelligente"])
            self.assertTrue((Path(td)/saved["file"]).exists())
            with self.assertRaises(RuntimeError):
                dev.shot(Path(td),"same",["Recherche intelligente"],True,True) # duplicate
            dev.error="Online screen unavailable"
            with self.assertRaises(RuntimeError):
                dev.shot(Path(td),"offline",["Recherche intelligente"],True,True)
            dev.error="UI hierarchy unavailable: TimeoutExpired"
            with self.assertRaises(RuntimeError):
                dev.shot(Path(td),"without-opt-in",["Recherche intelligente"],True,False)
            self.assertEqual(len(dev.shots),1)

    def test_exact_package_map(self):
        self.assertEqual(len(set(capture.APPS.values())),5)
        self.assertEqual(set(capture.APPS.values()),set(capture.AAB_SHA))
        self.assertTrue(set(capture.PLAY_APK_SHA).issubset(set(capture.APPS.values())))
        self.assertTrue(all(len(x)==64 for x in capture.AAB_SHA.values()))
        self.assertTrue(all(len(x)==64 for x in capture.PLAY_APK_SHA.values()))

if __name__=="__main__":
    unittest.main()
