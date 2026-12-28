import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';

const source = readFileSync(new URL('../native/EarnlyRealms.swift', import.meta.url),'utf8');
const helper = source.match(/\/\/ BEGIN MIRA ACTIVITY([\s\S]*?)\/\/ END MIRA ACTIVITY/);
assert.ok(helper);

test('camera input uses frame timestamps and cancellation discards pending work',()=>{
  assert.match(source,/let time = frame\.timestamp/);
  assert.match(source,/guard self\.visualEpoch == epoch, self\.request != nil/);
  assert.match(source,/func toggleSight\(\)[\s\S]*?stopListening\(\)[\s\S]*?clearChat\(\)[\s\S]*?visualEpoch \+= 1/);
  assert.match(source,/func clearChat\(\)[\s\S]*?responseTask\?\.cancel\(\)/);
  assert.match(source,/func tick\([\s\S]*?clock >= quietUntil[\s\S]*?quietUntil = clock \+ 120/);
});

test('live gesture transitions, interruptions and consent gates', {skip:process.platform !== 'darwin' && 'Requires Mac Swift toolchain'},()=>{
  const suite = 'import Foundation\n' + helper[1] + `
let flat = "fingers extended", fist = "fingers curled"
let pinch = "thumb and index close together", apart = "thumb and index apart"
func see(_ labels: [String], enabled: Bool = true, tracking: Bool = true, delay: Double = 0.1, spacing: Double = 0.65) -> String {
    let frames = labels.enumerated().map { (Double($0.offset) * spacing, $0.element) }
    return MiraActivity.evidence(frames,now:Double(labels.count-1)*spacing + delay,enabled:enabled,tracking:tracking)
}
precondition(MiraActivity.posture([1.9,1.8,1.7,1.2]) == flat)
precondition(MiraActivity.posture([0.8,0.9,0.7,1.3]) == fist)
precondition(MiraActivity.posture([1.0,1.1,1.9,1.8]) == nil)
precondition(MiraActivity.posture([0.8,0.7,0.5]) == nil)
precondition(MiraActivity.posture([0.8,0.7,0.5,.nan]) == nil)
precondition(see([flat,flat,fist,fist]).contains("hand closed"))
precondition(see([fist,fist,"hand visible",flat,flat]).contains("hand opened"))
precondition(see([apart,apart,pinch,pinch]).contains("moved together"))
precondition(see([pinch,pinch,apart,apart]).contains("moved apart"))
precondition(see([flat,flat,"unclear",fist,fist]) == fist)
precondition(see([flat,flat,"table",fist,fist]) == fist)
precondition(see([flat,fist,fist]) == fist)
precondition(see([flat,flat,fist]) == "unclear")
precondition(see([flat,flat],enabled:false) == "off")
precondition(see([flat,flat],tracking:false) == "unclear")
precondition(see([flat,flat],delay:2.1) == "unclear")
precondition(see([flat,flat],spacing:0) == "unclear")
precondition(see([flat,flat],spacing:2.1) == "unclear")
precondition(see(["table, fingers curled","fingers curled, table"]) == "fingers curled, table")
print("19 Mira activity checks passed")
`;
  assert.match(execFileSync('xcrun',['swift','-'],{input:suite,encoding:'utf8'}),/19 Mira activity checks passed/);
});

test('camera controls and frame sampling share the same consent state',()=>{
  assert.match(source,/sight\.isHidden = inputMode\.sightTitle == nil/);
  assert.match(source,/guard active, inputMode\.observes, request != nil/);
  assert.match(source,/func disableHands\(\)[\s\S]*?inputMode = \.voice[\s\S]*?stopListening\(\)[\s\S]*?clearChat\(\)/);
  assert.match(source,/func resetRoom\(\)[\s\S]*?inputMode = \.voice/);
  assert.doesNotMatch(source,/sight\.isSelected/);
});

test('greetings, unavailable vision and hands-free topics', {skip:process.platform !== 'darwin' && 'Requires Mac Swift toolchain'},()=>{
  const suite = 'import Foundation\n' + helper[1] + `
precondition(!MiraInput.voice.observes && MiraInput.voice.sightTitle?.contains("off") == true)
precondition(MiraInput.talkWithVision.observes && MiraInput.talkWithVision.sightTitle?.contains("on") == true)
precondition(MiraInput.handsFree.observes && MiraInput.handsFree.sightTitle == nil)
precondition(MiraInput.handsFree.handsTitle.hasPrefix("Stop hands-free"))
for cue in ["off","unclear","texture","possible Dog in view"] {
    let prompt = MiraDialogue.prompt("Hello, Mira!", evidence: cue)
    precondition(prompt.contains("Greet") && !prompt.contains(cue))
}
precondition(MiraDialogue.prompt("Tell me a story", evidence: "off") == "Friend: Tell me a story")
precondition(MiraDialogue.prompt("What can you see?", evidence: "off").contains("turned off"))
precondition(MiraDialogue.prompt("What am I doing?", evidence: "unclear").contains("no clear current view"))
precondition(MiraDialogue.prompt("What changed?", evidence: "A hand opened.").contains("A hand opened."))
for cue in ["off","unclear","texture","indoor, textile, surface"] {
    precondition(MiraDialogue.topic(cue) == nil)
}
precondition(MiraDialogue.topic("texture, possible Dog in view") == "possible dog in view")
precondition(MiraDialogue.topic("fingers extended. A hand opened.") == "A hand opened.")
precondition(MiraVoice.rank(premium: true, enhanced: false, american: false) > MiraVoice.rank(premium: false, enhanced: true, american: true))
precondition(MiraVoice.rank(premium: false, enhanced: true, american: false) > MiraVoice.rank(premium: false, enhanced: false, american: true))
for height: Float in [0.32,0.41,0.46,0.54,0.60] {
    let hip = height + 0.087
    let reach = MiraPose.seatedReach(hipHeight: hip)
    precondition((0...0.4).contains(reach.lean) && (0...0.9).contains(reach.wrist))
    precondition((0.4...0.7).contains(reach.shoulder) && (0...1.2).contains(reach.elbow))
    let angle = MiraPose.seatedBend(hipHeight: hip)
    let sole = hip - 0.415*cos(angle) - 0.413 - 0.042
    precondition(angle.isFinite && abs(sole) < 0.001)
}
let low = MiraPose.seatedReach(hipHeight: 0.42)
let high = MiraPose.seatedReach(hipHeight: 0.62)
precondition(low.lean < high.lean && high.elbow < low.elbow && high.wrist < low.wrist)
print("Mira dialogue checks passed")
`;
  assert.match(execFileSync('xcrun',['swift','-'],{input:suite,encoding:'utf8'}),/Mira dialogue checks passed/);
});

test('portrait has bounded UVs, depth, stable brows and separate eyelid and jaw motion',
    {skip:process.platform !== 'darwin' && 'Requires Mac Swift toolchain'},()=>{
  const profile = source.match(/\/\/ BEGIN MIRA PORTRAIT([\s\S]*?)\/\/ END MIRA PORTRAIT/);
  assert.ok(profile);
  const suite = 'import Foundation\n' + profile[1] + `
func verifyPortrait() {
    let mid = MiraPortrait.columns / 2
    var lid: Float = 0, jaw: Float = 0
    for row in 0...MiraPortrait.rows {
        for column in 0...MiraPortrait.columns {
            let p = MiraPortrait.vertex(row,column)
            precondition((0...1).contains(p.u) && (0...1).contains(p.v))
            for q in [p.point,p.blink,p.speech] {
                precondition(q.x.isFinite && q.y.isFinite && q.z.isFinite)
            }
            if p.point.y > 0.17 { precondition(p.blink == p.point && p.speech == p.point) }
            lid = max(lid,p.point.y - p.blink.y)
            jaw = max(jaw,p.point.y - p.speech.y)
        }
    }
    let tip = MiraPortrait.vertex(59,mid)
    precondition(tip.u == 0.5 && tip.point.z > 0.118)
    precondition(MiraPortrait.vertex(59,0).point.z < 0.025)
    precondition(MiraPortrait.vertex(0,mid).v > MiraPortrait.vertex(152,mid).v)
    precondition(lid > 0.006 && jaw > 0.008)
}
verifyPortrait()
print("Mira portrait passed")
`;
  assert.match(execFileSync('xcrun',['swift','-'],{input:suite,encoding:'utf8'}),/Mira portrait passed/);
});

test('resting anchor ownership follows placement, walking, cancellation and reset',()=>{
  const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+a.length));
  assert.match(section('func holdPosition()', 'func configurePlacement()'),/clearAnchor\(\)[\s\S]*?ARAnchor\(name: "Mira", transform: avatar\.simdWorldTransform\)[\s\S]*?session\.add/);
  assert.match(section('func place(_', 'func cancelMovement()'),/floorY = ground[\s\S]*?holdPosition\(\)/);
  assert.match(section('func travel(to', 'private let voicePicker'),/clearAnchor\(\)[\s\S]*?avatar\.runAction[\s\S]*?movementID == moveID[\s\S]*?self\.holdPosition\(\)/);
  assert.match(section('func cancelMovement()', 'func project('),/avatar\.removeAllActions\(\)[\s\S]*?holdPosition\(\)/);
  for(const fn of ['func resetRoom()', 'func exitPreview()']){
    assert.match(section(fn,'\n    }'),/clearAnchor\(\)[\s\S]*?survey = MiraSurvey\(\)/);
  }
  const presence=section('func updatePresence()', 'var sofa: Mark?');
  assert.match(presence,/case \.normal[\s\S]*?avatar\.isHidden = true[\s\S]*?identifier == anchor\.identifier/);
  assert.doesNotMatch(presence,/avatar\.(position|simdPosition) = .*camera/);
  assert.match(source,/if !inputMode\.observes[\s\S]*?else if survey\.labels\.isEmpty/);
});

