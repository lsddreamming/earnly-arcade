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
    public let pluginMethods: [CAPPluginMethod] = ["companion", "removeSeat", "identify", "scanRoom", "open", "frame", "place", "saveMap", "close"].compactMap {
        CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise)
    }
    @objc func companion(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard Bundle.main.object(forInfoDictionaryKey: "NSMicrophoneUsageDescription") != nil,
                  Bundle.main.object(forInfoDictionaryKey: "NSSpeechRecognitionUsageDescription") != nil,
                  ARWorldTrackingConfiguration.isSupported, let parent = self.bridge?.viewController,
                  parent.presentedViewController == nil, self.cameraView == nil else {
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
    private var cameraView: ARSCNView?
    private var placement: ARAnchor?
    private var lastWallScan: TimeInterval = -1
    private var wallFinish: ARAnchor?
    private var seats = [UUID:ARAnchor]()
    private var floorPlacement: ARAnchor?
    private var candidate: ARPlaneAnchor?
    @objc func removeSeat(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let value=call.getString("id"),let id=UUID(uuidString:value),
                  let seat=self.seats.removeValue(forKey:id),let view=self.cameraView else {call.reject("Select a placed seat.");return}
            view.session.remove(anchor:seat);call.resolve()
        }
    }
    @objc func identify(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let view=self.cameraView,let frame=view.session.currentFrame,
                  let orientation=view.window?.windowScene?.interfaceOrientation else {call.reject("Camera is starting.");return}
            let touch=CGPoint(x:call.getDouble("x") ?? 0.5,y:call.getDouble("y") ?? 0.5)
            let p=touch.applying(frame.displayTransform(for:orientation,viewportSize:view.bounds.size).inverted())
            // Work in raw sensor coordinates; crop before applying image orientation.
            let image=CIImage(cvPixelBuffer:frame.capturedImage),bounds=image.extent
            let radius=min(bounds.width,bounds.height)*0.16
            let rect=CGRect(x:p.x*bounds.width-radius,y:(1-p.y)*bounds.height-radius,width:radius*2,height:radius*2).intersection(bounds)
            guard !rect.isEmpty else {call.reject("Tap an object inside the camera view.");return}
            let direction: CGImagePropertyOrientation
            switch orientation {case .portrait: direction = .right
            case .portraitUpsideDown: direction = .left
            case .landscapeLeft: direction = .up
            default: direction = .down}
            let crop=image.cropped(to:rect).oriented(direction)
            DispatchQueue.global(qos:.userInitiated).async {
                let request=VNClassifyImageRequest()
                do {
                    try VNImageRequestHandler(ciImage:crop,options:[:]).perform([request])
                    let suggestions=(request.results ?? []).filter{$0.confidence>=0.45}.prefix(3).map{$0.identifier.replacingOccurrences(of:"_",with:" ")}
                    call.resolve(["suggestions":suggestions])
                } catch {call.reject("Could not identify this object.")}
            }
        }
    }
    @objc func scanRoom(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard #available(iOS 16.0, *), RoomCaptureSession.isSupported,
                  let parent = self.bridge?.viewController, self.cameraView == nil, parent.presentedViewController == nil else {
                call.reject("Room recognition requires a LiDAR-capable iPhone."); return
            }
            AVCaptureDevice.requestAccess(for:.video) { allowed in
                DispatchQueue.main.async {
                    guard allowed else { call.reject("Allow Camera in Settings."); return }
                    let scanner = RealmsRecognitionController()
                    scanner.modalPresentationStyle = .fullScreen
                    scanner.finished = { items in call.resolve(["items":items]) }
                    parent.present(scanner,animated:true)
                }
            }
        }
    }
    private var mapURL: URL?
    private var previousBackground: UIColor?
    private var previousScrollBackground: UIColor?
    private var previousOpaque = true

    @objc func open(_ call: CAPPluginCall) {
        guard ARWorldTrackingConfiguration.isSupported else {
            call.reject("World tracking requires a supported physical iPhone."); return
        }
        AVCaptureDevice.requestAccess(for: .video) { allowed in
            DispatchQueue.main.async {
                guard allowed else { call.reject("Allow Camera in iPhone Settings to scan a wall."); return }
                guard self.cameraView == nil, let web = self.bridge?.webView, let parent = web.superview else {
                    call.reject("The camera view is unavailable."); return
                }
                let view = ARSCNView(frame: web.frame)
                view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                parent.insertSubview(view, belowSubview: web)
                self.previousOpaque = web.isOpaque
                self.previousBackground = web.backgroundColor
                self.previousScrollBackground = web.scrollView.backgroundColor
                web.isOpaque = false
                web.backgroundColor = .clear
                web.scrollView.backgroundColor = .clear
                let config = ARWorldTrackingConfiguration()
                config.planeDetection = [.horizontal, .vertical]
                config.isLightEstimationEnabled = true
                if ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) {
                    config.frameSemantics.insert(.sceneDepth)
                }
                if let value = call.getString("id"), let id = UUID(uuidString:value) {
                    let folder = FileManager.default.urls(for:.applicationSupportDirectory,in:.userDomainMask)[0]
                    try? FileManager.default.createDirectory(at:folder,withIntermediateDirectories:true)
                    let url = folder.appendingPathComponent("realm-" + id.uuidString + ".armap")
                    self.mapURL = url
                    if let data = try? Data(contentsOf:url),
                       let map = try? NSKeyedUnarchiver.unarchivedObject(ofClass:ARWorldMap.self,from:data) {
                        config.initialWorldMap = map
                        self.wallFinish=map.anchors.first(where:{ $0.name == "earnly-wall" })
                        for seat in map.anchors where seat.name == "earnly-seat" { self.seats[seat.identifier]=seat }
                        self.floorPlacement = map.anchors.first(where:{ $0.name == "earnly-floor" })
                        self.placement = map.anchors.first(where: { $0.name == "earnly-realm" })
                    }
                }
                self.lastWallScan = -1
                self.cameraView = view
                view.session.run(config)
                call.resolve(["restoring":self.placement != nil || self.floorPlacement != nil || self.wallFinish != nil || !self.seats.isEmpty, "hasDepth":config.frameSemantics.contains(.sceneDepth)])
            }
        }
    }
    private func numbers(_ m: simd_float4x4) -> [Double] {
        (0..<4).flatMap { column in (0..<4).map { row in Double(m[column][row]) } }
    }
    // Encode the current camera's optical-axis depth in centimetres, in viewport order.
    // Zero denotes an unavailable sample. The web renderer uses the same frame's projection.
    private func viewportDepth(_ f: ARFrame, _ orientation: UIInterfaceOrientation, _ size: CGSize) -> String? {
        guard let image = f.sceneDepth?.depthMap else { return nil }
        let inverse = f.displayTransform(for: orientation, viewportSize: size).inverted()
        let w = CVPixelBufferGetWidth(image), h = CVPixelBufferGetHeight(image)
        CVPixelBufferLockBaseAddress(image,.readOnly)
        defer { CVPixelBufferUnlockBaseAddress(image,.readOnly) }
        guard let base = CVPixelBufferGetBaseAddress(image) else { return nil }
        let stride = CVPixelBufferGetBytesPerRow(image)/MemoryLayout<Float>.size
        let pixels=base.assumingMemoryBound(to:Float.self)
        var out=[UInt8](repeating:0,count:96*96*2)
        for y in 0..<96 {
            for x in 0..<96 {
                let uv=CGPoint(x:(CGFloat(x)+0.5)/96,y:(CGFloat(y)+0.5)/96).applying(inverse)
                let v=pixels[max(0,min(h-1,Int(uv.y*CGFloat(h))))*stride+max(0,min(w-1,Int(uv.x*CGFloat(w))))]
                guard v.isFinite, v>0.1, v<30 else { continue }
                let cm=Int(v*100), offset=(y*96+x)*2
                out[offset]=UInt8(cm & 255);out[offset+1]=UInt8(cm >> 8)
            }
        }
        return Data(out).base64EncodedString()
    }
    @objc func frame(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let view = self.cameraView, let f = view.session.currentFrame,
                  let orientation = view.window?.windowScene?.interfaceOrientation else { call.resolve(["tracking":false]); return }
            let c = f.camera
            var result: JSObject = ["projection": self.numbers(c.projectionMatrix(for: orientation, viewportSize: view.bounds.size, zNear: 0.03, zFar: 50)),
                                    "view": self.numbers(c.viewMatrix(for: orientation)),
                                    "light": Double(f.lightEstimate?.ambientIntensity ?? 1000)]
            if let depth=self.viewportDepth(f,orientation,view.bounds.size) {result["depth"]=depth}
            if case .normal = c.trackingState, f.timestamp - self.lastWallScan >= 0.5 {
                self.lastWallScan = f.timestamp
                var walls = JSObject()
                for case let plane as ARPlaneAnchor in f.anchors {
                    let floor = plane.classification == .floor
                    let wall = plane.alignment == .vertical && (plane.classification == .wall || (plane.classification == .none && plane.extent.x > 0.8 && plane.extent.z > 0.7))
                    guard floor || wall else { continue }
                    let geometry = plane.geometry
                    let boundary: JSObject = ["kind": floor ? "floor" : "wall", "pose": self.numbers(plane.transform),
                        "vertices": geometry.vertices.flatMap { [Double($0.x), Double($0.y) + 0.003, Double($0.z)] },
                        "indices": geometry.triangleIndices.map { Int($0) }]
                    walls[plane.identifier.uuidString] = boundary
                }
                result["walls"] = walls
            }
            var seats = JSObject()
            for anchor in f.anchors {
                if self.seats[anchor.identifier] != nil { seats[anchor.identifier.uuidString]=self.numbers(anchor.transform) }
                if anchor.identifier == self.wallFinish?.identifier {result["wallAnchor"]=self.numbers(anchor.transform)}
            }
            result["seats"]=seats
            if let id = self.placement?.identifier, let a = f.anchors.first(where: { $0.identifier == id }) {
                result["anchor"] = self.numbers(a.transform)
            }
            if let id = self.floorPlacement?.identifier, let a = f.anchors.first(where: { $0.identifier == id }) { result["floorAnchor"] = self.numbers(a.transform) }
            if case .normal = c.trackingState { result["tracking"] = true } else { result["tracking"] = false }
            call.resolve(result)
        }
    }
    @objc func place(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let view = self.cameraView, let frame = view.session.currentFrame else { call.reject("Camera is starting."); return }
            guard case .normal = frame.camera.trackingState else {call.reject("Move slowly until tracking settles.");return}
            let p = CGPoint(x:view.bounds.width * CGFloat(call.getDouble("x") ?? 0.5),y:view.bounds.height * CGFloat(call.getDouble("y") ?? 0.5))
            if call.getString("surface") == "seat" {
                guard self.seats.count<12 else {call.reject("This room already has twelve seats.");return}
                guard let orientation=view.window?.windowScene?.interfaceOrientation,
                      let depth=frame.sceneDepth?.depthMap else {call.reject("Chair replacement requires LiDAR depth.");return}
                let uv=CGPoint(x:p.x/view.bounds.width,y:p.y/view.bounds.height).applying(frame.displayTransform(for:orientation,viewportSize:view.bounds.size).inverted())
                guard uv.x>=0,uv.x<1,uv.y>=0,uv.y<1 else {call.reject("Tap the seat cushion.");return}
                let w=CVPixelBufferGetWidth(depth),h=CVPixelBufferGetHeight(depth)
                CVPixelBufferLockBaseAddress(depth,.readOnly)
                defer {CVPixelBufferUnlockBaseAddress(depth,.readOnly)}
                guard let base=CVPixelBufferGetBaseAddress(depth) else {call.reject("Depth unavailable.");return}
                let z=base.assumingMemoryBound(to:Float.self)[Int(uv.y*CGFloat(h))*CVPixelBufferGetBytesPerRow(depth)/4+Int(uv.x*CGFloat(w))]
                guard z.isFinite,z>0.15,z<5 else {call.reject("Move closer to the seat.");return}
                let k=frame.camera.intrinsics, resolution=frame.camera.imageResolution
                let local=SIMD4<Float>((Float(uv.x*resolution.width)-k.columns.2.x)*z/k.columns.0.x,
                                       -(Float(uv.y*resolution.height)-k.columns.2.y)*z/k.columns.1.y,-z,1)
                let point=frame.camera.transform*local
                let forward=frame.camera.transform.columns.3-point
                guard simd_length(SIMD2<Float>(forward.x,forward.z))>0.05 else {call.reject("Face the front of the chair.");return}
                let n=simd_normalize(SIMD3<Float>(forward.x,0,forward.z))
                var transform=matrix_identity_float4x4
                transform.columns.0=SIMD4<Float>(simd_cross(SIMD3<Float>(0,1,0),n),0)
                transform.columns.2=SIMD4<Float>(n,0);transform.columns.3=point
                let seat=ARAnchor(name:"earnly-seat",transform:transform)
                self.seats[seat.identifier]=seat;view.session.add(anchor:seat);call.resolve(["id":seat.identifier.uuidString]);return
            }
            let horizontal = call.getString("surface") == "floor"
            if horizontal && call.getBool("confirm") == true {
                guard let plane = self.candidate, frame.anchors.contains(where:{$0.identifier == plane.identifier}) else {call.reject("Scan the floor again.");return}
                let anchor = ARAnchor(name:"earnly-floor",transform:plane.transform)
                if let old = self.floorPlacement { view.session.remove(anchor:old) }
                view.session.add(anchor:anchor);self.floorPlacement=anchor;self.candidate=nil;call.resolve();return
            }
            let alignment: ARRaycastQuery.TargetAlignment = horizontal ? .horizontal : .vertical
            var pose: simd_float4x4
            if let q = view.raycastQuery(from:p, allowing:.existingPlaneGeometry, alignment:alignment),
               let hit = view.session.raycast(q).first {
                if horizontal {
                    guard let plane = hit.anchor as? ARPlaneAnchor,
                          plane.classification == .floor || (plane.classification == .none && plane.transform.columns.3.y < frame.camera.transform.columns.3.y - 0.55)
                    else {call.reject("Aim at the floor and scan its edges.");return}
                    self.candidate=plane
                    let geometry=plane.geometry
                    let vertices=geometry.vertices.flatMap { [Double($0.x),Double($0.y)+0.004,Double($0.z)] }
                    call.resolve(["pose":self.numbers(plane.transform),"vertices":vertices,"indices":geometry.triangleIndices.map { Int($0) }]);return
                }
                if call.getString("surface") == "wallFinish", let plane=hit.anchor as? ARPlaneAnchor {
                    let geometry=plane.geometry
                    let anchor=ARAnchor(name:"earnly-wall",transform:plane.transform)
                    if let old=self.wallFinish {view.session.remove(anchor:old)}
                    self.wallFinish=anchor;view.session.add(anchor:anchor)
                    call.resolve(["vertices":geometry.vertices.flatMap { [Double($0.x),Double($0.y)+0.006,Double($0.z)] },
                                  "indices":geometry.triangleIndices.map {Int($0)}]);return
                }
                pose = hit.worldTransform
                if !horizontal {
                    // Build an upright wall basis with its front facing the viewer.
                    var n = SIMD3<Float>(pose.columns.1.x, 0, pose.columns.1.z)
                    guard simd_length(n) > 0.01 else { call.reject("Aim at a vertical wall."); return }
                    n = simd_normalize(n)
                    let delta = frame.camera.transform.columns.3 - pose.columns.3
                    if simd_dot(n, SIMD3<Float>(delta.x,delta.y,delta.z)) < 0 { n = -n }
                    let right = simd_cross(SIMD3<Float>(0,1,0), n)
                    pose.columns.0 = SIMD4<Float>(right,0)
                    pose.columns.1 = SIMD4<Float>(0,1,0,0)
                    pose.columns.2 = SIMD4<Float>(n,0)
                }
            } else if !horizontal && call.getBool("manual") == true {
                let c = frame.camera.transform
                pose = matrix_identity_float4x4
                let n = simd_normalize(SIMD3<Float>(sin(frame.camera.eulerAngles.y),0,cos(frame.camera.eulerAngles.y)))
                pose.columns.0 = SIMD4<Float>(simd_cross(SIMD3<Float>(0,1,0),n),0)
                pose.columns.2 = SIMD4<Float>(n,0)
                pose.columns.3 = c.columns.3 - c.columns.2 * 1.7
                pose.columns.3.w = 1
            } else { call.reject("Move slowly along the surface, then try again or choose manual placement."); return }
            if let old = self.placement { view.session.remove(anchor:old) }
            let anchor = ARAnchor(name:"earnly-realm",transform:pose)
            view.session.add(anchor:anchor)
            self.placement = anchor
            call.resolve()
        }
    }
    @objc func saveMap(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard let session = self.cameraView?.session, let url = self.mapURL else { call.reject("Place an item first."); return }
            let required=Set([self.placement,self.floorPlacement,self.wallFinish].compactMap{$0?.identifier}).union(self.seats.keys)
            session.getCurrentWorldMap { map, _ in
                guard let map = map, required.isSubset(of:Set(map.anchors.map{$0.identifier})) else {
                    call.reject("Scan more of the room, then save again."); return
                }
                do {
                    let data = try NSKeyedArchiver.archivedData(withRootObject:map,requiringSecureCoding:true)
                    try data.write(to:url,options:[.atomic,.completeFileProtection])
                    call.resolve()
                } catch { call.reject("Could not save this room map.") }
            }
        }
    }
    @objc func close(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            if let view = self.cameraView {
                view.session.pause()
                view.removeFromSuperview()
                self.cameraView = nil
                self.placement = nil
                self.floorPlacement=nil; self.candidate=nil;self.wallFinish=nil;self.seats.removeAll()
                self.mapURL = nil
                if let web = self.bridge?.webView {
                    web.isOpaque = self.previousOpaque
                    web.backgroundColor = self.previousBackground
                    web.scrollView.backgroundColor = self.previousScrollBackground
                }
            }
            call.resolve()
        }
    }
}

