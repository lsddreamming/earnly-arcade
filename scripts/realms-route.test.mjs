// Exercise the same geometry used by the AR scene, with controlled depth samples.
// The companion's hardware-independent helper is compiled directly from source.
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {test} from 'node:test';

const source = readFileSync(new URL('../native/EarnlyRealms.swift',import.meta.url),'utf8');
const policy = source.match(/\/\/ BEGIN REALMS ROUTE POLICY([\s\S]*?)\/\/ END REALMS ROUTE POLICY/);
assert.ok(policy,'missing Mira route policy');

test('autonomous walk and sofa routes use the live monitor and invalidate cancelled arrivals',()=>{
  assert.equal(source.match(/roaming: true\)/g)?.length,2);
  assert.match(source,/if let path = route \{[\s\S]*?MiraRoute\.clear[\s\S]*?MiraRoute\.freeSeat/);
  assert.match(source,/func stopRoam\(\) \{\s*if route != nil \{ cancelMovement\(\) \}/);
  assert.match(source,/func resetRoom\(\) \{\s*cancelMovement\(\)/);
  assert.match(source,/func cancelMovement\(\)[\s\S]*?movementID \+= 1[\s\S]*?avatar\.removeAllActions\(\)/);
  assert.match(source,/self\.active, self\.movementID == moveID else/);
});

test('Mira route depth and mapped-floor scenarios', {skip: process.platform !== 'darwin' && 'Requires Apple simd and Xcode'},()=>{
  const suite = 'import Foundation\nimport simd\n' + policy[1] + `
typealias P = SIMD2<Float>
let square: [P] = [P(-1,-1),P(1,-1),P(1,1),P(-1,1)]
let open: (P,Float,Bool) -> Bool = { _,_,_ in true }
func walk(_ target: P = P(0.7,0), phone: P = P(0,2), floors: [[P]] = [square],
          depth: (P,Float,Bool) -> Bool = open) -> Bool {
    MiraRoute.clear(from: P(-0.7,0),to: target,phone: phone,floors: floors,visible: depth)
}
precondition(walk())
precondition(walk(floors:[Array(square.reversed())]))
precondition(!walk(floors:[]))
precondition(!walk(floors:[[P(0,0),P(1,1)]]))
precondition(!walk(P(1.2,0)))
precondition(!walk(phone: P(0,0.25)))
precondition(!walk(P(Float.nan,0)))
precondition(!walk(depth: { point,_,surface in !(surface && abs(point.x) < 0.07) }))
precondition(!walk(depth: { point,h,_ in !(point.y > 0.1 && h > 0.7) }))
precondition(!walk(depth: { point,h,_ in !(abs(point.x) < 0.1 && h > 0.2 && h < 0.4) }))
let notched: [P] = [P(-1,-1),P(1,-1),P(1,1),P(0.1,1),P(0.1,-0.2),P(-0.1,-0.2),P(-0.1,1),P(-1,1)]
precondition(!walk(floors:[notched]))
func seat(_ phone: P, _ height: Float = 0.43, depth: (P,Float,Bool) -> Bool = open) -> Bool {
    MiraRoute.freeSeat(P(0,0),front:P(0,1),height:height,phone:phone,visible:depth)
}
precondition(seat(P(0.7,0)))
precondition(seat(P(-0.7,0)))
precondition(!seat(P(0.1,0)))
precondition(!seat(P(0.7,1)))
precondition(!seat(P(0.7,0),0.9))
precondition(!seat(P(0.7,0),depth: { _,_,surface in !surface }))
precondition(!seat(P(0.7,0),depth: { p,_,surface in surface || p.x < 0.1 || p.y > 0 }))
print("18 Mira geometry checks passed")
`;
  const result = execFileSync('xcrun',['swift','-'],{input:suite,encoding:'utf8'});
  assert.match(result,/18 Mira geometry checks passed/);
});