test('gaze remains bounded and room labels require repeated observations of the same object',
  {skip:process.platform !== 'darwin' && 'Requires Mac Swift toolchain'},()=>{
  const suite = 'import Foundation\n' + helper[1] + `
func gaze(_ x: Float, _ y: Float, _ z: Float, walking: Bool = false) -> SIMD3<Float> {
    MiraAttention.target(x:x,y:y,z:z,engaged:true,walking:walking,speaking:false,time:0)
}
precondition(gaze(0,0,2) == .zero)
precondition(gaze(1,0,2).y > 0 && gaze(-1,0,2).y < 0)
precondition(gaze(0,1,2).x < 0 && gaze(0,-1,2).x > 0)
precondition(gaze(1,0,-2) == .zero && gaze(1,0,1,walking:true) == .zero)
precondition(gaze(0,0,0) == .zero && gaze(.nan,0,1) == .zero)
let side = gaze(2,5,1)
precondition(abs(side.y) <= 0.95 && abs(side.x) <= 0.36)
let eased = MiraAttention.ease(.zero,toward:side,dt:1)
precondition(eased.y > 0 && eased.y < side.y)
private var survey = MiraSurvey()
let seat = UUID(), other = UUID(), tv = UUID()
survey.sample([seat:"chair"],at:0)
survey.sample([seat:"chair"],at:0.1)
precondition(survey.labels.isEmpty)
survey.sample([other:"chair",tv:"TV"],at:0.5)
precondition(survey.labels.isEmpty)
survey.sample([other:"sofa",tv:"TV"],at:0.9)
precondition(survey.description == "TV" && !survey.confirmed.contains(other))
survey.sample([other:"sofa"],at:1.2)
precondition(survey.labels == ["TV","sofa"] && survey.confirmed.contains(other))
survey.sample([other:"sofa"],at:5)
precondition(survey.confirmed.isEmpty)
survey = MiraSurvey()
precondition(survey.description.isEmpty)
print("Mira presence checks passed")
`;
  assert.match(execFileSync('xcrun',['swift','-'],{input:suite,encoding:'utf8'}),/Mira presence checks passed/);
});