@available(iOS 16.0, *)
private final class RealmsRecognitionController: UIViewController, RoomCaptureSessionDelegate {
    let capture = RoomCaptureView(frame:.zero)
    let summary = UILabel()
    var items = [String:Int]()
    var finished: (([String:Int])->Void)?
    override func viewDidLoad(){
        super.viewDidLoad()
        capture.frame=view.bounds;capture.autoresizingMask=[.flexibleWidth,.flexibleHeight];view.addSubview(capture)
        capture.captureSession.delegate=self
        let done=UIButton(type:.system);done.setTitle("Finish room scan",for:.normal)
        done.addTarget(self,action:#selector(endScan),for:.touchUpInside)
        summary.text="Move slowly around walls and furniture.";summary.numberOfLines=3
        summary.textColor = .white;summary.textAlignment = .center
        let bar=UIStackView(arrangedSubviews:[summary,done]);bar.axis = .vertical;bar.backgroundColor = .black.withAlphaComponent(0.8)
        bar.translatesAutoresizingMaskIntoConstraints=false;view.addSubview(bar)
        NSLayoutConstraint.activate([bar.leadingAnchor.constraint(equalTo:view.leadingAnchor),bar.trailingAnchor.constraint(equalTo:view.trailingAnchor),bar.bottomAnchor.constraint(equalTo:view.safeAreaLayoutGuide.bottomAnchor)])
    }
    override func viewDidAppear(_ animated:Bool){super.viewDidAppear(animated);capture.captureSession.run(configuration:RoomCaptureSession.Configuration())}
    func captureSession(_ session:RoomCaptureSession,didUpdate room:CapturedRoom){
        var counts=["walls":room.walls.count,"doors":room.doors.count,"windows":room.windows.count]
        if #available(iOS 17.0, *) {counts["floors"]=room.floors.count}
        for object in room.objects {counts[String(describing:object.category),default:0]+=1}
        let result=counts.filter{$0.value>0}
        DispatchQueue.main.async {self.items=result;self.summary.text=result.keys.sorted().map{"\(result[$0] ?? 0) \($0)"}.joined(separator:" · ")}
    }
    @objc private func endScan(){capture.captureSession.stop();dismiss(animated:true){self.finished?(self.items)}}
}

import SceneKit
import Speech
import PhotosUI
#if canImport(FoundationModels)
import FoundationModels
#endif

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
    var automatic = false
    var autoID = 0
    var quietUntil: TimeInterval = 0
    var resumeAfter: TimeInterval = 0
    var lastScene = ""
    var partialTime: TimeInterval = 0
    var clock: TimeInterval { ProcessInfo.processInfo.systemUptime }

