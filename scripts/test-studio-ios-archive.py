import copy
from datetime import datetime,timedelta
import importlib.util
from pathlib import Path

spec=importlib.util.spec_from_file_location("archive",Path(__file__).with_name("studio-ios-archive.py"))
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
print("PASS: exact App Store profile, team, cert binding, distribution type, expiry and internal-only export fixtures.")
