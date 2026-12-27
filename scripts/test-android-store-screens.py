#!/usr/bin/env python3
"""Unit checks for capture tooling only; not Android execution or listing assets."""
import importlib.util
import io
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from PIL import Image

spec=importlib.util.spec_from_file_location("capture_android",
    Path(__file__).with_name("capture-android-store-screens.py"))
capture=importlib.util.module_from_spec(spec)
spec.loader.exec_module(capture)

class CaptureToolsTest(unittest.TestCase):
    def test_virtual_profiles(self):
        for name, (w,h,dpi) in capture.PROFILES.items():
            self.assertGreaterEqual(min(w,h),1080)
            self.assertLessEqual(max(w,h)/min(w,h),2.3)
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
        image=Image.new("RGBA",(320,500),(20,30,40,255))
        image.putpixel((0,0),(255,100,10,255))
        raw=io.BytesIO()
        image.save(raw,format="PNG")
        with tempfile.TemporaryDirectory() as td:
            out=Path(td)/"unit-fixture.png"
            capture.rgb_screenshot(raw.getvalue(),320,500,out)
            with Image.open(out) as result:
                self.assertEqual(result.mode,"RGB")
                self.assertEqual(result.size,(320,500))
                self.assertEqual(result.getpixel((0,0)),(255,100,10))
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(raw.getvalue(),320,600,out)
            image.putpixel((0,0),(10,20,30,0))
            transparent=io.BytesIO()
            image.save(transparent,format="PNG")
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(transparent.getvalue(),320,500,out)
            plain=Image.new("RGB",(320,500),(20,30,40))
            empty=io.BytesIO()
            plain.save(empty,format="PNG")
            with self.assertRaises(RuntimeError):
                capture.rgb_screenshot(empty.getvalue(),320,500,out)

    def test_no_physical_or_wrong_geometry(self):
        class Fake(capture.Device):
            def shell(self,*args,**kwargs):
                vals={("getprop","ro.kernel.qemu"):"1",
                      ("getprop","sys.boot_completed"):"1",
                      ("wm","size"):"Physical size: 1080x2160",
                      ("wm","density"):"Physical density: 420",
                      ("getprop","ro.product.model"):"SDK virtual fixture",
                      ("getprop","ro.build.version.sdk"):"35"}
                return vals[args]
        device=Fake("emulator-5554","phone",Path("."),"aapt2",Path("."),"official-10709-play-signed")
        device.check_device()
        self.assertTrue(device.metadata["virtual_device"])
        wrong=Fake("emulator-5554","tablet7",Path("."),"aapt2",Path("."),"official-10709-play-signed")
        with self.assertRaises(RuntimeError):
            wrong.check_device()
        physical=Fake("real-phone","phone",Path("."),"aapt2",Path("."),"official-10709-play-signed")
        with self.assertRaises(RuntimeError):
            physical.check_device()

    def test_exact_sdk_bounds_across_aapt2_versions(self):
        manifest = ("package: name='com.mkapms.app' versionCode='10709' "
                    "versionName='1.7.9' compileSdkVersion='36'\n")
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
            capture.verify_apk_badging(manifest.replace("10709", "10708") +
                                       "minSdkVersion:'24'\ntargetSdkVersion:'36'", "com.mkapms.app")

    def test_exact_package_map(self):
        self.assertEqual(len(set(capture.APPS.values())),5)
        self.assertEqual(set(capture.APPS.values()),set(capture.AAB_SHA))
        self.assertEqual(set(capture.APPS.values()),set(capture.PLAY_APK_SHA))
        self.assertTrue(all(len(x)==64 for x in capture.AAB_SHA.values()))
        self.assertTrue(all(len(x)==64 for x in capture.PLAY_APK_SHA.values()))

if __name__=="__main__":
    unittest.main()
