import AVFoundation
import Capacitor
import UIKit

// Draft native recorder. All audio and manifests stay in a dedicated, non-backed-up
// Application Support directory. No network, HealthKit, analytics, or ad APIs.
@objc(EarnlySleepPlugin)
public final class EarnlySleepPlugin: CAPPlugin, CAPBridgedPlugin, AVAudioRecorderDelegate {
    public let identifier = "EarnlySleepPlugin"
    public let jsName = "EarnlySleep"
    public let pluginMethods: [CAPPluginMethod] = ["start","stop","status","nights","clips","deleteNight","deleteAll"].map {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    private struct Clip: Codable {
        let id: String
        let started: Double
        let ended: Double
        let detected: Bool
        let peak: Float
    }
    private struct Night: Codable {
        let id: String
        let started: Double
        var ended: Double?
        var lastSaved: Double
        let mode: String
        var clipCount: Int
        var eventCount: Int
        var audioMs: Double
        var state: String
        var clips: [Clip]
    }
    private enum Failure: Error { case unavailable, invalid, recording, audio, storage }
    private var active: Night?
    private var recorder: AVAudioRecorder?
    private var timer: DispatchSourceTimer?
    private var clipId = ""
    private var clipStart: Double = 0
    private var peak: Float = -100
    private var observers: [NSObjectProtocol] = []
    private var starting = false
    private let segmentMs: Double = 20_000
    private var now: Double { Date().timeIntervalSince1970 * 1000 }

    public override func load() {
        let center = NotificationCenter.default
        observers.append(center.addObserver(forName: AVAudioSession.interruptionNotification, object: nil, queue: .main) { [weak self] note in
            guard let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
                  AVAudioSession.InterruptionType(rawValue: raw) == .began else { return }
            self?.finish(interrupted: true)
        })
        observers.append(center.addObserver(forName: AVAudioSession.mediaServicesWereResetNotification, object: nil, queue: .main) { [weak self] _ in
            self?.finish(interrupted: true)
        })
    }
    deinit {
        timer?.cancel()
        recorder?.stop()
        observers.forEach { NotificationCenter.default.removeObserver($0) }
    }
    private func root() throws -> URL {
        let base = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask, appropriateFor: nil, create: true)
        var url = base.appendingPathComponent("EarnlySleepPrivate", isDirectory: true)
        try FileManager.default.createDirectory(at: url, withIntermediateDirectories: true, attributes: [.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
        var values = URLResourceValues(); values.isExcludedFromBackup = true
        try url.setResourceValues(values)
        return url
    }
    private func folder(_ id: String) throws -> URL {
        guard UUID(uuidString: id) != nil else { throw Failure.invalid }
        return try root().appendingPathComponent(id, isDirectory: true)
    }
    private func manifest(_ id: String) throws -> URL { try folder(id).appendingPathComponent("night.json") }
    private func clipURL(_ night: String, _ clip: String) throws -> URL {
        guard UUID(uuidString: clip) != nil else { throw Failure.invalid }
        return try folder(night).appendingPathComponent(clip + ".m4a")
    }
    private func save(_ n: Night) throws {
        let url = try manifest(n.id)
        try JSONEncoder().encode(n).write(to: url, options: [.atomic, .completeFileProtectionUntilFirstUserAuthentication])
    }
    private func read(_ id: String) throws -> Night {
        try JSONDecoder().decode(Night.self, from: Data(contentsOf: manifest(id)))
    }
    private func summary(_ n: Night) -> [String: Any] {
        var value: [String: Any] = ["id":n.id,"started":n.started,"lastSaved":n.lastSaved,"mode":n.mode,"clipCount":n.clipCount,"eventCount":n.eventCount,"audioMs":n.audioMs,"state":n.state,"native":true]
        if let ended = n.ended { value["ended"] = ended }
        return value
    }
    private func beginClip() throws {
        guard let n = active else { throw Failure.invalid }
        clipId = UUID().uuidString
        clipStart = now
        peak = -100
        let url = try clipURL(n.id, clipId)
        let r = try AVAudioRecorder(url: url, settings: [
            AVFormatIDKey: kAudioFormatMPEG4AAC, AVSampleRateKey: 16_000,
            AVNumberOfChannelsKey: 1, AVEncoderBitRateKey: 32_000
        ])
        r.delegate = self
        r.isMeteringEnabled = true
        guard r.prepareToRecord() else { throw Failure.audio }
        try FileManager.default.setAttributes([.protectionKey:FileProtectionType.completeUntilFirstUserAuthentication], ofItemAtPath:url.path)
        guard r.record() else { throw Failure.audio }
        recorder = r
    }
    private func closeClip() throws {
        guard var n = active, let r = recorder else { return }
        let actualMs = r.currentTime * 1000
        r.delegate = nil; r.stop(); recorder = nil
        let url = try clipURL(n.id, clipId)
        guard actualMs.isFinite, actualMs > 0 else {
            try? FileManager.default.removeItem(at:url)
            throw Failure.audio
        }
        let ended = max(clipStart, min(now, clipStart + actualMs))
        let detected = peak >= -35
        let size = (try? url.resourceValues(forKeys:[.fileSizeKey]).fileSize) ?? 0
        guard size > 0 else {
            try? FileManager.default.removeItem(at:url)
            throw Failure.audio
        }
        if n.mode == "all" || detected {
            n.clips.append(Clip(id:clipId, started:clipStart, ended:ended, detected:detected, peak:peak))
            n.clipCount += 1
        } else { try? FileManager.default.removeItem(at:url) }
        if detected { n.eventCount += 1 }
        n.audioMs += ended - clipStart
        n.lastSaved = max(n.lastSaved,ended)
        do { try save(n); active = n } catch {
            try? FileManager.default.removeItem(at:url)
            throw error
        }
    }
    private func tick() {
        guard let n = active else { return }
        guard let r = recorder, r.isRecording else { finish(interrupted:true); return }
        r.updateMeters(); peak = max(peak,r.peakPower(forChannel:0))
        if now - n.started > 24 * 60 * 60 * 1000 { finish(interrupted:false); return }
        if now - clipStart >= segmentMs {
            do { try closeClip();try beginClip() }
            catch { finish(interrupted:true) }
        }
    }
    @discardableResult
    private func finish(interrupted: Bool) -> [String: Any]? {
        guard var n = active else { return nil }
        timer?.cancel();timer = nil
        var wasInterrupted = interrupted
        do { try closeClip(); n = active ?? n } catch { wasInterrupted = true }
        recorder?.delegate = nil;recorder?.stop();recorder = nil
        n.ended = wasInterrupted ? n.lastSaved : now
        n.state = wasInterrupted ? "interrupted" : "saved"
        let persisted: Bool
        do { try save(n); persisted = true } catch { persisted = false }
        active = nil
        try? AVAudioSession.sharedInstance().setActive(false, options:.notifyOthersOnDeactivation)
        var result = summary(n)
        result["persisted"] = persisted
        notifyListeners("sleepEnded", data:result)
        return result
    }
    public func audioRecorderDidFinishRecording(_ recorder: AVAudioRecorder, successfully flag: Bool) {
        if self.recorder === recorder { finish(interrupted:true) }
    }
    public func audioRecorderEncodeErrorDidOccur(_ recorder: AVAudioRecorder, error: Error?) {
        if self.recorder === recorder { finish(interrupted:true) }
    }

    @objc func start(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard !self.starting, self.active == nil else { call.reject("A recording is already active."); return }
            guard UIApplication.shared.applicationState == .active, call.getBool("consent") == true,
                  let mode = call.getString("mode"), ["all","events"].contains(mode) else { call.reject("Open Earnly Sleep and confirm microphone consent."); return }
            self.starting = true
            AVAudioSession.sharedInstance().requestRecordPermission { granted in
                DispatchQueue.main.async {
                    defer { self.starting = false }
                    guard granted, UIApplication.shared.applicationState == .active else { call.reject("Microphone permission required."); return }
                    let id = UUID().uuidString
                    let start = self.now
                    do {
                        let dir = try self.folder(id)
                        try FileManager.default.createDirectory(at: dir, withIntermediateDirectories:true, attributes:[.protectionKey: FileProtectionType.completeUntilFirstUserAuthentication])
                        let s = AVAudioSession.sharedInstance()
                        try s.setCategory(.playAndRecord, mode:.measurement, options:[.defaultToSpeaker])
                        try s.setActive(true)
                        let n = Night(id:id, started:start, ended:nil, lastSaved:start, mode:mode, clipCount:0, eventCount:0, audioMs:0, state:"active", clips:[])
                        try self.save(n);self.active=n
                        try self.beginClip()
                        let timer = DispatchSource.makeTimerSource(queue:.main)
                        timer.schedule(deadline:.now(), repeating:.milliseconds(250), leeway:.milliseconds(100))
                        timer.setEventHandler{ [weak self] in self?.tick() }
                        self.timer=timer;timer.resume()
                        call.resolve(self.summary(n))
                    } catch {
                        self.recorder?.delegate=nil;self.recorder?.stop();self.recorder=nil;self.active=nil
                        if let dir = try? self.folder(id) { try? FileManager.default.removeItem(at:dir) }
                        try? AVAudioSession.sharedInstance().setActive(false, options:.notifyOthersOnDeactivation)
                        call.reject("Recording could not start. Check microphone permissions and storage.")
                    }
                }
            }
        }
    }
    @objc func stop(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let result = self.finish(interrupted:false)
            call.resolve(result ?? ["persisted":false, "state":"interrupted"])
        }
    }
    @objc func status(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if self.active != nil, self.recorder?.isRecording != true {
                self.finish(interrupted:true)
            }
            if let n=self.active {
                self.recorder?.updateMeters()
                call.resolve(["active":self.summary(n),"level":max(0,min(100,(Double(self.recorder?.averagePower(forChannel:0) ?? -100)+65)*100/65))])
            } else { call.resolve(["active":NSNull()]) }
        }
    }
    @objc func nights(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                var results: [[String:Any]] = []
                let entries = try FileManager.default.contentsOfDirectory(at:self.root(), includingPropertiesForKeys:nil)
                for directory in entries {
                    let id=directory.lastPathComponent
                    guard var n=try? self.read(id) else { continue }
                    if n.state == "active" {
                        if self.active?.id == id { continue }
                        n.state="interrupted";n.ended=max(n.started,n.lastSaved);try self.save(n)
                        let kept=Set(n.clips.map{$0.id+".m4a"})
                        for file in try FileManager.default.contentsOfDirectory(at:directory, includingPropertiesForKeys:nil) where file.pathExtension=="m4a" && !kept.contains(file.lastPathComponent) {
                            try? FileManager.default.removeItem(at:file)
                        }
                    }
                    results.append(self.summary(n))
                }
                call.resolve(["nights":results])
            } catch { call.reject("Could not read the local sleep journal.") }
        }
    }
    @objc func clips(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                guard let id=call.getString("id"), self.active?.id != id else { throw Failure.invalid }
                let n=try self.read(id)
                let clips = try n.clips.map { c -> [String:Any] in
                    let url=try self.clipURL(id,c.id)
                    return ["id":c.id,"started":c.started,"ended":c.ended,"detected":c.detected,"path":url.absoluteString]
                }
                call.resolve(["clips":clips])
            } catch { call.reject("Could not open local recordings.") }
        }
    }
    @objc func deleteNight(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                guard let id=call.getString("id"), self.active?.id != id else { throw Failure.recording }
                try FileManager.default.removeItem(at:self.folder(id));call.resolve()
            } catch { call.reject("Could not delete this night.") }
        }
    }
    @objc func deleteAll(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            do {
                guard self.active == nil, !self.starting else { throw Failure.recording }
                try FileManager.default.removeItem(at:self.root());call.resolve()
            } catch { call.reject("Could not delete local sleep data.") }
        }
    }
}
