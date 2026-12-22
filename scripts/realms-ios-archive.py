"""Ephemeral profile validation and internal-only archive/export.

Only a separately confirmed owner-only delivery mode may call Xcode upload.
No public artifacts, raw diagnostic logs, or tester assignment in any mode.
"""
import base64
import hashlib
import os
from pathlib import Path
import plistlib
import re
import secrets
import shlex
import shutil
import subprocess
import sys
import tempfile
from datetime import datetime, timedelta
import zipfile

BUNDLE = "com.earnly.arcade"
TEAM = "27R798NCMZ"
DELIVERY_VERSION = "1.14.4"
DELIVERY_NUMBER = "1311"
DELIVERY_WORKFLOW = "Earnly Realms owner-only TestFlight delivery"
DEMO = "ca-app-pub-3940256099942544~1458002511"
ASSETS = ("index.html", "apps.html", "native-build-environment.json", "realms-preview.js", "realms-mira-face.jpg", "cloud.js", "native-ads.js", "native-purchases.js")


class GateError(Exception):
    pass


def require(ok, message):
    if not ok:
        raise GateError(message)


def run(*args, include_stderr=False, env=None):
    result = subprocess.run(args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False, env=env)
    require(result.returncode == 0, "Command failed: " + Path(args[0]).name)
    return result.stdout + result.stderr if include_stderr else result.stdout


def validate_profile(profile, now=None):
    now = now or datetime.utcnow()
    ent = profile.get("Entitlements", {})
    require(profile.get("TeamIdentifier") == [TEAM], "Provisioning team mismatch")
    require(ent.get("application-identifier") == TEAM + "." + BUNDLE, "Profile bundle mismatch")
    require(ent.get("com.apple.developer.team-identifier") == TEAM, "Profile entitlement team mismatch")
    require(ent.get("get-task-allow") is False and ent.get("beta-reports-active") is True,
            "Profile is not App Store distribution")
    require(not profile.get("ProvisionedDevices") and not profile.get("ProvisionsAllDevices"),
            "Device/enterprise profile is not allowed")
    expiration = profile.get("ExpirationDate")
    require(isinstance(expiration, datetime) and expiration.replace(tzinfo=None) > now + timedelta(days=1),
            "Profile expired or expires within one day")
    uuid = profile.get("UUID", "")
    require(re.fullmatch(r"[0-9A-Fa-f-]{36}", uuid), "Invalid profile UUID")
    certs = profile.get("DeveloperCertificates")
    require(isinstance(certs,list) and certs and all(isinstance(c,bytes) for c in certs),
            "Profile certificate list unavailable")
    return uuid, {hashlib.sha1(c).hexdigest().upper():c for c in certs}


def export_options(uuid, identity):
    return {"method": "app-store-connect", "destination": "export",
            "testFlightInternalTestingOnly": True,
            "manageAppVersionAndBuildNumber": False, "uploadSymbols": False,
            "signingStyle": "manual", "teamID": TEAM, "signingCertificate": identity,
            "provisioningProfiles": {BUNDLE: uuid}}


def validate_export_options(options, destination="export"):
    require(destination in ("export","upload"),"Invalid destination")
    for key, expected in {"method":"app-store-connect", "destination":destination,
                          "testFlightInternalTestingOnly":True,
                          "manageAppVersionAndBuildNumber":False}.items():
        require(options.get(key) == expected and type(options.get(key)) is type(expected),
                "Xcode export acknowledgement missing or changed: "+key)


