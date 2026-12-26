"""The iPhone app is built with an Xcode its Capacitor can start under, for iOS 15 or later (2026-12-24).

Build 22 failed on Codemagic: `xcode: latest` had moved to 27.2, which builds for iOS 15 and later only, and
Capacitor 7 writes 14.0 into the app's project and every pod's. Raising that number alone would have hidden
something worse. Apple: an app built with the iOS 27 SDK must use the scene-based life cycle or it fails to launch
(developer.apple.com/documentation/updates/uikit). Capacitor gained scenes in 8.5, so on 7 the app would have built,
uploaded and not opened, and nothing here would have seen it: no test on this PC runs an iPhone.

So two rules are held. Xcode is a named version, below 27 while Capacitor is below 8.5. And the step that raises the
minimum iOS is RUN, the script as codemagic.yaml holds it, on projects written here (a check of its words alone would
pass a `sed` that changes nothing).

Since 2026-12-25 a second workflow opens the app in an iPhone simulator, the one place a launch can be seen without a
phone. Two more rules: it holds none of Apple's keys, so it can upload nothing, and it builds the app by the release's
own steps, or its pictures would be of another app. And a page that never draws fails it: the first run passed one still
white after 15 seconds.

The release uploads a build and stops there. `submit_to_testflight` reads like the upload and is not: it sends the build to
Apple's review for outside testers. It was on until build 24, which asked for a review nobody had asked for.
"""
import importlib.util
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
RELEASE = 'ios-workflow'
SIMULATOR = 'ios-simulator-check'


def workflow(name: str = RELEASE) -> dict:
    try:
        import yaml
    except ImportError as err:  # pragma: no cover - ci.yml installs it
        raise unittest.SkipTest('pyyaml is not installed') from err
    config = yaml.safe_load((ROOT / 'codemagic.yaml').read_text(encoding='utf-8'))
    flows = config['workflows']
    if set(flows) != {RELEASE, SIMULATOR}:
        raise AssertionError(f'expected the release and the simulator check, found {sorted(flows)}')
    return flows[name]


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


class PublishingTests(unittest.TestCase):
    def test_the_release_uploads_and_sends_nothing_to_review(self):
        publishing = workflow()['publishing']
        self.assertEqual(set(publishing), {'app_store_connect'})
        store = publishing['app_store_connect']
        # A set, not a search for the two known names: `beta_groups`, `submit_to_app_store` and whatever Codemagic adds
        # next would each send a build further than the upload.
        self.assertEqual(set(store), {'api_key', 'key_id', 'issuer_id', 'submit_to_testflight'})
        self.assertIs(store['submit_to_testflight'], False, 'this is Apple\'s beta REVIEW, not the upload')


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


class SimulatorCheckTests(unittest.TestCase):
    """The simulator's pictures are of the app we ship, and the run that takes them can send Apple nothing."""

    def test_it_holds_no_key_and_publishes_nothing(self):
        flow = workflow(SIMULATOR)
        self.assertEqual(set(flow), {'name', 'instance_type', 'max_build_duration', 'environment', 'scripts', 'artifacts'})
        self.assertEqual(set(flow['environment']), {'vars', 'node', 'xcode', 'cocoapods'}, 'no variable group, no signing')
        self.assertEqual(set(flow['environment']['vars']), {'XCODE_SCHEME'})
        for step in flow['scripts']:
            self.assertNotRegex(step['script'], r'APP_STORE_CONNECT|app-store-connect|CERT_PRIVATE_KEY|altool|build-ipa',
                                step['name'])

    def test_it_builds_the_app_the_release_builds(self):
        release, simulator = workflow(), workflow(SIMULATOR)
        for tool in ('node', 'xcode', 'cocoapods'):
            self.assertEqual(simulator['environment'][tool], release['environment'][tool], tool)
        self.assertEqual(simulator['environment']['vars']['XCODE_SCHEME'], release['environment']['vars']['XCODE_SCHEME'])
        # Every release step but its number, its signing and its build: a new one must be shared too, or named here.
        own = {'Set bundle id + version', 'Fetch signing files via ASC API (reuses persisted cert)', 'Build .ipa'}
        shared = [step for step in release['scripts'] if step['name'] not in own]
        self.assertEqual(len(shared), len(release['scripts']) - len(own))
        self.assertEqual(simulator['scripts'][:len(shared)], shared)
        self.assertEqual(len(simulator['scripts']), len(shared) + 2, 'then its own build, and the pictures')

    def test_a_page_that_never_draws_fails_the_run(self):
        """drew.py's rule, on pictures of the sizes the first run took (blank 65 to 86 KB, drawn 354 KB and up)."""
        spec = importlib.util.spec_from_file_location('drew', ROOT / 'mobile' / 'simulator' / 'drew.py')
        drew = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(drew)
        home, white, small_white, page, small_page = 900_000, 85_725, 67_008, 413_618, 362_813
        for name, sizes, expected in [
            ('drew after the white', {0.0: home, 1.2: white, 2.4: white, 3.6: page, 4.8: page}, (True, 'between 2.4 and 3.6 s')),
            ('the plain phone', {0.0: small_white, 1.0: small_page}, (True, 'between 0.0 and 1.0 s')),
            ('a splash, then white, then the page', {0.0: home, 1.0: white, 2.0: page}, (True, 'between 1.0 and 2.0 s')),
            ('never white', {0.0: home, 1.0: page}, (True, 'no picture of it was blank')),
            ('never drew: the first run', {2.0: white, 15.0: white}, (False, 'still blank after 15.0 s')),
            ('drew and went white again', {1.0: page, 2.0: white}, (False, 'still blank after 2.0 s')),
            ('no pictures', {}, (False, 'no pictures')),
        ]:
            with self.subTest(name), tempfile.TemporaryDirectory() as tmp:
                for at, size in sizes.items():
                    (Path(tmp) / f'large-1-opening-{at:04.1f}s.png').write_bytes(bytes(size))
                # Another step's picture, and another phone's, are not this opening's.
                (Path(tmp) / 'large-4-search.png').write_bytes(bytes(white))
                (Path(tmp) / 'small-1-opening-30.0s.png').write_bytes(bytes(white))
                passed, words = drew.verdict(drew.read(Path(tmp), 'large-1-opening'))
                self.assertEqual(passed, expected[0], words)
                self.assertIn(expected[1], words)

    def test_the_check_asks_whether_each_opening_drew(self):
        script = (ROOT / 'mobile' / 'simulator' / 'check.sh').read_text(encoding='utf-8')
        watched = re.findall(r'^  watch "\$1" "(\$2-[a-z0-9-]+)" ', script, re.M)
        self.assertEqual(watched, ['$2-1-opening', '$2-2-opened-again'])
        for name in watched:
            self.assertIn(f'python3 "$HERE/drew.py" "$OUT" "{name}" || FAILED=1', script)

    def test_the_button_presser_never_reaches_the_app_we_ship(self):
        self.assertNotIn('simulator', (ROOT / 'mobile' / 'scripts' / 'copy-web.mjs').read_text(encoding='utf-8'))
        for step in workflow()['scripts']:
            self.assertNotIn('simulator', step['script'].lower(), step['name'])


if __name__ == '__main__':
    unittest.main()