    @objc func toggleHands() {
        if automatic { disableHands(); return }
        guard active, floorY != nil, scanner == nil, !busy, talk.isEnabled, request == nil,
              aiReady, recognizer?.supportsOnDeviceRecognition == true else {
            hint.text = "Place Mira first. Hands-free needs local AI and English voice recognition."
            return
        }
        automatic = true
        autoID += 1
        hands.setTitle("Stop hands-free • Camera + mic enabled", for: .normal)
        sight.isSelected = true
        sight.isEnabled = false
        quietUntil = clock + 4
        lastScene = ""
        voice.stopSpeaking(at: .immediate)
        resumeAfter = clock + 0.9
        listen()
        tick(autoID)
    }

    func disableHands() {
        guard automatic else { return }
        automatic = false
        autoID += 1
        stopListening()
        clearChat()
        voice.stopSpeaking(at: .immediate)
        sight.isSelected = false
        sight.isEnabled = true
        hands.setTitle("Start hands-free • Auto camera + mic", for: .normal)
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
        guard !busy, clock >= quietUntil, visualHistory.count >= 3, let latest = visualHistory.last,
              clock - latest.0 < 1.8, latest.1 != "unclear", latest.1 != lastScene,
              visualHistory.suffix(3).allSatisfy({ $0.1 == latest.1 }) else { return }
        lastScene = latest.1
        quietUntil = clock + 120
        stopListening()
        reply("No one spoke. Start a conversation with one short, friendly question about a visible clue. Do not assume what the person is doing.")
    }

