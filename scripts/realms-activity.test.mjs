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
