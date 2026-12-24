"""The iPhone app is built with an Xcode its Capacitor can start under, for iOS 15 or later (2026-12-24).

Build 22 failed on Codemagic: `xcode: latest` had moved to 27.2, which builds for iOS 15 and later only, and
Capacitor 7 writes 14.0 into the app's project and every pod's. Raising that number alone would have hidden
something worse. Apple: an app built with the iOS 27 SDK must use the scene-based life cycle or it fails to launch
(developer.apple.com/documentation/updates/uikit). Capacitor gained scenes in 8.5, so on 7 the app would have built,
uploaded and not opened, and nothing here would have seen it: no test on this PC runs an iPhone.

So two rules are held. Xcode is a named version, below 27 while Capacitor is below 8.5. And the step that raises the
minimum iOS is RUN, the script as codemagic.yaml holds it, on projects written here (a check of its words alone would
pass a `sed` that changes nothing).
"""
import json
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STEP = 'Set the minimum iOS version to 15'
SCENES_SINCE = (8, 5)
SH = shutil.which('sh')


def workflow() -> dict:
    try:
        import yaml
    except ImportError as err:  # pragma: no cover - ci.yml installs it
        raise unittest.SkipTest('pyyaml is not installed') from err
    config = yaml.safe_load((ROOT / 'codemagic.yaml').read_text(encoding='utf-8'))
    flows = list(config['workflows'].values())
    if len(flows) != 1:
        raise AssertionError(f'expected one workflow, the iPhone app, found {len(flows)}')
    return flows[0]


def capacitor_ios() -> tuple[int, int]:
    """The version `npm ci` installs on the build machine: the lock file's, not package.json's range."""
    lock = json.loads((ROOT / 'mobile' / 'package-lock.json').read_text(encoding='utf-8'))
    major, minor = lock['packages']['node_modules/@capacitor/ios']['version'].split('.')[:2]
    return int(major), int(minor)


class XcodeVersionTests(unittest.TestCase):
    def test_xcode_is_a_named_version(self):
        xcode = workflow()['environment']['xcode']
        self.assertIsInstance(xcode, str, 'quote it: YAML reads 26.6 as a number, and 26.10 as 26.1')
        self.assertRegex(xcode, r'^\d+\.\d+(\.\d+)?$', '`latest` and `edge` move without a commit (build 22)')

    def test_no_xcode_27_before_capacitor_has_scenes(self):
        xcode = int(re.match(r'\d+', str(workflow()['environment']['xcode'])).group())
        if capacitor_ios() < SCENES_SINCE:
            self.assertLess(xcode, 27, 'an iOS 27 SDK app without scenes fails to launch; Capacitor has them from 8.5')
        self.assertGreaterEqual(xcode, 26, 'App Store Connect takes Xcode 26 or later since 28 April 2026')


class MinimumIosTests(unittest.TestCase):
    def names(self) -> list[str]:
        return [step['name'] for step in workflow()['scripts']]

    def test_it_runs_after_the_pods_are_written_and_before_the_build(self):
        names = self.names()
        self.assertLess(names.index('Pod install'), names.index(STEP))
        self.assertLess(names.index(STEP), names.index('Build .ipa'))

    @unittest.skipUnless(SH, 'sh is not on PATH')
    def test_the_step_raises_every_target_under_15_and_no_other(self):
        script = next(step['script'] for step in workflow()['scripts'] if step['name'] == STEP)
        line = '\t\t\t\tIPHONEOS_DEPLOYMENT_TARGET = {};\n'
        app = ['14.0', '14.0']
        pods = ['8.0', '9', '12.4', '13.0', '14.0', '14.5.1', '15.0', '15.6', '16.0', '26.0']
        with tempfile.TemporaryDirectory() as tmp:
            ios = Path(tmp) / 'mobile' / 'ios' / 'App'
            files = {
                ios / 'App.xcodeproj' / 'project.pbxproj': app,
                ios / 'Pods' / 'Pods.xcodeproj' / 'project.pbxproj': pods,
            }
            for path, versions in files.items():
                path.parent.mkdir(parents=True)
                text = '\t\t\t\tSDKROOT = iphoneos;\n'.join(line.format(v) for v in versions)
                path.write_text(text, encoding='utf-8', newline='\n')
            step = Path(tmp) / 'step.sh'
            step.write_text(script, encoding='utf-8', newline='\n')
            run = subprocess.run([SH, 'step.sh'], cwd=tmp, capture_output=True, text=True,  # noqa: S603 - sh with our own script
                                 encoding='utf-8', timeout=60)
            self.assertEqual(run.returncode, 0, run.stderr)
            after = {}
            for path in files:
                text = path.read_text(encoding='utf-8')
                after[path.parent.name] = re.findall(r'IPHONEOS_DEPLOYMENT_TARGET = ([\d.]+);', text)
                self.assertIn('SDKROOT = iphoneos;', text, 'the rest of the project is left alone')
        self.assertEqual(after['App.xcodeproj'], ['15.0', '15.0'])
        self.assertEqual(after['Pods.xcodeproj'], ['15.0'] * 7 + ['15.6', '16.0', '26.0'])

    @unittest.skipUnless(SH, 'sh is not on PATH')
    def test_the_step_fails_when_a_project_is_missing(self):
        """No Pods project means pod install wrote nothing: stop there, not twelve steps later."""
        script = next(step['script'] for step in workflow()['scripts'] if step['name'] == STEP)
        with tempfile.TemporaryDirectory() as tmp:
            app = Path(tmp) / 'mobile' / 'ios' / 'App' / 'App.xcodeproj'
            app.mkdir(parents=True)
            (app / 'project.pbxproj').write_text('IPHONEOS_DEPLOYMENT_TARGET = 14.0;\n', encoding='utf-8', newline='\n')
            step = Path(tmp) / 'step.sh'
            step.write_text(script, encoding='utf-8', newline='\n')
            run = subprocess.run([SH, 'step.sh'], cwd=tmp, capture_output=True, text=True,  # noqa: S603 - sh with our own script
                                 encoding='utf-8', timeout=60)
        self.assertNotEqual(run.returncode, 0)


if __name__ == '__main__':
    unittest.main()