def validate_mira(info, public):
    import json
    require(info.get("EarnlyRealmsPreview") is True, "Mira preview missing")
    for key in ("NSCameraUsageDescription","NSMicrophoneUsageDescription","NSSpeechRecognitionUsageDescription"):
        require(re.search(r"Mira|Realms",info.get(key,"")), "Permission purpose missing: "+key)
    env=json.loads((public/"native-build-environment.json").read_text())
    require(env.get("environment")=="sandbox" and env.get("purchaseEnvironment")=="Sandbox","Unexpected backend")
    apps=(public/"apps.html").read_text()
    require(apps.count('id="meetMira"')==1 and apps.count('src="realms-preview.js"')==1 and
            apps.count('<h3>Earnly Realms</h3>')==1, "Mira Apps entry missing or duplicated")
    home=(public/"index.html").read_text()
    require(home.count('src="realms-preview.js"')==1 and
            "studioNativeSandboxPreview" not in home and "alienARPreviewEntry" not in home and
            "EarnlyRealms.companion()" in (public/"realms-preview.js").read_text(), "Mira launcher missing or mixed")


def validate_app(app, number, uuid, version):
    info = plistlib.loads((app/"Info.plist").read_bytes())
    for key, expected in {"CFBundleIdentifier":BUNDLE, "CFBundleShortVersionString":version,
                          "CFBundleVersion":number, "GADApplicationIdentifier":DEMO}.items():
        require(info.get(key) == expected, "Signed app identity mismatch: "+key)
    if version==DELIVERY_VERSION:
        require(info.get("ITSAppUsesNonExemptEncryption") is False,"Unexpected encryption declaration")
    executable = info.get("CFBundleExecutable", "")
    require(executable and Path(executable).name == executable, "Invalid app executable")
    require(run("xcrun","lipo","-archs",str(app/executable)).strip()==b"arm64", "Non-arm64 device executable")
    run("codesign","--verify","--deep","--strict",str(app))
    ent = plistlib.loads(run("codesign","-d","--entitlements",":-",str(app)))
    require(ent.get("application-identifier")==TEAM+"."+BUNDLE and
            ent.get("com.apple.developer.team-identifier")==TEAM and
            ent.get("get-task-allow") is False, "Signed entitlement mismatch")
    embedded = plistlib.loads(run("security","cms","-D","-i",str(app/"embedded.mobileprovision")))
    require(validate_profile(embedded)[0]==uuid,"Unexpected embedded profile")
    for item in ASSETS:
        require((app/"public"/item).read_bytes()==(Path("www")/item).read_bytes(),
                "Signed/copied asset mismatch: "+item)
    validate_mira(info,app/"public")


def delivery_mode(mode, env):
    require(mode in ("delivery-preflight","delivery"),"Invalid mode")
    delivery=mode.startswith("delivery")
    require((env.get("REALMS_DELIVERY_MODE")=="1")==delivery,"Delivery scope mismatch")
    if delivery:
        require(env.get("GITHUB_WORKFLOW")==DELIVERY_WORKFLOW and
                env.get("REALMS_BUILD_NUMBER")==DELIVERY_NUMBER and
                env.get("REALMS_CONFIRM_UPLOAD")==("true" if mode=="delivery" else "false"),
                "Fixed delivery candidate and explicit upload selection required")
        require(env.get("REALMS_CONFIRM_EXPORT")!="true","Archive confirmation is not upload approval")
        if mode=="delivery":
            require(env.get("GITHUB_RUN_ATTEMPT")=="1" and re.fullmatch(r"[1-9][0-9]*",env.get("REALMS_DELIVERY_PREFLIGHT_RUN","")),
                    "First attempt and exact read-only preflight required")
    return delivery


def validate_xcode_help(help_text, delivery):
    require(b"testFlightInternalTestingOnly" in help_text,
            "Installed Xcode does not advertise internal-only export")
    if delivery:
        for option in (b"destination",b"upload",b"-authenticationKeyPath",
                       b"-authenticationKeyID",b"-authenticationKeyIssuerID"):
            require(option in help_text,"Installed Xcode does not advertise required authenticated upload capability")


