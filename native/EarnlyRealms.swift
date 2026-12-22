import ARKit
import ImageIO
import CoreImage
import Vision
import RoomPlan
import AVFoundation
import Capacitor
import UIKit

@objc(EarnlyRealmsPlugin)
public class EarnlyRealmsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "EarnlyRealmsPlugin"
    public let jsName = "EarnlyRealms"
    public let pluginMethods: [CAPPluginMethod] = ["companion"].compactMap {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    @objc func companion(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard Bundle.main.object(forInfoDictionaryKey: "EarnlyRealmsPreview") as? Bool == true,
                  Bundle.main.object(forInfoDictionaryKey: "NSMicrophoneUsageDescription") != nil,
                  Bundle.main.object(forInfoDictionaryKey: "NSSpeechRecognitionUsageDescription") != nil,
                  ARWorldTrackingConfiguration.isSupported, let parent = self.bridge?.viewController,
                  parent.presentedViewController == nil else {
                call.reject("Realms preview unavailable."); return
            }
            AVCaptureDevice.requestAccess(for: .video) { allowed in
                DispatchQueue.main.async {
                    guard allowed, parent.presentedViewController == nil else { call.reject("Check camera access in Settings."); return }
                    let vc = RealmsCompanion()
                    vc.modalPresentationStyle = .fullScreen
                    parent.present(vc, animated: true) { call.resolve() }
                }
            }
        }
    }
}

import SceneKit
import Speech
import PhotosUI
#if canImport(FoundationModels)
import FoundationModels
#endif

// BEGIN MIRA ACTIVITY
private enum MiraActivity {
    static func posture(_ distances: [Double]) -> String? {
        guard distances.count == 4, distances.allSatisfy({ $0.isFinite && $0 >= 0 }) else { return nil }
        if distances.filter({ $0 >= 1.55 }).count >= 3 { return "fingers extended" }
        if distances.filter({ $0 <= 1.10 }).count >= 3 { return "fingers curled" }
        return nil
    }

    static func evidence(_ samples: [(TimeInterval,String)], now: TimeInterval, enabled: Bool,
                         tracking: Bool) -> String {
        guard enabled else { return "off" }
        guard tracking else { return "unclear" }
        var previous = now
        var history = [[String]]()
        for (time,label) in samples.reversed() {
            guard time.isFinite, time <= previous, previous - time < 2, now - time < 5,
                  label != "unclear", !label.isEmpty else { break }
            if !history.isEmpty && time == previous { break }
            history.append(label.components(separatedBy: ", "))
            previous = time
        }
        // Withhold single-frame guesses and require sustained endpoints.
        guard history.count >= 2 else { return "unclear" }
        let stable = history[0].filter { history[1].contains($0) }.sorted()
        guard !stable.isEmpty else { return "unclear" }
        var result = stable.joined(separator: ", ")
        guard history.count >= 4 else { return result }
        func change(_ before: String, _ after: String) -> Bool {
            guard stable.contains(after) else { return false }
            var prior = false
            for cues in history.dropFirst(2) {
                guard cues.contains(where: { $0.hasPrefix("thumb and index") || $0 == "hand visible" ||
                                              $0 == "fingers curled" || $0 == "fingers extended" }) else { break }
                if cues.contains(before) && prior { return true }
                prior = cues.contains(before)
            }
            return false
        }
        if change("fingers curled","fingers extended") { result += ". A hand opened." }
        else if change("fingers extended","fingers curled") { result += ". A hand closed." }
        else if change("thumb and index apart","thumb and index close together") { result += ". Thumb and index moved together." }
        else if change("thumb and index close together","thumb and index apart") { result += ". Thumb and index moved apart." }
        return result
    }
}

// Use the same state for the controls, frame sampling and conversation.
private enum MiraInput {
    case voice, talkWithVision, handsFree

    var observes: Bool { self != .voice }
    var handsTitle: String {
        self == .handsFree ? "Stop hands-free • Camera + mic on" : "Start hands-free • Camera + mic"
    }
    var sightTitle: String? {
        switch self {
        case .voice: return "Camera for chat off • Tap to enable"
        case .talkWithVision: return "Camera for chat on • Tap to disable"
        case .handsFree: return nil
        }
    }
}

private enum MiraDialogue {
    // A generic label like "texture" is not a reason to interrupt.
    static func topic(_ evidence: String) -> String? {
        let parts = evidence.components(separatedBy: ". ")
        if let change = parts.last, parts.count > 1,
           change.hasPrefix("A hand ") || change.hasPrefix("Thumb and index ") { return change }
        let cues = evidence.lowercased().components(separatedBy: ", ")
        if let pet = cues.first(where: { $0 == "possible dog in view" || $0 == "possible cat in view" }) {
            return pet
        }
        let subjects = ["dog","cat","book","guitar","plant","flower","coffee","piano","bicycle","television","sofa",
                        "fingers extended","fingers curled","thumb and index apart","thumb and index close together"]
        return cues.first(where: { subjects.contains($0) })
    }

    static func prompt(_ message: String, evidence: String) -> String {
        let words = message.lowercased().split { !$0.isLetter }.joined(separator: " ")
        let greetings = ["hi","hello","hey","good morning","good afternoon","good evening"]
        if greetings.contains(where: { words == $0 || words == $0 + " mira" || words == "mira " + $0 }) {
            return "Greet your friend warmly in everyday language. Stay with the greeting. Friend: " + message
        }
        let visual = ["can you see","do you see","what am i doing","what changed",
                      "what am i holding","what is this","what s this","look at","in my hand",
                      "in front of","in the room","what do you notice","what about now","see me",
                      "my fingers","my hand","showing you","on camera","in view"]
        let question = "Friend: " + message
        if evidence == "off" || evidence == "unclear" {
            guard visual.contains(where: { words.contains($0) }) else { return question }
            let limit = evidence == "off" ? "Camera observations for chat are turned off. AR can still be active."
                                          : "There is no clear current view. Ask for a steadier view."
            return limit + " Do not guess or reuse an earlier view. " + question
        }
        return question + "\nOptional current visual clues, only if relevant to the question: " + evidence
    }
}
private enum MiraVoice {
    static func rank(premium: Bool, enhanced: Bool, american: Bool) -> Int {
        let level = premium ? 4 : (enhanced ? 2 : 0)
        return level + (american ? 1 : 0)
    }
}

private enum MiraPose {
    static func seatedBend(hipHeight: Float) -> Float {
        // Match the 415 mm thigh, 413 mm shin and 42 mm sole in the rig.
        acos(min(0.6,max(-0.25,(hipHeight - 0.455)/0.415)))
    }
}
// END MIRA ACTIVITY

private final class RealmsCompanion: UIViewController {
    let ar = ARSCNView()
    let avatar = SCNNode(), hips = SCNNode(), torso = SCNNode()
    var thighs = [SCNNode](), knees = [SCNNode](), arms = [SCNNode]()
    let hint = UILabel(), mode = UISegmentedControl(items: ["Walk", "Sofa"])
    let personality = UISegmentedControl(items: ["Calm", "Playful", "Curious"])
    let voice = AVSpeechSynthesizer()
    struct Mark {
        let point: SCNVector3
        let yaw: Float
        let height: Float
    }
    var sofa: Mark?
    var scanner: AnyObject?
    var conversation: AnyObject?
    var responseTask: Task<Void, Never>?
    let scan = UIButton(type: .system)
    let status = UILabel()
    var aiTurns = 0
    var aiStyle = -1