    let sight = UIButton(type: .system)
    var visualHistory = [(TimeInterval, String)]()
    var visualBusy = false
    var visualEpoch = 0

    @objc func toggleSight() {
        guard request == nil, talk.isEnabled else { return }
        clearChat()
        visualEpoch += 1
        visualHistory.removeAll()
        sight.isSelected.toggle()
        hint.text = sight.isSelected ? "Aim the rear camera at your hands while you talk. Analysis stays on this phone." : "Vision off. Chat cleared."
    }

    func sampleView() {
        guard sight.isSelected, !visualBusy, request != nil,
              let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState,
              let direction = view.window?.windowScene?.interfaceOrientation else { return }
        let orientation: CGImagePropertyOrientation
        switch direction {
        case .landscapeLeft: orientation = .up
        case .landscapeRight: orientation = .down
        case .portraitUpsideDown: orientation = .left
        default: orientation = .right
        }
        let buffer = frame.capturedImage
        let epoch = visualEpoch
        let time = ProcessInfo.processInfo.systemUptime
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
                        let gap = hypot(thumb.x - tip.x,thumb.y - tip.y) / scale
                        cues.append(gap < 0.28 ? "thumb and index close together" : gap > 0.8 ? "thumb and index apart" : "hand visible")
                    }
                }
                if let animal = pets.results?.compactMap({ $0.labels.first }).first(where: { $0.confidence >= 0.75 }) {
                    cues = ["possible " + animal.identifier + " in view"]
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

    func reply(_ message: String) {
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
            Rear-camera observations are uncertain labels and hand cues in chronological order.
            For visual questions describe only current evidence, including any gesture change.
            Never assume whose hand it is, infer intent or invent actions or objects.
            If unclear or off say so and ask for a better view. Older observations are not current.
            Movement is handled by the app.
            """)
            conversation = session
            let now = ProcessInfo.processInfo.systemUptime
            let recent = visualHistory.filter { now - $0.0 < 5 }
            let usable = now - (recent.last?.0 ?? -100) < 2 && recent.last?.1 != "unclear"
            let context = !sight.isSelected ? "off" : usable ? recent.map { $0.1 }.joined(separator: " then ") : "unclear"
            let posture = busy ? "moving" : (seated ? "seated" : "standing")
            let prompt = "Camera observations: " + context + ". Avatar is " + posture + ". User says: " + message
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
        sight.setTitle("Camera observations OFF • Tap to enable during Talk", for: .normal)
        sight.setTitle("Camera observations ON during Talk • Tap to disable", for: .selected)
        sight.titleLabel?.font = .systemFont(ofSize: 12)
        sight.backgroundColor = .systemBackground
        sight.addTarget(self, action: #selector(toggleSight), for: .touchUpInside)
        hands.setTitle("Start hands-free • Auto camera + mic", for: .normal)
        hands.backgroundColor = .systemBackground
        hands.addTarget(self, action: #selector(toggleHands), for: .touchUpInside)
        let photo = UIButton(type: .system)
        photo.setTitle("Test photo", for: .normal)
        photo.addTarget(self, action: #selector(testPhoto), for: .touchUpInside)
        roam.setTitle("Roam off", for: .normal)
        roam.addTarget(self, action: #selector(toggleRoam), for: .touchUpInside)
        let options = UIStackView(arrangedSubviews: [roam,photo])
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
        NotificationCenter.default.addObserver(self, selector: #selector(exitPreview), name: UIApplication.didEnterBackgroundNotification, object: nil)
    }

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        active = true
        NotificationCenter.default.addObserver(self, selector: #selector(interrupted), name: UIApplication.willResignActiveNotification, object: nil)
        startTracking()
    }

    @objc func interrupted() {
        stopRoam()
        if automatic && (request != nil || talk.isEnabled || responseTask != nil) { disableHands() }
    }

    let roam = UIButton(type: .system)
    var roamID = 0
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
        guard !busy else { hint.text = "Wait until Mira stops."; return }
        photoID += 1
        stopRoam()
        couch = nil
        disableHands()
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
        photoID += 1
        stopRoam()
        couch = nil
        disableHands()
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
        if scanner != nil { endScanIfNeeded(); instruct(); return }
        guard #available(iOS 17.0, *), RoomCaptureSession.isSupported else {
            hint.text = "Automatic scanning needs a LiDAR iPhone. Use Sofa to place manually."
            return
        }
        guard floorY != nil, !seated, !busy, talk.isEnabled, request == nil else {
            hint.text = "Place Mira standing on the floor and finish talking before scanning."
            return
        }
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

    func buildBody() {
        func shape(_ parent: SCNNode, _ x: Float, _ y: Float, _ z: Float, _ w: Float, _ h: Float, _ d: Float) {
            let mesh = SCNSphere(radius: 1)
            mesh.segmentCount = 24
            let m = SCNMaterial()
            m.lightingModel = .constant
            m.diffuse.contents = UIColor(red: 0.05, green: 0.53, blue: 1, alpha: 1)
            m.transparency = 0.64
            m.shaderModifiers = [.surface: """
            float rim = pow(1.0 - abs(dot(normalize(_surface.normal), normalize(_surface.view))), 2.0);
            _surface.diffuse.rgb += float3(0.42,0.55,0.6) * rim;
            """]
            mesh.materials = [m]
            let node = SCNNode(geometry: mesh)
            node.scale = SCNVector3(w,h,d)
            node.position = SCNVector3(x,y,z)
            parent.addChildNode(node)
        }
        avatar.addChildNode(hips)
        hips.addChildNode(torso)
        shape(hips,0,0,0,0.175,0.127,0.115)
        shape(torso,0,0.19,0,0.135,0.23,0.1)
        shape(torso,0,0.37,0,0.184,0.185,0.115)
        shape(torso,0,0.55,0,0.057,0.106,0.06)
        shape(torso,0,0.695,0.01,0.101,0.142,0.11)
        shape(torso,0,0.715,-0.055,0.115,0.15,0.094)
        shape(torso,0,0.575,-0.124,0.07,0.174,0.057)
        for side: Float in [-1,1] {
            let thigh = SCNNode(), knee = SCNNode(), arm = SCNNode()
            hips.addChildNode(thigh)
            thigh.position.x = side * 0.087
            thigh.addChildNode(knee)
            knee.position.y = -0.415
            torso.addChildNode(arm)
            arm.position = SCNVector3(side * 0.19,0.454,0)
            arm.eulerAngles.z = side * 0.085
            shape(thigh,0,-0.18,0,0.083,0.257,0.09)
            shape(knee,0,-0.19,0,0.056,0.235,0.061)
            shape(knee,0,-0.413,0.052,0.054,0.042,0.122)
            shape(arm,0,-0.134,0,0.057,0.192,0.061)
            shape(arm,0,-0.412,0.02,0.043,0.175,0.045)
            shape(arm,0,-0.596,0.038,0.04,0.079,0.03)
            thighs.append(thigh); knees.append(knee); arms.append(arm)
        }
        let inhale = SCNAction.scale(by: 1.012, duration: 2)
        torso.runAction(.repeatForever(.sequence([inhale, inhale.reversed()])))
    }

    @objc func instruct() {
        hint.text = mode.selectedSegmentIndex == 1 ? "Face the sofa and tap near the front of a cushion." : "Tap a clear spot on the same floor."
    }

    func pose(_ sit: Float, _ stride: Float) {
        for i in 0...1 {
            let swing = i == 0 ? stride : -stride
            thighs[i].eulerAngles.x = -1.57 * sit + swing
            knees[i].eulerAngles.x = 1.57 * sit + max(0,swing) * 0.52
            arms[i].eulerAngles.x = -0.64 * sit - swing * 0.75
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
                  plane.classification == .floor || (plane.classification == .none && cam.y - p.y > 0.55) else {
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

    func travel(to mark: Mark) {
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
        if sit { sofa = mark; refreshStatus() } else { previousFloor = mark }
        let cycles = max(1,Int((distance / 1.1).rounded()))
        let duration = Double(max(0.12,distance / 0.95))
        let startHeight = hips.position.y
        let wasSitting = seated
        busy = true
        talk.isEnabled = automatic
        let stand = SCNAction.customAction(duration: wasSitting ? 0.55 : 0.01) { [weak self] _, t in
            let f = wasSitting ? max(0,1 - Float(t)/0.55) : 0
            self?.hips.position.y = 0.87 + f * (startHeight - 0.87)
            self?.pose(f,0)
        }
        let steps = SCNAction.customAction(duration: duration) { [weak self] _, t in
            let phase = Float(t) / Float(duration) * Float(cycles) * 2 * Float.pi
            self?.pose(0, min(0.48,distance) * sin(phase))
            self?.hips.position.y = 0.87 + 0.023 * abs(sin(phase))
        }
        let settle = SCNAction.customAction(duration: 0.65) { [weak self] _, t in
            let f = sit ? min(1,Float(t)/0.65) : 0
            self?.hips.position.y = 0.87 + f * (height + 0.095 - 0.87)
            self?.pose(f,0)
        }
        let rise = SCNAction.move(to: start,duration: wasSitting ? 0.55 : 0.01)
        rise.timingMode = .easeInEaseOut
        let lower = SCNAction.move(to: target,duration: 0.65)
        lower.timingMode = .easeInEaseOut
        avatar.runAction(.sequence([.group([stand,rise]),
            .rotateTo(x: 0,y: CGFloat(distance < 0.05 ? yaw : atan2(dx,dz)),z: 0,duration: 0.3,usesShortestUnitArc: true),
            .group([.move(to: approach,duration: duration),steps]),
            .rotateTo(x: 0,y: CGFloat(yaw),z: 0,duration: 0.35,usesShortestUnitArc: true),.group([settle,lower])])) { [weak self] in
            DispatchQueue.main.async {
                guard let self = self, self.active else { return }
                self.busy = false
                self.talk.isEnabled = self.responseTask == nil
                self.seated = sit
                self.pose(sit ? 1 : 0,0)
                guard self.request == nil, self.responseTask == nil, !self.voice.isSpeaking else { return }
                if sit && !self.automatic { self.say("I'm settled in. What are we watching?") }
                else { self.instruct() }
            }
        }
    }

    func say(_ line: String) {
        resumeAfter = clock + 1
        hint.text = "Mira • " + line
        voice.stopSpeaking(at: .immediate)
        let speech = AVSpeechUtterance(string: line)
        speech.voice = AVSpeechSynthesisVoice(language: "en-US")
        speech.rate = personality.selectedSegmentIndex == 0 ? 0.45 : 0.51
        voice.speak(speech)
    }

    @objc func listen() {
        if request != nil { finish(); return }
        if automatic && (voice.isSpeaking || responseTask != nil) { return }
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
                        if ok { if !self.automatic { self.startListening() } }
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
        let words = transcript.lowercased()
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
        if ["sit","sit down","take a seat","sit on the sofa","sit on the couch","can you sit down"].contains(command) {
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
        } else { reply(words) }
        visualHistory.removeAll()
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
            self.hint.text = label + " detected. Turn on Roam for automatic sofa visits."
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
        roamID += 1
        roam.isSelected = false
        roam.setTitle("Roam off", for: .normal)
        nearSince = nil
    }

    @objc func toggleRoam() {
        if roam.isSelected { stopRoam(); return }
        guard floorY != nil, ARWorldTrackingConfiguration.supportsFrameSemantics(.sceneDepth) else {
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
        DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [weak self] in self?.wander(id) }
        guard !busy, scanner == nil, presentedViewController == nil, responseTask == nil,
              !voice.isSpeaking, talk.isEnabled, transcript.isEmpty, request == nil || automatic,
              let floor = floorY, let frame = ar.session.currentFrame, case .normal = frame.camera.trackingState,
              let depth = frame.sceneDepth?.depthMap else { nearSince = nil; return }
        let camera = frame.camera
        let eye = camera.transform.columns.3
        let phone = SIMD2<Float>(eye.x,eye.z)
        let origin = SIMD2<Float>(avatar.position.x,avatar.position.z)
        let inverse = camera.transform.inverse
        let k = camera.intrinsics
        let w = CVPixelBufferGetWidth(depth), h = CVPixelBufferGetHeight(depth)
        guard CVPixelBufferLockBaseAddress(depth,.readOnly) == kCVReturnSuccess else { return }
        defer { CVPixelBufferUnlockBaseAddress(depth,.readOnly) }
        guard let data = CVPixelBufferGetBaseAddress(depth) else { return }
        func visible(_ point: SIMD2<Float>, _ height: Float, surface: Bool) -> Bool {
            let local = inverse * SIMD4<Float>(point.x,floor + height,point.y,1)
            let z = -local.z
            guard z > 0.25 && z < 4.5 else { return false }
            let x = Int((k.columns.0.x * local.x / z + k.columns.2.x) * Float(w) / Float(camera.imageResolution.width))
            let y = Int((k.columns.2.y - k.columns.1.y * local.y / z) * Float(h) / Float(camera.imageResolution.height))
            guard x >= 0, y >= 0, x < w, y < h else { return false }
            let measured = data.assumingMemoryBound(to: Float.self)[y * CVPixelBufferGetBytesPerRow(depth)/4 + x]
            return measured.isFinite && (surface ? abs(measured-z) < 0.12 : measured > z + 0.025)
        }
        func clearPath(_ target: SIMD2<Float>) -> Bool {
            let start = seated ? origin + SIMD2<Float>(sin(avatar.eulerAngles.y),cos(avatar.eulerAngles.y)) * 0.36 : origin
            let delta = target - start
            let count = max(1,Int(ceil(simd_length(delta)/0.12)))
            let side = SIMD2<Float>(delta.y,-delta.x) / max(0.01,simd_length(delta))
            for i in 1...count {
                let center = start + delta * (Float(i)/Float(count))
                if simd_distance(center,phone) < 0.48 { return false }
                for offset: Float in [-0.13,0,0.13] {
                    let p = center + side * offset
                    if !visible(p,0,surface:true) || !visible(p,0.32,surface:false) { return false }
                }
            }
            return true
        }
        if seated && simd_distance(origin,phone) < 1.6 { return }
        if !seated, let (seat,width) = couch, width >= 1.25 {
            let middle = SIMD2<Float>(seat.point.x,seat.point.z)
            let front = SIMD2<Float>(sin(seat.yaw),cos(seat.yaw))
            let side = SIMD2<Float>(front.y,-front.x)
            let along = simd_dot(phone-middle,side)
            let across = simd_dot(phone-middle,front)
            if abs(along) < width/2 && abs(across) < 0.75 && (0.6...1.42).contains(eye.y-floor) {
                if nearSince == nil { nearSince = clock }
                guard clock - (nearSince ?? clock) >= 5 else { return }
                for shift: Float in [0.66,-0.66,0.82,-0.82] {
                    guard abs(along + shift) < width/2 - 0.28 else { continue }
                    let candidate = middle + side * (along + shift)
                    let approach = candidate + front * 0.36
                    guard clearPath(approach) else { continue }
                    let free = [Float(-0.16),0,0.16].allSatisfy { offset in
                        let p = candidate + side * offset
                        return visible(p,seat.height,surface:true) && visible(p,seat.height + 0.14,surface:false) && visible(p,seat.height + 0.32,surface:false)
                    }
                    if free {
                        nextWalk = clock + 75
                        travel(to: Mark(point: SCNVector3(candidate.x,floor,candidate.y),yaw: seat.yaw,height: seat.height))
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
            travel(to: Mark(point: SCNVector3(p.x,floor,p.y),yaw: atan2(phone.x-p.x,phone.y-p.y),height: 0))
            return
        }
    }
}