def upload_internal(archive, dest, local_options, auth, number):
    # Require a fresh exact-main/ASC gate AFTER signed local export and immediately
    # before the single possible network upload. Secrets only enter this subprocess.
    require(number==DELIVERY_NUMBER and os.environ.get("REALMS_CONFIRM_UPLOAD")=="true",
            "Explicit delivery confirmation missing")
    require(all(auth.get(k) for k in ("GITHUB_TOKEN","ASC_KEY_ID","ASC_ISSUER","ASC_PRIVATE_KEY","ASC_OWNER_EMAIL")),
            "Existing upload authentication unavailable")
    run("node","scripts/realms-ios-archive-gate.mjs",env={**os.environ,**auth})
    print("PASS: final read-only delivery gate after signed export.",flush=True)
    key_id=auth["ASC_KEY_ID"].strip()
    issuer=auth["ASC_ISSUER"].strip()
    require(re.fullmatch(r"[A-Za-z0-9]{10}",key_id) and re.fullmatch(r"[0-9A-Fa-f-]{36}",issuer),
            "Existing upload key identifiers malformed")
    match=re.fullmatch(r"-----BEGIN PRIVATE KEY-----([A-Za-z0-9+/=\s]+)-----END PRIVATE KEY-----",
                       auth["ASC_PRIVATE_KEY"].strip())
    require(match,"Existing upload key PEM malformed")
    body=re.sub(r"\s","",match.group(1))
    require(re.fullmatch(r"[A-Za-z0-9+/]+={0,2}",body) and len(body)%4==0,
            "Existing upload key PEM body malformed")
    key_path=dest/"delivery-auth.p8"
    key_path.write_text("-----BEGIN PRIVATE KEY-----\n"+"\n".join(body[i:i+64] for i in range(0,len(body),64))+"\n-----END PRIVATE KEY-----\n")
    validate_export_options(local_options)
    options={**local_options,"destination":"upload"}
    validate_export_options(options,"upload")
    options_path=dest/"DeliveryOptions.plist"
    options_path.write_bytes(plistlib.dumps(options))
    # Use Xcode's own internal-only delivery method, not generic IPA/altool
    # upload (whose preservation of the internal marker is not established).
    # No allowProvisioningUpdates, automatic signing, registration or retries.
    print("ATTEMPT: one Xcode internal-only delivery; reconcile Apple upload history before any retry.",flush=True)
    try:
        run("xcodebuild","-exportArchive","-archivePath",str(archive),
            "-exportPath",str(dest/"delivery"),"-exportOptionsPlist",str(options_path),
            "-authenticationKeyPath",str(key_path),"-authenticationKeyID",key_id,
            "-authenticationKeyIssuerID",issuer)
    except GateError:
        raise GateError("Xcode delivery did not report success; inspect Apple history, never retry automatically")
    finally:
        key_path.unlink(missing_ok=True)
    print("PASS: Xcode delivery returned success; verify Apple INTERNAL_ONLY audience and exact build before any tester assignment.",flush=True)