    var aiReady: Bool {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *), case .available = SystemLanguageModel.default.availability { return true }
        #endif
        return false
    }

    func refreshStatus() {
        let ai = aiReady ? "Local AI ready" : "AI unavailable"
        let room: String
        if #available(iOS 17.0, *), RoomCaptureSession.isSupported {
            room = sofa == nil ? "Scan for seating" : "Seat saved"
        } else { room = "Manual placement only" }
        status.text = ai + "  •  " + room
    }

    let hands = UIButton(type: .system)
    private var inputMode = MiraInput.voice { didSet { updateInputControls() } }
    private var automatic: Bool { inputMode == .handsFree }

    private func updateInputControls() {
        hands.setTitle(inputMode.handsTitle, for: .normal)
        sight.isHidden = inputMode.sightTitle == nil
        sight.setTitle(inputMode.sightTitle, for: .normal)
    }

    var autoID = 0
    var quietUntil: TimeInterval = 0
    var resumeAfter: TimeInterval = 0
    var lastTopic = ""
    var partialTime: TimeInterval = 0
    var clock: TimeInterval { ProcessInfo.processInfo.systemUptime }

    @objc func toggleHands() {
        if automatic { disableHands(); return }
        guard active, floorY != nil, scanner == nil, !busy, talk.isEnabled, request == nil,
              aiReady, recognizer?.supportsOnDeviceRecognition == true else {
            hint.text = "Place Mira first. Hands-free needs local AI and English voice recognition."
            return
        }
        clearChat()
        inputMode = .handsFree
        autoID += 1
        quietUntil = clock + 4
        lastTopic = ""
        voice.stopSpeaking(at: .immediate)
        resumeAfter = clock + 0.9
        listen()
        tick(autoID)
    }

    func disableHands() {
        guard automatic else { return }
        inputMode = .voice
        autoID += 1
        stopListening()
        clearChat()
        voice.stopSpeaking(at: .immediate)
        hint.text = "Hands-free off. Tap Talk for a single turn."
    }

    func tick(_ id: Int) {
        guard automatic, active, id == autoID else { return }
        DispatchQueue.main.asyncAfter(deadline: .now() + 0.35) { [weak self] in self?.tick(id) }
        guard UIApplication.shared.applicationState == .active, scanner == nil,
              responseTask == nil, talk.isEnabled else { return }
        if voice.isSpeaking { resumeAfter = clock + 0.85; return }
        guard clock >= resumeAfter else { return }
        if request == nil {
            guard AVAudioSession.sharedInstance().recordPermission == .granted,
                  SFSpeechRecognizer.authorizationStatus() == .authorized,
                  recognizer?.isAvailable == true else { disableHands(); return }
            startListening()
            return
        }
        if !transcript.isEmpty {
            if clock - partialTime > 1.55 { finish() }
            return
        }
        guard !busy, clock >= quietUntil, visualHistory.count >= 3 else { return }
        let scene = cameraContext(visualHistory,now: clock)
        guard let topic = MiraDialogue.topic(scene), topic != lastTopic,
              visualHistory.suffix(3).allSatisfy({ $0.1 != "unclear" }) else { return }
        lastTopic = topic
        quietUntil = clock + 120
        stopListening()
        respond("Start with one friendly question about this possible clue: " + topic +
                ". Keep it casual. Do not invent details, ownership, location, or an activity.")
    }

    let sight = UIButton(type: .system)
    var visualHistory = [(TimeInterval, String)]()
    var visualBusy = false
    var visualEpoch = 0

    @objc func toggleSight() {
        guard !automatic else { return }
        if inputMode.observes {
            // Consent withdrawal takes effect even mid-turn or during a generated reply.
            stopListening()
            voice.stopSpeaking(at: .immediate)
        } else if request != nil || !talk.isEnabled { return }
        clearChat()
        visualEpoch += 1
        visualHistory.removeAll()
        inputMode = inputMode.observes ? .voice : .talkWithVision
        if busy || scanner != nil { talk.isEnabled = false }
        hint.text = inputMode.observes ? "Tap Talk and aim the rear camera at what you want to discuss." : "Camera off for chat. AR stays on. Chat cleared."
    }

    func sampleView() {
        guard active, inputMode.observes, request != nil else { return }
        let turn = visualEpoch
        func retry() {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
                if self?.visualEpoch == turn { self?.sampleView() }
            }
        }
        guard !visualBusy, let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState,
              clock - frame.timestamp < 0.55, frame.timestamp > (visualHistory.last?.0 ?? -1),
              let direction = view.window?.windowScene?.interfaceOrientation else {
            visualHistory.removeAll()
            retry()
            return
        }
        let orientation: CGImagePropertyOrientation
        switch direction {
        case .landscapeLeft: orientation = .up
        case .landscapeRight: orientation = .down
        case .portraitUpsideDown: orientation = .left
        default: orientation = .right
        }
        let buffer = frame.capturedImage
        let epoch = visualEpoch
        let time = frame.timestamp
        visualBusy = true
        DispatchQueue.global(qos: .userInitiated).async {
            let pets = VNRecognizeAnimalsRequest()
            let scene = VNClassifyImageRequest()
            let hands = VNDetectHumanHandPoseRequest()
            hands.maximumHandCount = 1
            var cues = [String]()
            do {
                try VNImageRequestHandler(cvPixelBuffer: buffer, orientation: orientation, options: [:]).perform([scene,hands,pets])
                cues = (scene.results ?? []).filter { $0.confidence >= 0.55 }.prefix(3).map { $0.identifier }
                if let hand = hands.results?.first, let points = try? hand.recognizedPoints(.all),
                   let thumb = points[.thumbTip], let tip = points[.indexTip],
                   let wrist = points[.wrist], let joint = points[.middleMCP],
                   [thumb,tip,wrist,joint].allSatisfy({ $0.confidence > 0.65 }) {
                    let scale = hypot(wrist.x - joint.x,wrist.y - joint.y)
                    if scale > 0.04 {
                        let fingers = [points[.indexTip],points[.middleTip],points[.ringTip],points[.littleTip]]
                        let distances = fingers.compactMap { point -> Double? in
                            guard let point = point, point.confidence > 0.65 else { return nil }
                            return Double(hypot(point.x - wrist.x,point.y - wrist.y) / scale)
                        }
                        if let posture = MiraActivity.posture(distances) { cues.append(posture) }
                        let gap = hypot(thumb.x - tip.x,thumb.y - tip.y) / scale
                        cues.append(gap < 0.28 ? "thumb and index close together" : gap > 0.8 ? "thumb and index apart" : "hand visible")
                    }
                }
                if let animal = pets.results?.compactMap({ $0.labels.first }).first(where: { $0.confidence >= 0.75 }) {
                    cues.append("possible " + animal.identifier + " in view")
                }
            } catch { cues.removeAll() }
            let observation = cues.isEmpty ? "unclear" : cues.joined(separator: ", ")
            DispatchQueue.main.async { [weak self] in
                guard let self = self else { return }
                self.visualBusy = false
                guard self.visualEpoch == epoch, self.request != nil else { return }
                self.visualHistory.append((time,observation))
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.6) { [weak self] in
                    if self?.visualEpoch == epoch { self?.sampleView() }
                }
            }
        }
    }

    private func cameraContext(_ samples: [(TimeInterval, String)], now: TimeInterval) -> String {
        var tracking = false
        if let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState,
           now - frame.timestamp < 0.55 { tracking = true }
        return MiraActivity.evidence(samples, now: now, enabled: inputMode.observes, tracking: tracking)
    }

    func reply(_ message: String) {
        let evidence = cameraContext(visualHistory, now: clock)
        let posture = busy ? "moving" : (seated ? "seated" : "standing")
        respond("Your avatar is " + posture + ". " + MiraDialogue.prompt(message, evidence: evidence))
    }

    private func respond(_ prompt: String) {
        #if canImport(FoundationModels)
        if #available(iOS 26.0, *), aiReady {
            let style = personality.selectedSegmentIndex
            if aiStyle != style || aiTurns >= 10 {
                conversation = nil
                aiStyle = style
                aiTurns = 0
            }
            let tone = ["calm and reassuring", "playful and witty", "curious and thoughtful"][style]
            let session = (conversation as? LanguageModelSession) ?? LanguageModelSession(instructions: """
            You are Mira, an adult virtual AI friend in Earnly Realms. Speak in a \(tone) tone.
            Answer naturally in one or two short sentences suitable for speech. No markdown.
            Respond to what your friend actually said. Use everyday words, no poetic metaphors.
            Sound like a friend, use contractions and vary sentence length. Respond to the feeling
            before offering advice. Sometimes just listen. Avoid repeating what was said or ending
            every reply with a question. Never claim to be human or physically present.
            Follow the conversation. Do not turn a greeting or ordinary chat into a camera update.
            Only discuss the view when asked about it or invited to start a conversation.
            Only the latest prompt can provide current visual clues. They are uncertain.
            For visual questions describe supported changes plainly. If there is no evidence,
            say you cannot tell. Never invent a location, an action, intent, or whose hand it is.
            Do not read out labels or instructions. The app handles movement.
            """)
            conversation = session
            hint.text = "Mira is thinking on this iPhone…"
            talk.isEnabled = false
            responseTask = Task { @MainActor [weak self] in
                do {
                    let output = try await session.respond(to: prompt)
                    guard !Task.isCancelled, let self = self, self.active else { return }
                    self.aiTurns += 1
                    self.talk.isEnabled = true
                    self.responseTask = nil
                    self.say(output.content)
                } catch {
                    guard !Task.isCancelled, let self = self, self.active else { return }
                    self.conversation = nil
                    self.responseTask = nil
                    self.talk.isEnabled = true
                    self.hint.text = "Mira couldn't answer. Try a shorter question."
                    self.refreshStatus()
                }
            }
            return
        }
        #endif
        refreshStatus()
        hint.text = "AI needs a compatible build and Apple Intelligence enabled and ready. Movement commands still work."
    }

    func clearChat() {
        visualHistory.removeAll()
        responseTask?.cancel()
        responseTask = nil
        conversation = nil
        aiTurns = 0
        talk.isEnabled = true
    }

    var previousFloor: Mark?
    var floorY: Float?
    var busy = false, seated = false
    let talk = UIButton(type: .system)
    let engine = AVAudioEngine()
    let recognizer = SFSpeechRecognizer(locale: Locale(identifier: "en-US"))
    var task: SFSpeechRecognitionTask?
    var request: SFSpeechAudioBufferRecognitionRequest?
    var transcript = ""
    var generation = 0
    var active = false

    override func viewDidLoad() {
        super.viewDidLoad()
        ar.frame = view.bounds
        ar.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(ar)
        ar.scene = SCNScene()
        ar.scene.rootNode.addChildNode(avatar)
        avatar.isHidden = true
        buildBody()
        ar.addGestureRecognizer(UITapGestureRecognizer(target: self, action: #selector(place(_:))))
        hint.text = "Slowly scan the floor, then tap it to meet Mira."
        hint.numberOfLines = 4
        hint.textAlignment = .center
        hint.textColor = .white
        hint.backgroundColor = UIColor.black.withAlphaComponent(0.7)
        for control in [mode, personality] {
            control.selectedSegmentIndex = 0
            control.backgroundColor = .systemGray5
        }
        mode.addTarget(self, action: #selector(instruct), for: .valueChanged)
        talk.setTitle("Talk", for: .normal)
        talk.addTarget(self, action: #selector(listen), for: .touchUpInside)
        let close = UIButton(type: .system)
        close.setTitle("Close", for: .normal)
        close.addTarget(self, action: #selector(exitPreview), for: .touchUpInside)
        let reset = UIButton(type: .system)
        reset.setTitle("Reset", for: .normal)
        reset.addTarget(self, action: #selector(resetRoom), for: .touchUpInside)
        scan.setTitle("Scan", for: .normal)
        scan.addTarget(self, action: #selector(toggleScan), for: .touchUpInside)
        status.textAlignment = .center
        status.textColor = .cyan
        status.backgroundColor = .black
        status.font = .systemFont(ofSize: 13, weight: .semibold)
        refreshStatus()
        let row = UIStackView(arrangedSubviews: [talk, scan, reset, close])
        row.distribution = .fillEqually
        row.backgroundColor = .systemBackground
        updateInputControls()
        for control in [sight,hands] {
            control.titleLabel?.font = .systemFont(ofSize: 15, weight: .semibold)
            control.titleLabel?.adjustsFontSizeToFitWidth = true
            control.titleLabel?.minimumScaleFactor = 0.8
            control.setTitleColor(.label, for: .normal)
            control.backgroundColor = .secondarySystemBackground
            control.layer.cornerRadius = 12
            let target = control.heightAnchor.constraint(greaterThanOrEqualToConstant: 44)
            target.priority = .defaultHigh
            target.isActive = true
        }
        sight.addTarget(self, action: #selector(toggleSight), for: .touchUpInside)
        hands.addTarget(self, action: #selector(toggleHands), for: .touchUpInside)
        let photo = UIButton(type: .system)
        photo.setTitle("Test photo", for: .normal)
        photo.addTarget(self, action: #selector(testPhoto), for: .touchUpInside)
        roam.setTitle("Roam off", for: .normal)
        roam.addTarget(self, action: #selector(toggleRoam), for: .touchUpInside)
        setupVoices()
        let options = UIStackView(arrangedSubviews: [roam,voicePicker,photo])
        options.distribution = .fillEqually
        options.backgroundColor = .systemBackground
        let stack = UIStackView(arrangedSubviews: [status, options, hands, sight, hint, personality, mode, row])
        stack.axis = .vertical
        stack.spacing = 8
        view.addSubview(stack)
        stack.translatesAutoresizingMaskIntoConstraints = false
        let guide = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            stack.leadingAnchor.constraint(equalTo: guide.leadingAnchor, constant: 16),
            stack.trailingAnchor.constraint(equalTo: guide.trailingAnchor, constant: -16),
            stack.bottomAnchor.constraint(equalTo: guide.bottomAnchor, constant: -8),
            row.heightAnchor.constraint(equalToConstant: 46)
        ])
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted), name: UIApplication.willResignActiveNotification, object: nil)
        NotificationCenter.default.addObserver(self, selector: #selector(exitPreview), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        active = true
        startTracking()
    }

    @objc func interrupted() {
        stopRoam()
        // Permission prompts can temporarily resign active before capture begins.
        if automatic && (request != nil || talk.isEnabled || responseTask != nil) { disableHands() }
        if request != nil { stopListening() }
        if responseTask != nil { clearChat() }
        voice.stopSpeaking(at: .immediate)
        visualHistory.removeAll()
    }

    let roam = UIButton(type: .system)
    var roamID = 0
    private var movementID = 0
    private var route: (mark: Mark, start: SIMD2<Float>, end: SIMD2<Float>)?
    private var nearPhone: SIMD2<Float>?
    var couch: (Mark,Float)?
    var nextWalk: TimeInterval = 0
    var nearSince: TimeInterval?
    var photoID = 0

    @objc func testPhoto() {
        guard !busy, scanner == nil, responseTask == nil, request == nil || automatic else { return }
        stopRoam()
        disableHands()
        clearChat()
        photoID += 1
        var config = PHPickerConfiguration()
        config.filter = .images
        config.selectionLimit = 1
        let picker = PHPickerViewController(configuration: config)
        picker.delegate = self
        present(picker,animated: true)
    }

    func startTracking() {
        let config = ARWorldTrackingConfiguration()
        config.planeDetection = [.horizontal]
        if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
            config.frameSemantics.insert(.sceneDepth)
        }
        if ARWorldTrackingConfiguration.supportsFrameSemantics(.personSegmentationWithDepth) && ARWorldTrackingConfiguration.supportsFrameSemantics(config.frameSemantics.union(.personSegmentationWithDepth)) {
            config.frameSemantics.insert(.personSegmentationWithDepth)
        }
        ar.session.run(config)
    }

    @objc func resetRoom() {
        cancelMovement()
        photoID += 1
        stopRoam()
        couch = nil
        disableHands()
        inputMode = .voice
        endScanIfNeeded()
        clearChat()
        stopListening()
        voice.stopSpeaking(at: .immediate)
        sofa = nil
        refreshStatus()
        previousFloor = nil
        floorY = nil
        seated = false
        avatar.isHidden = true
        mode.selectedSegmentIndex = 0
        hint.text = "Positions cleared. Scan and tap the floor."
    }

    @objc func exitPreview() {
        active = false
        cancelMovement()
        photoID += 1
        stopRoam()
        couch = nil
        disableHands()
        inputMode = .voice
        endScanIfNeeded()
        clearChat()
        stopListening()
        voice.stopSpeaking(at: .immediate)
        ar.session.pause()
        dismiss(animated: true)
    }

    func endScanIfNeeded() {
        if #available(iOS 17.0, *), let capture = scanner as? RoomCaptureSession {
            scanner = nil
            capture.delegate = nil
            capture.stop(pauseARSession: false)
            if active { startTracking() }
            scan.setTitle("Scan", for: .normal)
            talk.isEnabled = true
        }
    }

    @objc func toggleScan() {
        guard !busy else { return }
        if automatic { disableHands() }
        stopRoam()
        if scanner != nil { endScanIfNeeded(); instruct(); return }
        guard #available(iOS 17.0, *), RoomCaptureSession.isSupported else {
            hint.text = "Automatic scanning needs a LiDAR iPhone. Use Sofa to place manually."
            return
        }
        guard floorY != nil, !seated, !busy, talk.isEnabled, request == nil else {
            hint.text = "Place Mira standing on the floor and finish talking before scanning."
            return
        }
        sofa = nil
        couch = nil
        refreshStatus()
        let capture = RoomCaptureSession(arSession: ar.session)
        capture.delegate = self
        scanner = capture
        talk.isEnabled = false
        scan.setTitle("Cancel", for: .normal)
        hint.text = "Face the sofa or chair from the front. Slowly scan across the whole seat."
        capture.run(configuration: RoomCaptureSession.Configuration())
        DispatchQueue.main.asyncAfter(deadline: .now() + 40) { [weak self, weak capture] in
            guard let self = self, let capture = capture, self.scanner === capture else { return }
            self.endScanIfNeeded()
            self.hint.text = "No clear seat found. Try again from the front."
        }
    }

    let headPivot = SCNNode()
    var elbows = [SCNNode](), feet = [SCNNode]()

    func buildBody() {
        func shape(_ parent: SCNNode, _ x: Float, _ y: Float, _ z: Float, _ w: Float, _ h: Float, _ d: Float) {
            let mesh = SCNSphere(radius: 1)
            mesh.segmentCount = 24
            let m = SCNMaterial()
            m.lightingModel = .constant
            m.diffuse.contents = UIColor(red: 0.05, green: 0.53, blue: 1, alpha: 1)
            m.transparency = 0.64
            m.shaderModifiers = [.surface: """
            float3 n = normalize(_surface.normal);
            float rim = pow(max(0.0,1.0 - abs(dot(n, normalize(_surface.view)))), 2.0);
            _surface.diffuse.rgb *= 0.62 + 0.43 * max(0.0,dot(n,normalize(float3(-0.45,0.75,0.55))));
            _surface.diffuse.rgb += float3(0.42,0.55,0.6) * rim;
            """]
            mesh.materials = [m]
            let node = SCNNode(geometry: mesh)
            node.scale = SCNVector3(w,h,d)
            node.position = SCNVector3(x,y,z)
            parent.addChildNode(node)
        }
        // Horizontal sections in millimeters: height, half width, half depth, forward offset.
        // Use continuous silhouettes instead of overlapping transparent balls at the joints.
        typealias Ring = (Float, Float, Float, Float)
        func light(_ blue: CGFloat, _ opacity: CGFloat) -> SCNMaterial {
            let m = SCNMaterial()
            m.lightingModel = .constant
            m.diffuse.contents = UIColor(red: 0.045 * blue, green: 0.51 * blue, blue: min(1,blue), alpha: 1)
            m.transparency = opacity
            m.writesToDepthBuffer = true
            m.shaderModifiers = [.surface: """
            float3 n = normalize(_surface.normal);
            float rim = pow(max(0.0,1.0 - abs(dot(n, normalize(_surface.view)))), 2.25);
            float lambert = max(0.0,dot(n,normalize(float3(-0.45,0.75,0.55))));
            _surface.diffuse.rgb *= 0.52 + 0.55 * lambert;
            _surface.diffuse.rgb += float3(0.19,0.64,0.77) * rim;
            """]
            return m
        }
        let knit = light(0.87,0.81), denim = light(0.74,0.83), trim = light(1.18,0.87)
        let hair = light(0.69,0.92), highlight = light(1.05,0.78)
        @discardableResult
        func loft(_ parent: SCNNode, _ material: SCNMaterial, _ rows: [Ring],
                  folds: Float = 0, offset: (Float) -> Float = { _ in 0 }) -> SCNNode {
            let count = 32
            var points = [SIMD3<Float>](), normals = [SCNVector3](), indices = [Int32]()
            for (y,w,d,z) in rows {
                let center = offset(y)
                for j in 0..<count {
                    let a = Float(j) * Float.pi / 16
                    let wave = sin(5*a + y*0.018) + 0.45 * sin(9*a - y*0.024)
                    let f: Float = 1 + folds * wave
                    points.append(SIMD3<Float>(center + w*f*sin(a),y,z + d*f*cos(a)) * 0.001)
                }
            }
            for i in points.indices {
                let row = i/count, start = row*count, col = i%count
                let across = points[start+(col+1)%count] - points[start+(col+count-1)%count]
                let up = points[min(rows.count-1,row+1)*count+col] - points[max(0,row-1)*count+col]
                let n = simd_normalize(simd_cross(across,up))
                normals.append(SCNVector3(n.x,n.y,n.z))
                if row > 0 {
                    let l = Int32(i-count), r = Int32(start-count+(col+1)%count), k = Int32(count)
                    indices += [l,r,l+k,r,r+k,l+k]
                }
            }
            let vertices = points.map { SCNVector3($0.x,$0.y,$0.z) }
            let mesh = SCNGeometry(sources: [SCNGeometrySource(vertices: vertices),SCNGeometrySource(normals: normals)],
                                   elements: [SCNGeometryElement(indices: indices,primitiveType: .triangles)])
            mesh.materials = [material]
            let node = SCNNode(geometry: mesh)
            parent.addChildNode(node)
            return node
        }

        avatar.addChildNode(hips)
        hips.addChildNode(torso)
        loft(hips,denim,[(-87,34,46,-25),(-67,126,93,-15),(-40,163,111,-7),(4,178,118,0),(87,165,99,0)])
        loft(torso,knit,[
            (-14,173,123,0),(19,176,125,0),(34,191,135,1),(61,183,131,0),
            (100,173,124,0),(115,177,125,0),(151,165,118,0),(240,155,117,2),
            (329,169,135,9),(408,182,117,6),(448,219,98,0),(475,209,89,0),
            (499,147,75,0),(518,90,68,0),(526,58,54,0)],folds:0.032)
        loft(torso,denim,[(-21,173,123,0),(-17,176,126,0),(13,180,129,0),(18,176,125,0)],folds:0.015)
        loft(torso,highlight,[(504,94,72,3),(518,92,73,3),(530,80,65,3),(533,55,55,0)])
        loft(torso,trim,[(509,58,52,0),(537,48,48,0),(595,46,51,1),(641,54,60,1)])
        torso.addChildNode(headPivot)
        headPivot.position.y = 0.56
        // Sculpt the front hemisphere in meters. Use the same profile for facial details.
        func surface(_ x: Float, _ y: Float) -> Float {
            let v = (y - 0.145) / 0.122
            let width: Float = 0.085 * (1 + min(0,v) * 0.22)
            let radius = sqrt(max(0,1 - v*v - x*x/(width*width)))
            func bump(_ u: Float, _ h: Float, _ w: Float, _ d: Float) -> Float {
                let dx = (abs(x)-u)/w, dy = (y-h)/d
                return exp(-dx*dx-dy*dy)
            }
            let nose = 0.014 * bump(0,0.128,0.009,0.028) + 0.012 * bump(0,0.112,0.012,0.009)
            let cheek = 0.006 * bump(0.041,0.119,0.022,0.017)
            let mouth = 0.009 * bump(0,0.084,0.034,0.024)
            let socket = 0.006 * bump(0.032,0.146,0.019,0.01)
            return 0.012 + 0.099 * radius + Float(nose + cheek + mouth - socket)
        }
        var facePoints = [SCNVector3](), faceNormals = [SCNVector3](), triangles = [Int32]()
        for row in 0...64 {
            let v = Float(row)/32 - 1
            let y = 0.145 + 0.122*v
            for col in 0...64 {
                let a = Float(col-32) * .pi / 64
                let x = sin(a) * sqrt(max(0,1-v*v)) * 0.085 * (1 + min(0,v)*0.22)
                facePoints.append(SCNVector3(x,y,surface(x,y)))
                let dx = surface(x-0.001,y)-surface(x+0.001,y)
                let dy = surface(x,y-0.001)-surface(x,y+0.001)
                let normal = simd_normalize(SIMD3<Float>(dx,dy,0.002))
                faceNormals.append(SCNVector3(normal.x,normal.y,normal.z))
                if row > 0 && col > 0 {
                    let k = Int32(row*65+col)
                    triangles += [k-66,k-65,k-1,k-65,k,k-1]
                }
            }
        }
        let face = SCNGeometry(sources: [SCNGeometrySource(vertices: facePoints),SCNGeometrySource(normals: faceNormals)],
                               elements: [SCNGeometryElement(indices: triangles,primitiveType: .triangles)])
        face.materials = [light(1.08,0.92)]
        headPivot.addChildNode(SCNNode(geometry: face))
        let deep = UIColor(red: 0.02,green: 0.14,blue: 0.42,alpha: 1)
        let ice = UIColor(red: 0.36,green: 0.71,blue: 0.98,alpha: 1)
        func detail(_ x: Float, _ y: Float, _ w: Float, _ h: Float, _ color: UIColor) -> SCNNode {
            shape(headPivot,x,y,surface(x,y)+0.002,w,h,0.003)
            let node = headPivot.childNodes.last!
            node.geometry?.firstMaterial?.diffuse.contents = color
            node.geometry?.firstMaterial?.shaderModifiers = nil
            node.geometry?.firstMaterial?.transparency = 0.88
            return node
        }
        // Hair follows the skull at the crown and falls in asymmetric locks past the shoulders.
        loft(headPivot,hair,[(-103,65,22,-87),(-68,101,45,-76),(10,111,60,-69),
            (96,108,75,-51),(173,99,88,-19),(215,95,93,-6),(247,78,76,3),
            (266,57,57,1),(276,37,37,1),(281,14,18,3),(282,0.5,0.5,3)],folds:0.03)
        for side: Float in [-1,1] {
            for index in 0..<6 {
                let lane = Float(index)
                let phase = lane * 1.14 + side
                let bottom = -89 + 28 * sin(phase) + 7 * lane
                var rows = [Ring]()
                var edge = [Ring]()
                for row in 0...24 {
                    let t = Float(row)/24
                    let y = bottom + (278-bottom)*t
                    let crown: Float = max(0,(y-173)/105)
                    let base: Float = 3 + 21 * min(1, t*6)
                    let w = base * (1 - 0.6 * pow(crown,5))
                    let ripple = 10 * sin(t*12+phase)
                    let z = (68 - lane*31 + ripple) * (1 - crown*crown*0.9)
                    rows.append((y,w,w*1.03,z))
                    edge.append((y,1.65,1.8,z+w))
                }
                func wave(_ y: Float) -> Float {
                    let crown: Float = max(0,(y-173)/105)
                    let fall = max(0, (115-y)/200)
                    let bend = 9*sin(y*0.036 + phase*0.58) + 4*cos(y*0.058+phase)
                    let width = 92 + 14*fall + bend + 9*sin(lane*0.67)
                    return side * width * sqrt(max(0.01,1-crown*crown)) + 12*crown
                }
                loft(headPivot,hair,rows,folds:0.06,offset:wave)
                if index < 3 { loft(headPivot,highlight,edge,offset:wave) }
            }
        }
        // Side-swept, overlapping locks follow the curve of the forehead.
        for side: Float in [-1,1] {
            for lane in 0...2 {
                let k = Float(lane)
                var sweep = [Ring]()
                for j in 0...14 {
                    let t = Float(j)/14
                    let y = 158 + 109*t + k*4
                    let z = 56 + 36*sin(t * .pi) - 8*k - 11*t
                    let radius = 5 + 12*sin(t * .pi)
                    sweep.append((y,radius,radius * 0.75,z))
                }
                loft(headPivot,lane == 0 ? hair : knit,sweep) { y in
                    let t = (y - 158 - k*4)/109
                    return 12*t + side*(88 + 5*k)*(1 - t*t)
                }
            }
        }
        headPivot.addChildNode(mouth)
        mouth.position = SCNVector3(0,0.084,surface(0,0.084)+0.002)
        for index in -9...9 {
            let u = Float(index)/9
            let x = 0.023*u, y = 0.084 + 0.004*u*u
            let depth = surface(x,y) - mouth.position.z + 0.003
            shape(mouth,x,y-0.084,depth,0.0027,0.0025-0.0013*abs(u),0.0017)
            let lip = mouth.childNodes.last?.geometry?.firstMaterial
            lip?.diffuse.contents = deep
            lip?.shaderModifiers = nil
            lip?.transparency = 0.92
        }
        let lowerLip = detail(0,0.080,0.016,0.0028,UIColor(red:0.18,green:0.5,blue:0.84,alpha:1))
        lowerLip.position.z += 0.002
        for side: Float in [-1,1] {
            let eye = detail(side*0.031,0.146,0.013,0.005,ice)
            eye.eulerAngles.y = side*0.41
            let iris = detail(side*0.031,0.146,0.0048,0.005,deep)
            iris.position.z += 0.003
            for node in [eye,iris] {
                let blink = SCNAction.customAction(duration: 0.19) { part,t in
                    part.scale.y = 0.005 * abs(cos(Float(t)*Float.pi/0.19))
                }
                node.runAction(.repeatForever(.sequence([.wait(duration: 4.1),blink])))
            }
            for j in 0...8 {
                let t = Float(j)/8
                let x = side * (0.015 + 0.036*t)
                let browY: Float = 0.162 + 0.005*sin(t * .pi) - 0.002*t
                let brow = detail(x,browY,0.0038,0.0026-t*0.0014,deep)
                brow.eulerAngles.y = side*0.46
            }
            let lid = detail(side*0.032,0.151,0.014,0.0015,deep)
            lid.eulerAngles.y = side*0.41
            lid.eulerAngles.z = side*0.08
            let glint = detail(side*0.031-0.001,0.148,0.0012,0.0012,.white)
            glint.position.z += 0.006
            glint.runAction(.repeatForever(.sequence([.wait(duration:4.1),.fadeOut(duration:0.07),
                                                      .wait(duration:0.05),.fadeIn(duration:0.07)])))
            let thigh = SCNNode(), knee = SCNNode(), arm = SCNNode()
            hips.addChildNode(thigh)
            thigh.position.x = side * 0.087
            thigh.addChildNode(knee)
            knee.position.y = -0.415
            torso.addChildNode(arm)
            arm.position = SCNVector3(side * 0.188,0.443,0)
            arm.eulerAngles.z = side * 0.085
            loft(thigh,denim,[
                (-460,28,35,0),(-442,65,62,3),(-407,73,82,3),(-375,74,81,2),
                (-348,79,80,0),(-312,74,77,0),(-220,80,85,0),(-88,91,99,0),
                (-15,91,101,0),(37,70,72,0)],folds:0.032)
            loft(knee,denim,[
                (-405,62,62,1),(-380,67,64,0),(-360,74,72,0),(-343,66,63,-1),
                (-317,71,67,-3),(-238,66,68,-6),(-143,72,72,-8),(-68,69,70,-3),
                (-42,74,76,0),(-17,73,78,0),(28,57,63,0)],folds:0.04)
            let ankle = SCNNode(), elbow = SCNNode()
            knee.addChildNode(ankle)
            ankle.position.y = -0.413
            feet.append(ankle)
            arm.addChildNode(elbow)
            elbow.position.y = -0.28
            elbows.append(elbow)
            loft(ankle,trim,[(-42,51,122,64),(-39,56,128,64),(-20,56,128,64),(-16,55,127,64)])
            loft(ankle,knit,[(-17,55,126,64),(6,53,121,62),(23,52,111,55),
                (31,50,87,34),(53,49,61,10),(68,49,58,4),(72,40,47,3)])
            for i in 0..<4 {
                let step = Float(i)
                shape(ankle,0,0.052-step*0.007,0.067+step*0.016,0.037,0.003,0.005)
                ankle.childNodes.last?.geometry?.materials = [trim]
            }
            loft(arm,knit,[
                (-322,37,39,0),(-294,62,62,0),(-265,66,69,0),(-239,63,64,0),
                (-215,69,70,0),(-129,68,71,0),(-35,76,79,0),(6,72,74,0),
                (31,55,56,0),(43,15,20,0)],folds:0.04)
            loft(elbow,knit,[
                (-252,38,40,18),(-231,48,49,16),(-213,61,58,14),(-194,55,55,13),
                (-172,62,60,12),(-147,57,57,11),(-120,65,65,10),
                (-48,67,69,4),(-16,66,66,0),(28,48,47,0)],folds:0.046)
            loft(elbow,highlight,[(-265,34,38,20),(-259,38,41,20),(-228,44,45,16),(-221,40,43,16)])
            loft(elbow,trim,[(-303,21,34,29),(-277,22,31,25),(-244,25,28,20)])
            shape(elbow,0,-0.302,0.032,0.024,0.055,0.039)
            shape(elbow,-side*0.016,-0.328,0.066,0.011,0.035,0.012)
            for finger in 0..<4 {
                let length: Float = [0.031,0.038,0.04,0.036][finger]
                shape(elbow,-side*0.006,-0.338-length,0.006+0.017*Float(finger),0.009,length,0.009)
                elbow.childNodes.last?.eulerAngles.z = -side*0.18
            }
            thighs.append(thigh); knees.append(knee); arms.append(arm)
        }
        let inhale = SCNAction.scale(by: 1.012, duration: 2)
        inhale.timingMode = .easeInEaseOut
        torso.runAction(.repeatForever(.sequence([inhale, inhale.reversed()])))
        let glance = SCNAction.customAction(duration: 14) { node, elapsed in
            let t = Float(elapsed) * 2 * Float.pi / 14
            node.eulerAngles.y = 0.14 * sin(t) + 0.045 * sin(3*t)
            node.eulerAngles.x = 0.036 * sin(2*t)
            node.eulerAngles.z = 0.052 * sin(t+0.42) - 0.07
        }
        headPivot.runAction(.repeatForever(glance))
    }

    @objc func instruct() {
        hint.text = mode.selectedSegmentIndex == 1 ? "Face the sofa and tap near the front of a cushion." : "Tap a clear spot on the same floor."
    }

    func pose(_ sit: Float, _ stride: Float) {
        for i in 0...1 {
            let swing = i == 0 ? stride : -stride
            let bend = MiraPose.seatedBend(hipHeight: hips.position.y) * sit
            thighs[i].eulerAngles.x = -bend + swing
            knees[i].eulerAngles.x = bend + max(0,swing) * 0.52
            feet[i].eulerAngles.x = 0
            let side: Float = i == 0 ? -1 : 1
            // Follow the thighs down so the hands settle toward the knees.
            elbows[i].eulerAngles.x = -0.14 - sit * (0.82 + bend - 1.57)
            arms[i].eulerAngles.x = -0.32 * sit - swing * 0.75
            arms[i].eulerAngles.y = -side * 0.19 * sit
            arms[i].eulerAngles.z = side * (0.085 - 0.19 * sit)
            torso.eulerAngles = SCNVector3(0.28 * sin(sit * .pi) + 0.08 * sit,0,0)
            hips.position.x = 0
        }
    }

    private func usableFloor(_ plane: ARPlaneAnchor, drop: Float) -> Bool {
        guard plane.alignment == .horizontal else { return false }
        switch plane.classification {
        case .floor: return true
        case .none(_): return drop > 0.55 && min(plane.extent.x, plane.extent.z) >= 0.65
        default: return false
        }
    }

    @objc func place(_ tap: UITapGestureRecognizer) {
        guard scanner == nil, talk.isEnabled, request == nil, !busy, let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState else {
            hint.text = "Wait for tracking or movement to finish."
            return
        }
        let sit = mode.selectedSegmentIndex == 1
        guard !sit || floorY != nil else { hint.text = "Choose Walk and tap the floor first."; return }
        guard let query = ar.raycastQuery(from: tap.location(in: ar), allowing: sit ? .estimatedPlane : .existingPlaneGeometry, alignment: .horizontal),
              let result = ar.session.raycast(query).first else { hint.text = "Scan the surface from another angle and tap again."; return }
        let p = result.worldTransform.columns.3, cam = frame.camera.transform.columns.3
        if floorY == nil {
            guard let plane = result.anchor as? ARPlaneAnchor,
                  usableFloor(plane, drop: cam.y - p.y) else {
                hint.text = "Aim down at open floor and slowly scan again."
                return
            }
        }
        let ground = floorY ?? p.y
        let height = p.y - ground
        guard sit ? (0.28...0.65).contains(height) : abs(height) < 0.15 else {
            hint.text = "Check the surface height. Try scanning closer."
            return
        }
        let yaw = atan2(cam.x - p.x, cam.z - p.z)
        let target = SCNVector3(p.x,ground,p.z)
        let mark = Mark(point: target, yaw: yaw, height: sit ? height : 0)
        if floorY == nil {
            previousFloor = mark
            pose(0,0)
            floorY = ground
            avatar.position = target
            avatar.eulerAngles.y = yaw
            hips.position.y = 0.87
            avatar.isHidden = false
            say("Hi, I'm Mira. Where should I walk?")
            return
        }
        travel(to: mark)
    }

    // A stopped walk must not queue the old arrival, seat memory or speech.
    private func cancelMovement() {
        guard busy else { return }
        movementID += 1
        let point = avatar.presentation.position
        let yaw = avatar.presentation.eulerAngles.y
        let destination = route
        avatar.removeAllActions()
        if let path = destination {
            let p = Self.project(SIMD2<Float>(point.x,point.z), onto: path.start, end: path.end)
            avatar.position = SCNVector3(p.x,path.mark.point.y,p.y)
            avatar.eulerAngles.y = yaw
        }
        route = nil
        busy = false
        seated = false
        hips.position = SCNVector3(0,0.87,0)
        pose(0,0)
        talk.isEnabled = responseTask == nil
    }

    private static func project(_ p: SIMD2<Float>, onto start: SIMD2<Float>, end: SIMD2<Float>) -> SIMD2<Float> {
        let delta = end - start
        let fraction = simd_dot(p-start,delta) / max(0.000001,simd_dot(delta,delta))
        return start + delta * min(1,max(0,fraction))
    }

    func travel(to mark: Mark, roaming: Bool = false) {
        guard !busy, let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState else {
            hint.text = "Wait for tracking and movement to finish."
            return
        }
        let height = mark.height, yaw = mark.yaw
        let sit = height > 0
        let target = mark.point
        let forward = SCNVector3(sin(yaw),0,cos(yaw))
        let approach = sit ? SCNVector3(target.x + 0.36 * forward.x,target.y,target.z + 0.36 * forward.z) : target
        let oldYaw = avatar.eulerAngles.y
        let origin = avatar.position
        let start = seated ? SCNVector3(origin.x + 0.36 * sin(oldYaw),origin.y,origin.z + 0.36 * cos(oldYaw)) : origin
        let dx = approach.x - start.x, dz = approach.z - start.z
        let distance = hypot(dx,dz)
        guard distance < 6 else { hint.text = "Choose a nearer spot within six meters."; return }
        movementID += 1
        let moveID = movementID
        if roaming {
            route = (mark,SIMD2<Float>(start.x,start.z),SIMD2<Float>(approach.x,approach.z))
        }
        let cycles = max(1,Int((distance / 1.1).rounded()))
        let duration = Double(max(0.12,distance / 0.95))
        let startHeight = hips.position.y
        let wasSitting = seated
        busy = true
        talk.isEnabled = automatic
        let stand = SCNAction.customAction(duration: wasSitting ? 0.55 : 0.01) { [weak self] _, t in
            guard self?.movementID == moveID else { return }
            let f = wasSitting ? max(0,1 - Float(t)/0.55) : 0
            self?.hips.position.y = 0.87 + f * (startHeight - 0.87)
            self?.pose(f,0)
        }
        let steps = SCNAction.customAction(duration: duration) { [weak self] _, t in
            guard let self = self, self.movementID == moveID else { return }
            let progress = min(1,Float(t)/Float(duration))
            let phase = progress * Float(cycles) * 2 * Float.pi
            let blend = min(1,min(progress,1-progress)*8) * min(1,distance/0.5)
            let reach = min(0.25,distance / Float(cycles) / 4)
            let swing = cos(phase) * blend
            let y = 0.87 - (0.014 + 0.036*cos(phase)*cos(phase))*blend
            self.hips.position = SCNVector3(0.024*sin(phase)*blend,y,0)
            self.torso.eulerAngles = SCNVector3(0.045*blend,0.105*swing,-0.027*sin(phase)*blend)
            for i in 0...1 {
                let sign: Float = i == 0 ? 1 : -1
                let lift = max(0,-sin(phase)*sign) * blend
                let z = reach * swing * sign
                let down = y - 0.042 - lift*0.085
                let bend = 2 * acos(min(1,hypot(z,down)/0.828))
                let angle = -atan2(z,down) - bend/2
                self.thighs[i].eulerAngles.x = angle
                self.knees[i].eulerAngles.x = bend
                self.feet[i].eulerAngles.x = -angle - bend + lift*0.18
                self.arms[i].eulerAngles.x = sign*swing*0.26
                self.elbows[i].eulerAngles.x = -0.14 - 0.2*blend
            }
        }
        let settle = SCNAction.customAction(duration: 0.65) { [weak self] _, t in
            guard self?.movementID == moveID else { return }
            let f = sit ? min(1,Float(t)/0.65) : 0
            self?.hips.position.y = 0.87 + f * (height + 0.087 - 0.87)
            self?.pose(f,0)
        }
        stand.timingMode = .easeInEaseOut
        settle.timingMode = .easeInEaseOut
        func turn(_ angle: Float) -> SCNAction {
            let rotation = SCNAction.rotateTo(x: 0,y: CGFloat(angle),z: 0,duration: 0.52,usesShortestUnitArc: true)
            rotation.timingMode = .easeInEaseOut
            return rotation
        }
        let rise = SCNAction.move(to: start,duration: wasSitting ? 0.55 : 0.01)
        rise.timingMode = .easeInEaseOut
        let lower = SCNAction.move(to: target,duration: 0.65)
        lower.timingMode = .easeInEaseOut
        avatar.runAction(.sequence([.group([stand,rise]),
            turn(distance < 0.05 ? yaw : atan2(dx,dz)),
            .group([.move(to: approach,duration: duration),steps]),
            turn(yaw),.group([settle,lower])])) { [weak self] in
            DispatchQueue.main.async {
                guard let self = self, self.active, self.movementID == moveID else { return }
                self.route = nil
                if sit { self.sofa = mark; self.refreshStatus() }
                else { self.previousFloor = mark }
                self.busy = false
                self.talk.isEnabled = self.responseTask == nil
                self.seated = sit
                self.pose(sit ? 1 : 0,0)
                guard self.request == nil, self.responseTask == nil, !self.voice.isSpeaking else { return }
                if sit && !roaming && !self.automatic { self.say("I'm settled in. What are we watching?") }
                else { self.instruct() }
            }
        }
    }

    private let voicePicker = UIButton(type: .system)
    private var selectedVoice: AVSpeechSynthesisVoice?
    private let mouth = SCNNode()

    private func setupVoices() {
        let defaults = UserDefaults.standard
        let key = "realms.mira.voice"
        let available = AVSpeechSynthesisVoice.speechVoices().filter { candidate in
            if #available(iOS 17.0, *) {
                if candidate.voiceTraits.contains(.isPersonalVoice) || candidate.voiceTraits.contains(.isNoveltyVoice) {
                    return false
                }
            }
            return candidate.language.hasPrefix("en-") && candidate.gender == .female
        }
        func rank(_ candidate: AVSpeechSynthesisVoice) -> Int {
            var premium = false
            if #available(iOS 16.0, *) { premium = candidate.quality == .premium }
            return MiraVoice.rank(premium: premium, enhanced: candidate.quality == .enhanced,
                                  american: candidate.language == "en-US")
        }
        let choices = available.sorted { lhs, rhs in
            let a = rank(lhs), b = rank(rhs)
            return a == b ? lhs.identifier < rhs.identifier : a > b
        }
        selectedVoice = choices.first { $0.identifier == defaults.string(forKey: key) } ?? choices.first
        voicePicker.setTitle("Voice", for: .normal)
        voicePicker.showsMenuAsPrimaryAction = true
        voice.delegate = self
        let samples = choices.map { candidate -> UIAction in
            let level = ["Standard","Enhanced","Premium"][rank(candidate)/2]
            let title = "\(candidate.name) · \(candidate.language) · \(level)"
            return UIAction(title: title, state: selectedVoice?.identifier == candidate.identifier ? .on : .off) { [weak self] _ in
                guard let self = self, self.active, self.scanner == nil, !self.busy else { return }
                self.disableHands()
                self.stopListening()
                if self.responseTask != nil { self.clearChat() }
                self.talk.isEnabled = true
                self.selectedVoice = candidate
                defaults.set(candidate.identifier,forKey: key)
                self.setupVoices()
                self.say("Hey, it's Mira. How does this sound to you?")
            }
        }
        let help = UIAction(title: "About voice quality") { [weak self] _ in
            self?.hint.text = "For a smoother voice, download a Premium or Enhanced English voice in iPhone Accessibility settings, then reopen Mira."
        }
        voicePicker.menu = UIMenu(title: "Choose and hear Mira", children: samples + [help])
    }

    func say(_ line: String) {
        resumeAfter = clock + 1
        hint.text = "Mira • " + line
        voice.stopSpeaking(at: .immediate)
        let speech = AVSpeechUtterance(string: line)
        speech.voice = selectedVoice ?? AVSpeechSynthesisVoice(language: "en-US")
        let tone = personality.selectedSegmentIndex
        let question = line.hasSuffix("?")
        speech.rate = tone == 0 ? 0.46 : (tone == 1 ? 0.51 : 0.49)
        speech.pitchMultiplier = question ? 1.035 : (tone == 0 ? 0.98 : 1.0)
        voice.speak(speech)
    }

    @objc func listen() {
        if request != nil { finish(); return }
        if (!automatic && voice.isSpeaking) || responseTask != nil { return }
        guard floorY != nil else { hint.text = "Place Mira on the floor first."; return }
        guard recognizer?.supportsOnDeviceRecognition == true else {
            hint.text = "On-device English speech recognition is unavailable."
            return
        }
        let token = generation
        talk.isEnabled = false
        SFSpeechRecognizer.requestAuthorization { [weak self] status in
            DispatchQueue.main.async {
                guard let self = self, self.active, self.generation == token else { return }
                guard status == .authorized else {
                    self.disableHands()
                    self.hint.text = "Enable Speech Recognition in Settings to talk."
                    self.talk.isEnabled = true
                    return
                }
                AVAudioSession.sharedInstance().requestRecordPermission { [weak self] ok in
                    DispatchQueue.main.async {
                        guard let self = self, self.active, self.generation == token else { return }
                        self.talk.isEnabled = true
                        if ok {
                            if !self.automatic && UIApplication.shared.applicationState == .active { self.startListening() }
                        }
                        else { self.disableHands(); self.hint.text = "Enable Microphone in Settings to talk." }
                    }
                }
            }
        }
    }

    func startListening() {
        voice.stopSpeaking(at: .immediate)
        let audio = AVAudioSession.sharedInstance()
        do {
            try audio.setCategory(.playAndRecord, mode: .default, options: [.defaultToSpeaker])
            try audio.setActive(true)
            let input = engine.inputNode
            let format = input.outputFormat(forBus: 0)
            guard format.sampleRate > 0, format.channelCount > 0 else { throw NSError(domain: "Realms", code: 1) }
            let req = SFSpeechAudioBufferRecognitionRequest()
            req.requiresOnDeviceRecognition = true
            req.shouldReportPartialResults = true
            transcript = ""
            request = req
            input.installTap(onBus: 0, bufferSize: 1024, format: format) { buffer, _ in req.append(buffer) }
            try engine.start()
            visualHistory.removeAll()
            sampleView()
            let id = generation
            task = recognizer?.recognitionTask(with: req) { [weak self] result, error in
                DispatchQueue.main.async {
                    guard let self = self, self.generation == id else { return }
                    if let result = result {
                        self.partialTime = self.clock
                        self.transcript = result.bestTranscription.formattedString
                        self.hint.text = self.transcript
                    }
                    if error != nil || result?.isFinal == true { self.finish() }
                }
            }
            hint.text = automatic ? "Listening • Say “stop listening” to end" : "Listening for up to 10 seconds…"
            talk.setTitle("Done", for: .normal)
            DispatchQueue.main.asyncAfter(deadline: .now() + 10) { [weak self] in
                if self?.generation == id { self?.finish() }
            }
        } catch {
            disableHands()
            stopListening()
            hint.text = "Microphone unavailable. Try again."
        }
    }

    func stopListening() {
        transcript = ""
        visualEpoch += 1
        generation += 1
        if request != nil {
            engine.stop()
            engine.inputNode.removeTap(onBus: 0)
            request?.endAudio()
            request = nil
        }
        task?.cancel()
        task = nil
        talk.setTitle("Talk", for: .normal)
        try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
    }

    func finish() {
        let message = transcript.trimmingCharacters(in: .whitespacesAndNewlines)
        let words = message.lowercased()
        stopListening()
        transcript = ""
        if automatic {
            resumeAfter = clock + 0.85
            if words.isEmpty { hint.text = "Hands-free • Waiting"; return }
            quietUntil = clock + 120
            let normalized = words.split { !$0.isLetter }.joined(separator: " ")
            if ["stop listening","stop hands free","mira stop listening"].contains(normalized) {
                disableHands()
                return
            }
        }
        guard !words.isEmpty else { hint.text = "I missed that. Tap Talk to retry."; return }
        let command = words.split { !$0.isLetter }.filter { !["please","mira"].contains(String($0)) }.joined(separator: " ")
        if ["stop roaming","pause roaming","stop walking"].contains(command) {
            stopRoam()
            if command == "stop walking" { cancelMovement() }
            hint.text = "Roaming paused."
        } else if ["sit","sit down","take a seat","sit on the sofa","sit on the couch","can you sit down"].contains(command) {
            if seated { say("I'm already sitting.") }
            else if let spot = sofa { travel(to: spot) }
            else {
                mode.selectedSegmentIndex = 1
                say("Tap the front of a cushion. I'll remember it until you close or reset.")
            }
        } else if ["stand up","walk back","get up"].contains(command) {
            if seated, let spot = previousFloor {
                mode.selectedSegmentIndex = 0
                travel(to: spot)
            } else { say("I'm on my feet. Tap a clear floor spot.") }
        } else if ["walk","go for a walk","walk here"].contains(command) {
            mode.selectedSegmentIndex = 0
            say("Tap where you want me to walk.")
        } else { reply(message) }
        visualHistory.removeAll()
    }
}


extension RealmsCompanion: AVSpeechSynthesizerDelegate {
    func speechSynthesizer(_ synthesizer: AVSpeechSynthesizer, willSpeakRangeOfSpeechString range: NSRange,
                           utterance: AVSpeechUtterance) {
        let duration = min(0.16, 0.05 + Double(range.length) * 0.012)
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.active, self.voice.isSpeaking else { return }
            let syllable = SCNAction.customAction(duration: duration + 0.09) { node, elapsed in
                let t = min(1, Float(elapsed) / Float(duration + 0.09))
                node.scale.y = 1 + 1.5 * sin(.pi * t)
            }
            self.mouth.runAction(syllable, forKey: "speaking")
        }
    }
}

@available(iOS 17.0, *)
extension RealmsCompanion: RoomCaptureSessionDelegate {
    func captureSession(_ session: RoomCaptureSession, didUpdate room: CapturedRoom) {
        DispatchQueue.main.async { [weak self] in
            guard let self = self, self.scanner === session,
                  let floor = self.floorY, let frame = self.ar.session.currentFrame,
                  case .normal = frame.camera.trackingState else { return }
            let camera = frame.camera.transform
            var best: (Mark, Float, String, Float)?
            for item in room.objects {
                let label: String
                switch item.category {
                case .sofa: label = "Sofa"
                case .chair: label = "Chair"
                default: continue
                }
                let center = item.transform.columns.3
                let delta = SIMD2<Float>(camera.columns.3.x - center.x, camera.columns.3.z - center.z)
                let distance = simd_length(delta)
                guard distance > 0.6, distance < 5, abs(center.y - item.dimensions.y / 2 - floor) < 0.24 else { continue }
                let toward = delta / distance
                let facing = simd_dot(toward, SIMD2<Float>(camera.columns.2.x,camera.columns.2.z))
                guard facing > 0.77 else { continue }
                let axis = item.transform.columns.2
                var front = SIMD2<Float>(axis.x,axis.z)
                if simd_dot(front,toward) < 0 { front = -front }
                guard simd_dot(front,toward) > 0.72 else { continue }
                let inset = max(0,item.dimensions.z / 2 - 0.21)
                let point = SCNVector3(center.x + front.x * inset, floor, center.z + front.y * inset)
                // RoomPlan returns the whole furniture box, including its back.
                // Prefer the measured cushion surface, otherwise estimate seat height.
                var height: Float = label == "Sofa" ? 0.43 : 0.46
                for case let plane as ARPlaneAnchor in frame.anchors where plane.classification == .seat {
                    let p = plane.transform * SIMD4<Float>(plane.center.x,plane.center.y,plane.center.z,1)
                    if hypot(p.x - point.x,p.z - point.z) < 0.48 && (0.28...0.65).contains(p.y - floor) {
                        height = p.y - floor
                        break
                    }
                }
                let score = distance + 4 * (1 - facing)
                if score < (best?.1 ?? Float.infinity) {
                    best = (Mark(point: point,yaw: atan2(front.x,front.y),height: height),score,label,item.dimensions.x)
                }
            }
            guard let (seat,_,label,width) = best else { return }
            self.sofa = seat
            self.couch = label == "Sofa" ? (seat,width) : nil
            self.endScanIfNeeded()
            self.refreshStatus()
            self.hint.text = label == "Sofa" ? "Sofa detected. Enable Roam for visits." : "Chair detected. Say “sit down” to use it."
        }
    }
}

extension RealmsCompanion: PHPickerViewControllerDelegate {
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        guard let provider = results.first?.itemProvider else { return }
        let id = photoID
        hint.text = "Checking photo locally…"
        provider.loadObject(ofClass: UIImage.self) { [weak self] object, _ in
            var summary = "Photo unavailable"
            if let image = object as? UIImage, let ci = CIImage(image: image) {
                let animals = VNRecognizeAnimalsRequest()
                let people = VNDetectHumanRectanglesRequest()
                let scene = VNClassifyImageRequest()
                let orientations: [UIImage.Orientation:CGImagePropertyOrientation] = [.up:.up,.down:.down,.left:.left,.right:.right,.upMirrored:.upMirrored,.downMirrored:.downMirrored,.leftMirrored:.leftMirrored,.rightMirrored:.rightMirrored]
                do {
                    try VNImageRequestHandler(ciImage: ci,orientation: orientations[image.imageOrientation] ?? .up,options: [:]).perform([animals,people,scene])
                    var cues = (animals.results ?? []).compactMap { $0.labels.first }.filter { $0.confidence >= 0.65 }.map { $0.identifier }
                    if people.results?.contains(where: { $0.confidence > 0.65 }) == true { cues.append("person") }
                    cues += (scene.results ?? []).filter { $0.confidence > 0.45 }.prefix(3).map { $0.identifier }
                    summary = cues.isEmpty ? "Unclear" : cues.joined(separator: ", ")
                } catch { summary = "Analysis failed" }
            }
            let line = "Photo test. Possible matches: " + summary + ". A photo alone cannot confirm an empty seat."
            DispatchQueue.main.async {
                guard let self = self, self.active, self.photoID == id, self.request == nil, !self.automatic else { return }
                self.say(line)
            }
        }
    }
}

extension RealmsCompanion {
    func stopRoam() {
        if route != nil { cancelMovement() }
        nearPhone = nil
        roamID += 1
        roam.isSelected = false
        roam.setTitle("Roam off", for: .normal)
        nearSince = nil
    }

    @objc func toggleRoam() {
        if roam.isSelected { stopRoam(); hint.text = "Roaming paused."; return }
        guard scanner == nil, floorY != nil, ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) else {
            hint.text = "Roam needs LiDAR and a floor placement."
            return
        }
        roam.isSelected = true
        roam.setTitle("Pause roaming", for: .normal)
        nextWalk = clock + 5
        wander(roamID)
    }

    func wander(_ id: Int) {
        guard active, id == roamID, roam.isSelected else { return }
        defer {
            let interval = route == nil ? 1.0 : 0.18
            DispatchQueue.main.asyncAfter(deadline: .now() + interval) { [weak self] in self?.wander(id) }
        }
        if route == nil && (busy || responseTask != nil || voice.isSpeaking || !talk.isEnabled ||
                            !transcript.isEmpty || (request != nil && !automatic)) {
            nearSince = nil
            return
        }
        func blocked() {
            nearSince = nil
            if route != nil {
                cancelMovement()
                nextWalk = clock + 5
                if request == nil && responseTask == nil { hint.text = "Path unclear. Waiting for open floor." }
            }
        }
        guard UIApplication.shared.applicationState == .active, scanner == nil, presentedViewController == nil,
              let floor = floorY, let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState,
              clock - frame.timestamp < 0.55, let depth = frame.sceneDepth?.depthMap,
              CVPixelBufferGetPixelFormatType(depth) == kCVPixelFormatType_DepthFloat32 else { blocked(); return }
        let floors: [[SIMD2<Float>]] = frame.anchors.compactMap { anchor in
            guard let plane = anchor as? ARPlaneAnchor,
                  abs(plane.transform.columns.3.y - floor) < 0.10,
                  usableFloor(plane,drop: frame.camera.transform.columns.3.y - floor) else { return nil }
            return plane.geometry.boundaryVertices.map { v in
                let p = plane.transform * SIMD4<Float>(v.x,v.y,v.z,1)
                return SIMD2<Float>(p.x,p.z)
            }
        }
        guard !floors.isEmpty else { blocked(); return }
        let camera = frame.camera
        let eye = camera.transform.columns.3
        let phone = SIMD2<Float>(eye.x,eye.z)
        let origin = SIMD2<Float>(avatar.position.x,avatar.position.z)
        let inverse = camera.transform.inverse
        let k = camera.intrinsics
        let w = CVPixelBufferGetWidth(depth), h = CVPixelBufferGetHeight(depth)
        guard CVPixelBufferLockBaseAddress(depth,.readOnly) == kCVReturnSuccess else { blocked(); return }
        defer { CVPixelBufferUnlockBaseAddress(depth,.readOnly) }
        guard let data = CVPixelBufferGetBaseAddress(depth) else { blocked(); return }
        func visible(_ point: SIMD2<Float>, _ height: Float, _ surface: Bool) -> Bool {
            let local = inverse * SIMD4<Float>(point.x,floor + height,point.y,1)
            let z = -local.z
            guard z > 0.25 && z < 4.5 else { return false }
            let x = Int((k.columns.0.x * local.x / z + k.columns.2.x) * Float(w) / Float(camera.imageResolution.width))
            let y = Int((k.columns.2.y - k.columns.1.y * local.y / z) * Float(h) / Float(camera.imageResolution.height))
            guard x >= 0, y >= 0, x < w, y < h else { return false }
            let measured = data.assumingMemoryBound(to: Float.self)[y * CVPixelBufferGetBytesPerRow(depth)/4 + x]
            return measured.isFinite && (surface ? abs(measured-z) < 0.12 : measured > z + 0.025)
        }
        if let path = route {
            let p = avatar.presentation.position
            let projected = Self.project(SIMD2<Float>(p.x,p.z), onto: path.start, end: path.end)
            // Retain the approach direction when turning or sitting at the end.
            let start = simd_distance(projected,path.end) < 0.03 ? path.end + (path.start-path.end) * 0.08 : projected
            guard MiraRoute.clear(from: start,to: path.end,phone: phone,floors: floors,visible: visible) else {
                blocked(); return
            }
            let m = path.mark
            if m.height > 0 {
                let front = SIMD2<Float>(sin(m.yaw),cos(m.yaw))
                guard (0.6...1.42).contains(eye.y-floor),
                      MiraRoute.freeSeat(SIMD2<Float>(m.point.x,m.point.z),front: front,
                                         height: m.height,phone: phone,visible: visible) else { blocked(); return }
            }
            return
        }
        func clearPath(_ target: SIMD2<Float>) -> Bool {
            let start = seated ? origin + SIMD2<Float>(sin(avatar.eulerAngles.y),cos(avatar.eulerAngles.y)) * 0.36 : origin
            return MiraRoute.clear(from: start,to: target,phone: phone,floors: floors,visible: visible)
        }
        if seated && simd_distance(origin,phone) < 1.6 { return }
        if !seated, let (seat,width) = couch, width >= 1.25 {
            let middle = SIMD2<Float>(seat.point.x,seat.point.z)
            let front = SIMD2<Float>(sin(seat.yaw),cos(seat.yaw))
            let side = SIMD2<Float>(front.y,-front.x)
            let along = simd_dot(phone-middle,side)
            let across = simd_dot(phone-middle,front)
            if abs(along) < width/2 && abs(across) < 0.75 && (0.6...1.42).contains(eye.y-floor) {
                if nearSince == nil || simd_distance(nearPhone ?? phone,phone) > 0.24 {
                    nearSince = clock
                    nearPhone = phone
                }
                guard clock - (nearSince ?? clock) >= 5 else { return }
                for shift: Float in [0.66,-0.66,0.82,-0.82] {
                    guard abs(along + shift) < width/2 - 0.28 else { continue }
                    let candidate = middle + side * (along + shift)
                    let approach = candidate + front * 0.36
                    guard clearPath(approach) else { continue }
                    if MiraRoute.freeSeat(candidate,front: front,height: seat.height,phone: phone,visible: visible) {
                        nextWalk = clock + 75
                        travel(to: Mark(point: SCNVector3(candidate.x,floor,candidate.y),yaw: seat.yaw,height: seat.height),roaming: true)
                        return
                    }
                }
                return
            }
        }
        nearSince = nil
        guard clock >= nextWalk else { return }
        nextWalk = clock + 4
        for _ in 0..<16 {
            let angle = Float.random(in: 0...6.283)
            let p = origin + SIMD2<Float>(sin(angle),cos(angle)) * Float.random(in: 0.65...1.55)
            guard clearPath(p) else { continue }
            nextWalk = clock + Double.random(in: 16...38)
            travel(to: Mark(point: SCNVector3(p.x,floor,p.y),yaw: atan2(phone.x-p.x,phone.y-p.y),height: 0),roaming: true)
            return
        }
    }
}

