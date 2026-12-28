import copy
from datetime import datetime,timedelta
import importlib.util
from pathlib import Path

spec=importlib.util.spec_from_file_location("archive",Path(__file__).with_name("realms-ios-archive.py"))
m=importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
now=datetime(2026,12,17)
profile={"TeamIdentifier":[m.TEAM],"UUID":"12345678-1234-1234-1234-123456789ABC",
         "ExpirationDate":now+timedelta(days=10),"DeveloperCertificates":[b"fixture"],
         "Entitlements":{"application-identifier":m.TEAM+"."+m.BUNDLE,
                         "com.apple.developer.team-identifier":m.TEAM,
                         "get-task-allow":False,"beta-reports-active":True}}
uuid,certs=m.validate_profile(profile,now)
assert uuid==profile["UUID"] and len(certs)==1

def rejected(fn):
    try: fn()
    except m.GateError: return
    raise AssertionError("unsafe fixture passed")

for key,value in [("TeamIdentifier",["wrong"]),("ExpirationDate",now),
                  ("ProvisionedDevices",["device"]),("ProvisionsAllDevices",True),
                  ("DeveloperCertificates",[])]:
    bad=copy.deepcopy(profile);bad[key]=value
    rejected(lambda:m.validate_profile(bad,now))
for key,value in [("application-identifier",m.TEAM+".*"),("get-task-allow",True),
                  ("beta-reports-active",False),("com.apple.developer.team-identifier","wrong")]:
    bad=copy.deepcopy(profile);bad["Entitlements"][key]=value
    rejected(lambda:m.validate_profile(bad,now))
options=m.export_options(uuid,"identity")
m.validate_export_options(options)
for key,value in [("destination","upload"),("testFlightInternalTestingOnly",False),
                  ("testFlightInternalTestingOnly",1),("manageAppVersionAndBuildNumber",True),
                  ("method","development")]:
    bad={**options,key:value}
    rejected(lambda:m.validate_export_options(bad))
# The archive test's approval cannot trigger delivery. The real version and
# build are fixed, separate from regular release numbers.
env={"REALMS_DELIVERY_MODE":"1","GITHUB_WORKFLOW":m.DELIVERY_WORKFLOW,
     "REALMS_BUILD_NUMBER":"1311","REALMS_CONFIRM_UPLOAD":"true",
     "GITHUB_RUN_ATTEMPT":"1","REALMS_DELIVERY_PREFLIGHT_RUN":"98"}
assert m.delivery_mode("delivery",env)
assert m.delivery_mode("delivery-preflight",{**env,"REALMS_CONFIRM_UPLOAD":"false"})
rejected(lambda:m.delivery_mode("export",{}))
for mode,override in [
    ("delivery",{"REALMS_CONFIRM_UPLOAD":"false"}),
    ("delivery",{"REALMS_BUILD_NUMBER":"1205"}),
    ("delivery",{"REALMS_BUILD_NUMBER":"1300"}),
    ("delivery",{"GITHUB_WORKFLOW":"wrong"}),
    ("delivery",{"REALMS_CONFIRM_EXPORT":"true"}),
    ("delivery",{"REALMS_DELIVERY_MODE":"0"}),
    ("export",{}),
]:
    rejected(lambda:m.delivery_mode(mode,{**env,**override}))
help_fixture=b"testFlightInternalTestingOnly destination upload -authenticationKeyPath -authenticationKeyID -authenticationKeyIssuerID"
m.validate_xcode_help(help_fixture,True)
rejected(lambda:m.validate_xcode_help(b"testFlightInternalTestingOnly",True))
m.validate_export_options({**options,"destination":"upload"},"upload")
rejected(lambda:m.validate_export_options({**options,"destination":"upload","testFlightInternalTestingOnly":False},"upload"))

# Test only a mocked upload command. Never invoke Apple or access real secrets.
import tempfile
from unittest.mock import patch
from contextlib import redirect_stdout
from io import StringIO
auth={"GITHUB_TOKEN":"fixture","ASC_KEY_ID":"ABCD123456","ASC_ISSUER":"12345678-1234-1234-1234-123456789ABC",
      "ASC_PRIVATE_KEY":"-----BEGIN PRIVATE KEY-----\nAAAA\n-----END PRIVATE KEY-----",
      "ASC_OWNER_EMAIL":"fixture@example.invalid"}
with tempfile.TemporaryDirectory() as folder:
    dest=Path(folder)
    calls=[]
    def fake_run(*args,**kwargs):
        calls.append(args)
        if args[0]=="node":
            assert kwargs["env"]["ASC_PRIVATE_KEY"]==auth["ASC_PRIVATE_KEY"]
            return b""
        assert args[0]=="xcodebuild" and "-allowProvisioningUpdates" not in args
        assert "-allowProvisioningDeviceRegistration" not in args and "env" not in kwargs
        key=Path(args[args.index("-authenticationKeyPath")+1])
        assert key.read_text().endswith("-----END PRIVATE KEY-----\n")
        opts=m.plistlib.loads(Path(args[args.index("-exportOptionsPlist")+1]).read_bytes())
        m.validate_export_options(opts,"upload")
        assert opts["signingStyle"]=="manual" and opts["teamID"]==m.TEAM
        return b""
    with patch.dict(m.os.environ,{"REALMS_CONFIRM_UPLOAD":"true"}),patch.object(m,"run",side_effect=fake_run):
        with redirect_stdout(StringIO()):
            m.upload_internal(dest/"fixture.xcarchive",dest,options,auth,"1311")
        assert len(calls)==2 and not (dest/"delivery-auth.p8").exists()
    with patch.dict(m.os.environ,{"REALMS_CONFIRM_UPLOAD":"false"}),patch.object(m,"run") as blocked:
        rejected(lambda:m.upload_internal(dest/"fixture.xcarchive",dest,options,auth,"1311"))
        blocked.assert_not_called()
    with patch.dict(m.os.environ,{"REALMS_CONFIRM_UPLOAD":"true"}),patch.object(m,"run",side_effect=m.GateError("blocked")) as blocked:
        rejected(lambda:m.upload_internal(dest/"fixture.xcarchive",dest,options,auth,"1311"))
        assert blocked.call_count==1 and not (dest/"delivery-auth.p8").exists()
print("PASS: exact App Store profile, team, cert binding, expiry and mocked internal-only delivery guards.")

with tempfile.TemporaryDirectory() as folder:
    public=Path(folder)
    info=dict(EarnlyRealmsPreview=True, NSCameraUsageDescription="Mira", NSMicrophoneUsageDescription="Mira",
              NSSpeechRecognitionUsageDescription="Realms")
    (public/"native-build-environment.json").write_text('{"environment":"sandbox","purchaseEnvironment":"Sandbox"}')
    (public/"index.html").write_text('<script src="realms-preview.js"></script>')
    (public/"realms-preview.js").write_text('EarnlyRealms.companion()')
    apps='<h3>Earnly Realms</h3><button id="meetMira"></button><script src="realms-preview.js"></script>'
    (public/"apps.html").write_text(apps+apps)
    rejected(lambda:m.validate_mira(info,public))
    (public/"apps.html").write_text(apps)
    m.validate_mira(info,public)
    for key in info:
        rejected(lambda:m.validate_mira({k:v for k,v in info.items() if k!=key},public))
    (public/"index.html").write_text('<script src="realms-preview.js"></script>studioNativeSandboxPreview')
    rejected(lambda:m.validate_mira(info,public))