def execute(mode):
    delivery=delivery_mode(mode,os.environ)
    version=DELIVERY_VERSION
    require(os.environ.get("GITHUB_REPOSITORY")=="lsddreamming/earnly-arcade" and
            os.environ.get("GITHUB_REF")=="refs/heads/main" and
            os.environ.get("GITHUB_EVENT_NAME")=="workflow_dispatch","Manual main-only gate")
    require(all(os.environ.get(key)==value for key,value in {
        "EARNLY_BACKEND_ENVIRONMENT":"sandbox","EARNLY_ADMOB_TEST_MODE":"1",
        "EARNLY_REALMS_PREVIEW":"1",
        "EARNLY_IOS_MARKETING_VERSION":version}.items()),"Unsafe environment")
    number=os.environ.get("REALMS_BUILD_NUMBER","")
    require(re.fullmatch(r"[1-9][0-9]{0,3}",number),"Invalid build number")
    require(os.environ.get("EARNLY_IOS_BUILD_NUMBER")==number,"Version configuration mismatch")
    require(all(os.environ.get(k,"0")=="0" for k in (
        "EARNLY_STUDIO_PREVIEW","EARNLY_STUDIO_INTERNAL_TESTFLIGHT","EARNLY_ALIEN_AR_PREVIEW")),"Mixed previews")
    # Keep upload and signing secrets out of all build subprocesses.
    auth={name:os.environ.pop(name,"") for name in ("GITHUB_TOKEN","ASC_KEY_ID","ASC_ISSUER","ASC_PRIVATE_KEY","ASC_OWNER_EMAIL")}
    if mode=="delivery":
        require(all(auth.values()),"Existing upload authentication unavailable")
    # Keep signing secrets out of every subprocess environment, even preflight.
    material={name:os.environ.pop(name,"") for name in ("PROVISIONING_PROFILE_BASE64","BUILD_CERTIFICATE_BASE64","P12_PASSWORD")}
    # Read capability before installing/signing anything.
    validate_xcode_help(run("xcodebuild","-help",include_stderr=True),delivery)
    run("node","--input-type=module","-e",
        "import {checkPreview} from './scripts/realms-ios-preview.mjs'; checkPreview();")
    os.umask(0o077)
    with tempfile.TemporaryDirectory(prefix="realms-internal-", dir=os.environ["RUNNER_TEMP"]) as folder:
        dest=Path(folder)
        profile_path=dest/"profile.mobileprovision"
        p12=dest/"distribution.p12"
        keychain=dest/"signing.keychain-db"
        installed=[]
        old_keychains=[]
        keychain_created=False
        password=secrets.token_hex(32)
        try:
            for name,target in (("PROVISIONING_PROFILE_BASE64",profile_path),("BUILD_CERTIFICATE_BASE64",p12)):
                value=material.pop(name)
                require(value,"Existing signing resource unavailable")
                target.write_bytes(base64.b64decode("".join(value.split()),validate=True))
            p12_password=material.pop("P12_PASSWORD")
            require(p12_password,"Existing certificate password unavailable")
            profile=plistlib.loads(run("security","cms","-D","-i",str(profile_path)))
            uuid,certs=validate_profile(profile)
            old_keychains=shlex.split(run("security","list-keychains","-d","user").decode())
            require(old_keychains,"Cannot restore keychain search list")
            run("security","create-keychain","-p",password,str(keychain))
            keychain_created=True
            run("security","set-keychain-settings","-lut","3600",str(keychain))
            run("security","unlock-keychain","-p",password,str(keychain))
            run("security","import",str(p12),"-P",p12_password,"-t","cert","-f","pkcs12",
                "-T","/usr/bin/codesign","-T","/usr/bin/security","-k",str(keychain))
            p12.unlink()
            p12_password=None
            run("security","set-key-partition-list","-S","apple-tool:,apple:","-s","-k",password,str(keychain))
            identities=run("security","find-identity","-v","-p","codesigning",str(keychain)).decode()
            matches=[sha.upper() for sha in re.findall(r'\b([0-9A-Fa-f]{40}) "Apple Distribution:[^"]+"',identities)
                     if sha.upper() in certs]
            require(len(matches)==1,"No unique valid Apple Distribution identity matching profile")
            identity=matches[0]
            cert=dest/"certificate.der"
            cert.write_bytes(certs[identity])
            subject=run("openssl","x509","-inform","DER","-in",str(cert),
                        "-checkend","86400","-subject","-nameopt","RFC2253","-noout").decode()
            require(re.search(r"(?:,|=\s*)OU="+TEAM+r"(?:,|$)",subject,re.M),
                    "Distribution certificate team mismatch")
            print("PASS: profile and distribution identity match bundle/team, with valid expiration.",flush=True)
            if mode in ("preflight","delivery-preflight"):
                print("PASS: preflight only; no archive, signature, IPA or upload produced.",flush=True)
                return
            # Install only our freshly validated profile; never overwrite an existing one.
            for target in (Path.home()/"Library/MobileDevice/Provisioning Profiles",
                           Path.home()/"Library/Developer/Xcode/UserData/Provisioning Profiles"):
                target.mkdir(parents=True,exist_ok=True)
                path=target/(uuid+".mobileprovision")
                require(not path.exists(),"Existing profile path would be overwritten")
                shutil.copyfile(profile_path,path)
                installed.append(path)
            run("security","list-keychains","-d","user","-s",str(keychain),*old_keychains)
            archive=dest/"Realms.xcarchive"
            export=dest/"export"
            run("xcodebuild","-project","ios/App/App.xcodeproj","-scheme","App",
                "-configuration","Release","-sdk","iphoneos","-destination","generic/platform=iOS",
                "-archivePath",str(archive),"-derivedDataPath",str(dest/"derived"),
                "ARCHS=arm64","ONLY_ACTIVE_ARCH=NO","DEVELOPMENT_TEAM="+TEAM,
                "PRODUCT_BUNDLE_IDENTIFIER="+BUNDLE,"CODE_SIGN_STYLE=Manual",
                "CODE_SIGN_IDENTITY="+identity,"PROVISIONING_PROFILE_SPECIFIER="+uuid,
                "PROVISIONING_PROFILE="+uuid,"MARKETING_VERSION="+version,
                "CURRENT_PROJECT_VERSION="+number,"archive")
            archived=list((archive/"Products/Applications").glob("*.app"))
            require(len(archived)==1,"Unexpected archive app count")
            validate_app(archived[0],number,uuid,version)
            opts=dest/"ExportOptions.plist"
            opts.write_bytes(plistlib.dumps(export_options(uuid,identity)))
            run("xcodebuild","-exportArchive","-archivePath",str(archive),
                "-exportPath",str(export),"-exportOptionsPlist",str(opts))
            validate_export_options(plistlib.loads((export/"ExportOptions.plist").read_bytes()))
            ipas=list(export.glob("*.ipa"))
            require(len(ipas)==1,"Unexpected exported IPA count")
            unpack=dest/"unpacked"
            unpack.mkdir()
            with zipfile.ZipFile(ipas[0]) as z:
                require(all(not Path(i.filename).is_absolute() and ".." not in Path(i.filename).parts
                            for i in z.infolist()),"Unexpected IPA member path")
            run("ditto","-x","-k",str(ipas[0]),str(unpack))
            apps=list((unpack/"Payload").glob("*.app"))
            require(len(apps)==1,"Unexpected exported app count")
            validate_app(apps[0],number,uuid,version)
            with ipas[0].open("rb") as stream:
                digest=hashlib.file_digest(stream,"sha256").hexdigest()
            print("PASS: locally exported, signed internal-only IPA; SHA256="+digest,flush=True)
            if mode=="delivery":
                upload_internal(archive,dest,export_options(uuid,identity),auth,number)
        finally:
            cleanup_ok=True
            for item in installed:
                try: item.unlink(missing_ok=True)
                except OSError: cleanup_ok=False
            if keychain_created:
                try: run("security","list-keychains","-d","user","-s",*old_keychains)
                except GateError: cleanup_ok=False
                try: run("security","delete-keychain",str(keychain))
                except GateError: cleanup_ok=False
            require(cleanup_ok,"Ephemeral signing cleanup failed")
    if mode=="delivery":
        print("PASS: signed package and temporary signing materials removed; no artifact or tester assignment.",flush=True)
    else:
        print("PASS: signed package and temporary signing materials removed; no artifact or Apple upload.",flush=True)


if __name__=="__main__":
    try:
        execute(sys.argv[1] if len(sys.argv)==2 else "")
    except GateError as error:
        print("BLOCKED: "+str(error),file=sys.stderr)
        sys.exit(1)
    except Exception:
        # Do not print private paths, raw provider data or tracebacks.
        print("BLOCKED: malformed signing/export evidence or local tool failure.",file=sys.stderr)
        sys.exit(1)