// BEGIN REALMS ROUTE POLICY
// Deterministic geometry shared with the unsigned device preflight.
private enum MiraRoute {
    typealias Point = SIMD2<Float>

    static func contains(_ p: Point, in boundary: [Point]) -> Bool {
        guard boundary.count >= 3, var previous = boundary.last else { return false }
        var inside = false
        for next in boundary {
            if (next.y > p.y) != (previous.y > p.y) {
                let t = (p.y - previous.y) / (next.y - previous.y)
                if p.x < previous.x + t * (next.x - previous.x) { inside.toggle() }
            }
            previous = next
        }
        return inside
    }

    static func clear(from start: Point, to target: Point, phone: Point,
                      floors: [[Point]], visible: (Point,Float,Bool) -> Bool) -> Bool {
        let delta = target - start
        let length = simd_length(delta)
        guard length.isFinite, length < 6, !floors.isEmpty else { return false }
        let count = max(1,Int(ceil(length / 0.12)))
        let side = length > 0.01 ? Point(delta.y,-delta.x) / length : Point(1,0)
        for i in 0...count {
            let center = start + delta * (Float(i) / Float(count))
            guard simd_distance(center,phone) >= 0.48 else { return false }
            for offset: Float in [-0.16,0,0.16] {
                let p = center + side * offset
                guard floors.contains(where: { contains(p,in: $0) }),
                      visible(p,0,true), visible(p,0.32,false), visible(p,0.84,false) else { return false }
            }
        }
        return true
    }

    static func freeSeat(_ point: Point, front: Point, height: Float, phone: Point,
                         visible: (Point,Float,Bool) -> Bool) -> Bool {
        let side = Point(front.y,-front.x)
        let offset = abs(simd_dot(point - phone,side))
        guard (0.48...1.05).contains(offset), abs(simd_dot(point - phone,front)) < 0.75,
              (0.28...0.65).contains(height) else { return false }
        for lateral: Float in [-0.16,0,0.16] {
            for depth: Float in [-0.07,0.07] {
                let p = point + side * lateral + front * depth
                guard visible(p,height,true), visible(p,height + 0.14,false),
                      visible(p,height + 0.32,false) else { return false }
            }
        }
        return true
    }
}
// END REALMS ROUTE POLICY
