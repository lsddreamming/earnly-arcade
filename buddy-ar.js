// Packs the robot into a USDZ file on the phone itself, so iPhones and iPads can stand him in the real room
// with their built-in AR viewer. Nothing is uploaded. Layout follows the OpenUSD text format and USDZ zip rules.
import {Quaternion, Euler} from './arcade-three.module.min.js?v=buddy-1';

const FPS = 24, SECONDS = 6, FRAMES = FPS * SECONDS, SIZE = .27; // he ends up knee high
const n = v => { const s = (+v).toFixed(4).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
const three = v => `(${n(v[0])}, ${n(v[1])}, ${n(v[2])})`;
const turn = q => `(${[q.w, q.x, q.y, q.z].map(v => (+v).toFixed(5)).join(', ')})`;

/* One loop: he waves hello, looks around, then settles. Every value ends where it began. */
function pose(name, t) {
  const S = Math.sin, turnOf = Math.PI * 2 * t / SECONDS, bump = (from, to) => t <= from || t >= to ? 0 : S(Math.PI * (t - from) / (to - from)) ** 2;
  const hello = Math.min(1, bump(.2, 3) * 1.7), breath = 1 + S(turnOf * 3) * .012;
  switch (name) {
    case 'hips': return {scale:[1 / Math.sqrt(breath), breath, 1 / Math.sqrt(breath)]};
    case 'body': return {rotate:[0, 0, S(turnOf * 2) * .025]};
    case 'head': return {rotate:[-.05 * hello, .34 * bump(3, 4.6) - .34 * bump(4.4, 6), -.12 * hello + .1 * bump(3, 4.6)]};
    case 'armL': return {rotate:[0, 0, -.22 + S(turnOf * 2) * .04]};
    case 'armR': return {rotate:[-.5 * hello, 0, .22 + hello * (1.8 + S(t * Math.PI * 4) * .32)]};
    case 'ant': return {rotate:[0, 0, .16 * hello * S(t * Math.PI * 4) + S(turnOf * 2) * .06]};
  }
}

function meshText(mesh, material, id, pad) {
  const g = mesh.geometry, p = g.attributes.position, m = g.attributes.normal, uv = material === 'Face' && g.attributes.uv;
  const seen = new Map(), slot = [], points = [], normals = [], st = [];
  for (let i = 0; i < p.count; i++) {
    const a = three([p.getX(i), p.getY(i), p.getZ(i)]), b = `(${m.getX(i).toFixed(3)}, ${m.getY(i).toFixed(3)}, ${m.getZ(i).toFixed(3)})`, c = uv ? `(${n(uv.getX(i))}, ${n(uv.getY(i))})` : '', key = a + b + c;
    if (!seen.has(key)) { seen.set(key, points.length); points.push(a); normals.push(b); if (uv) st.push(c); }
    slot.push(seen.get(key));
  }
  const raw = g.index ? Array.from(g.index.array, i => slot[i]) : slot, faces = [];
  for (let i = 0; i < raw.length; i += 3) if (raw[i] !== raw[i + 1] && raw[i + 1] !== raw[i + 2] && raw[i] !== raw[i + 2]) faces.push(raw[i], raw[i + 1], raw[i + 2]);
  return `${pad}def Mesh "Shape${id}" (
${pad}    prepend apiSchemas = ["MaterialBindingAPI"]
${pad})
${pad}{
${pad}    uniform bool doubleSided = ${material === 'Face' ? 1 : 0}
${pad}    int[] faceVertexCounts = [${Array(faces.length / 3).fill(3).join(', ')}]
${pad}    int[] faceVertexIndices = [${faces.join(', ')}]
${pad}    rel material:binding = </Root/Materials/${material}>
${pad}    normal3f[] normals = [${normals.join(', ')}] (
${pad}        interpolation = "vertex"
${pad}    )
${pad}    point3f[] points = [${points.join(', ')}]
${uv ? `${pad}    texCoord2f[] primvars:st = [${st.join(', ')}] (
${pad}        interpolation = "vertex"
${pad}    )
` : ''}${pad}    uniform token subdivisionScheme = "none"
${pad}}
`;
}

function placeText(node, name, pad) {
  const q = new Quaternion(), e = new Euler(), rest = node.userData.rest || node;
  const spin = r => turn(q.setFromEuler(e.set(r[0], r[1], r[2])));
  let rotate = `quatf xformOp:orient = ${turn(node.quaternion)}`, scale = `float3 xformOp:scale = ${three(node.scale.toArray())}`;
  if (name) {
    const samples = Array.from({length:FRAMES / 2 + 1}, (_, i) => i * 2);
    const first = pose(name, 0);
    const list = make => samples.map(f => `${pad}    ${f}: ${make(pose(name, f / FPS))}`).join(',\n');
    rotate = first.rotate ? `quatf xformOp:orient.timeSamples = {\n${list(v => spin(v.rotate))}\n${pad}}` : 'quatf xformOp:orient = (1, 0, 0, 0)';
    scale = first.scale ? `float3 xformOp:scale.timeSamples = {\n${list(v => three(v.scale))}\n${pad}}` : 'float3 xformOp:scale = (1, 1, 1)';
  }
  return `${pad}${rotate}
${pad}${scale}
${pad}float3 xformOp:translate = ${three((rest.position || node.position).toArray())}
${pad}uniform token[] xformOpOrder = ["xformOp:translate", "xformOp:orient", "xformOp:scale"]
`;
}

const rgb = c => three([c.r, c.g, c.b]);
function materialText(name, m, face) {
  return `        def Material "${name}"
        {
            token outputs:surface.connect = </Root/Materials/${name}/Surface.outputs:surface>

            def Shader "Surface"
            {
                uniform token info:id = "UsdPreviewSurface"
                color3f inputs:diffuseColor = ${rgb(m.color)}
                color3f inputs:emissiveColor${face ? `.connect = </Root/Materials/${name}/Picture.outputs:rgb>` : ` = ${m.emissiveIntensity > 0 && m.emissive?.getHex() ? rgb(m.emissive) : '(0, 0, 0)'}`}
                float inputs:roughness = ${n(m.roughness ?? .5)}
                float inputs:metallic = ${n(m.metalness ?? 0)}
                float inputs:clearcoat = ${n(m.clearcoat ?? 0)}
                float inputs:clearcoatRoughness = ${n(m.clearcoatRoughness ?? 0)}
                float inputs:opacity = 1
                int inputs:useSpecularWorkflow = 0
                token outputs:surface
            }
${face ? `
            def Shader "Coordinates"
            {
                uniform token info:id = "UsdPrimvarReader_float2"
                string inputs:varname = "st"
                float2 inputs:fallback = (0, 0)
                float2 outputs:result
            }

            def Shader "Picture"
            {
                uniform token info:id = "UsdUVTexture"
                asset inputs:file = @textures/face.png@
                token inputs:sourceColorSpace = "sRGB"
                float2 inputs:st.connect = </Root/Materials/${name}/Coordinates.outputs:result>
                token inputs:wrapS = "clamp"
                token inputs:wrapT = "clamp"
                float3 outputs:rgb
            }
` : ''}        }
`;
}

export function buildUsda({root, moving, materials}) {
  let id = 0;
  const names = new Map(Object.entries(materials).map(([k, v]) => [v, k])), moves = new Map(Object.entries(moving).map(([k, v]) => [v, k]));
  const walk = (node, depth) => {
    const pad = ' '.repeat(depth * 4), inner = pad + '    ', mine = ++id;
    return `${pad}def Xform "Part${mine}"
${pad}{
${placeText(node, moves.get(node), inner)}${node.isMesh ? '\n' + meshText(node, names.get(node.material) || 'Face', mine, inner) : ''}${node.children.map(child => '\n' + walk(child, depth + 1)).join('')}${pad}}
`;
  };
  return `#usda 1.0
(
    customLayerData = {
        string creator = "Earnly Buddy"
    }
    autoPlay = true
    defaultPrim = "Root"
    endTimeCode = ${FRAMES}
    framesPerSecond = ${FPS}
    metersPerUnit = 1
    startTimeCode = 0
    timeCodesPerSecond = ${FPS}
    upAxis = "Y"
)

def Xform "Root" (
    kind = "component"
)
{
    token preliminary:anchoring:type = "plane"
    token preliminary:planeAnchoring:alignment = "horizontal"
    float3 xformOp:scale = (${SIZE}, ${SIZE}, ${SIZE})
    uniform token[] xformOpOrder = ["xformOp:scale"]

${root.children.map(child => walk(child, 1)).join('\n')}
    def Scope "Materials"
    {
${Object.entries(materials).map(([name, m]) => materialText(name, m, false)).join('\n')}
${materialText('Face', materials.Dark, true)}    }
}
`;
}

/* USDZ is a plain zip: nothing compressed, the scene first, and every file starting on a multiple of 64 bytes. */
const TABLE = Uint32Array.from({length:256}, (_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xEDB88320 ^ i >>> 1 : i >>> 1; return i >>> 0; });
const crc = bytes => { let c = ~0; for (const b of bytes) c = TABLE[(c ^ b) & 255] ^ c >>> 8; return ~c >>> 0; };
export function zip(files) {
  const parts = [], index = []; let at = 0;
  const push = bytes => { parts.push(bytes); at += bytes.length; };
  for (const [name, data] of files) {
    const label = new TextEncoder().encode(name), sum = crc(data), start = at;
    let extra = (64 - (at + 30 + label.length) % 64) % 64;
    if (extra && extra < 4) extra += 64;
    const head = (size, sign, more) => { const v = new DataView(new ArrayBuffer(size)); v.setUint32(0, sign, true); let o = 4; for (const [w, x] of more) { w === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += w; } return new Uint8Array(v.buffer); };
    const common = [[2, 0], [2, 0], [2, 0], [2, 33], [4, sum], [4, data.length], [4, data.length], [2, label.length]];
    push(head(30, 0x04034b50, [[2, 10], ...common, [2, extra]])); push(label);
    if (extra) { const pad = new Uint8Array(extra), v = new DataView(pad.buffer); v.setUint16(0, 0x3039, true); v.setUint16(2, extra - 4, true); push(pad); }
    push(data);
    index.push([head(46, 0x02014b50, [[2, 10], [2, 10], ...common, [2, 0], [2, 0], [2, 0], [2, 0], [4, 0], [4, start]]), label]);
  }
  const from = at;
  for (const [entry, label] of index) { push(entry); push(label); }
  const end = new DataView(new ArrayBuffer(22)), size = at - from;
  end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true); end.setUint32(12, size, true); end.setUint32(16, from, true);
  push(new Uint8Array(end.buffer));
  return new Blob(parts, {type:'model/vnd.usdz+zip'});
}

export function pack(robot) {
  const png = Uint8Array.from(atob(robot.face().toDataURL('image/png').split(',')[1]), c => c.charCodeAt(0));
  return zip([['model.usda', new TextEncoder().encode(buildUsda(robot))], ['textures/face.png', png]]);
}
export const canPlace = () => { try { return document.createElement('a').relList.supports('ar'); } catch { return false; } };

/* Must run straight from a tap. iPhones open their AR viewer only for a link that holds a picture. */
let old = '';
export function placeInRoom(robot) {
  if (old) URL.revokeObjectURL(old);
  old = URL.createObjectURL(pack(robot));
  const a = document.createElement('a');
  a.rel = 'ar'; a.href = old; a.download = 'robot.usdz';
  a.append(document.createElement('img'));
  a.click();
}
