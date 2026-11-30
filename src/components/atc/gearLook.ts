import * as THREE from 'three'

/* Rubber tyres for the textured fleet. Each fleet model is one mesh family painted from one livery sheet, and most sheets
   paint the wheels a light grey, so tyres read as plastic. The landing gear is its own node ("gear"): its materials get a
   copy that turns the LOW, GREY parts of the gear (the tyres, and the bogie just above them) into dark matte rubber, and
   leaves the struts, the bright hubs and anything coloured as painted. Works on any loader: call it once the livery
   textures are on, with the model's own root (the glTF scene, metres, y up). Idempotent. */

const VERT_HEAD = 'uniform mat4 uGearRel;\nvarying float vGearY;\n'
const FRAG_HEAD = 'uniform float uGearMin, uGearZone, uGearK;\nvarying float vGearY;\n'
const FRAG_TINT = `#include <map_fragment>
float gearLum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
float gearSat = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)) - min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b));
float gearZoneW = (1.0 - smoothstep(uGearMin + uGearZone * 0.85, uGearMin + uGearZone * 1.05, vGearY)) * (1.0 - smoothstep(0.12, 0.26, gearSat));
float gearRub = gearZoneW * (1.0 - smoothstep(0.42, 0.62, gearLum));
// a curve, not a cut-off: dark grey (tyre) goes near black, mid grey (hub) stays visibly lighter, light grey (strut) barely moves
diffuseColor.rgb = mix(diffuseColor.rgb, pow(diffuseColor.rgb, vec3(2.4)) * 1.25, gearZoneW * uGearK);`

// strength 0.65 ("level 4", chosen 2026-11-26); ?tyres=<0..1> overrides it for comparisons, ?tyres=0 turns it off
const STRENGTH = 0.65
const K = () => { const q = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('tyres'); if (q == null || q === '') return STRENGTH; const k = Number(q); return Number.isFinite(k) ? Math.min(1, Math.max(0, k)) : STRENGTH }

export function rubberGear(root: THREE.Object3D): void {
  const k = K(); if (!k) return
  const gear = root.getObjectByName('gear'); if (!gear || gear.userData.rubber) return
  gear.userData.rubber = true
  root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert()
  const box = new THREE.Box3(), v = new THREE.Vector3()
  // the lowest point of the gear, in the root's frame
  let minY = Infinity
  gear.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.geometry?.attributes?.position) return
    const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), pos = m.geometry.attributes.position
    for (let i = 0; i < pos.count; i += Math.max(1, Math.floor(pos.count / 4000))) { v.fromBufferAttribute(pos, i).applyMatrix4(rel); if (v.y < minY) minY = v.y }
  })
  if (!Number.isFinite(minY)) return
  // tyre height from the airframe's length: about 0.9 m on a 737, 1.4 m on a 777 / A380
  box.setFromObject(root); box.applyMatrix4(inv)
  const size = box.getSize(new THREE.Vector3()), L = Math.max(size.x, size.z)
  const zone = Math.min(1.5, Math.max(0.7, 0.017 * L + 0.2))
  gear.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return
    const rel = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)
    const one = (src: THREE.Material) => {
      const mat = src.clone() as THREE.MeshStandardMaterial
      const prev = src.onBeforeCompile, prevKey = src.customProgramCacheKey?.() ?? ''
      mat.onBeforeCompile = (sh, r) => {
        prev?.call(src, sh, r)
        sh.uniforms.uGearRel = { value: rel }; sh.uniforms.uGearMin = { value: minY }; sh.uniforms.uGearZone = { value: zone }; sh.uniforms.uGearK = { value: k }
        sh.vertexShader = VERT_HEAD + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGearY = (uGearRel * vec4(transformed, 1.0)).y;')
        sh.fragmentShader = FRAG_HEAD + sh.fragmentShader.replace('#include <map_fragment>', FRAG_TINT)
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, gearRub * uGearK);')
          .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.0, gearRub);')
      }
      mat.customProgramCacheKey = () => `${prevKey}|gear-rubber`
      mat.needsUpdate = true
      return mat
    }
    m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material)
  })
}
