/**
 * Realistic solar system: NASA surface maps (NASA 3D Resources, no copyright) on spheres.
 * Same layout and component ids as the procedural model (sun / inner_planets / outer_giants),
 * so the lesson legend and quiz keep working. Sizes and distances are NOT to scale
 * (stated in the credit note shown to students).
 *
 * Inputs (downloaded by hand, see assets-src/README.md):
 *   assets-src/nasa/earth.jpg  ← "Images and Textures/Earth (A)/Earth (A).jpg"
 *   assets-src/nasa/mars.jpg   ← "Images and Textures/Mars/Mars.jpg"
 *   assets-src/nasa/jupiter.jpg← "Images and Textures/Jupiter/Jupiter.jpg"
 */
import { readFileSync } from 'node:fs';
import { Document, type Material, type Node } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three';
import { finalizeAndWrite, sourcePath } from './common';

function addGeometry(doc: Document, geo: THREE.BufferGeometry, material: Material, name: string): Node {
  const buffer = doc.getRoot().listBuffers()[0] ?? doc.createBuffer();
  const attr = (n: string, type: 'VEC2' | 'VEC3') =>
    doc.createAccessor().setType(type).setArray(new Float32Array((geo.getAttribute(n) as THREE.BufferAttribute).array)).setBuffer(buffer);
  const prim = doc
    .createPrimitive()
    .setAttribute('POSITION', attr('position', 'VEC3'))
    .setAttribute('NORMAL', attr('normal', 'VEC3'))
    .setMaterial(material);
  if (geo.getAttribute('uv')) prim.setAttribute('TEXCOORD_0', attr('uv', 'VEC2'));
  const index = geo.getIndex();
  if (index) prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(index.array)).setBuffer(buffer));
  return doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim));
}

async function texture(doc: Document, file: string, name: string) {
  const jpg = await sharp(readFileSync(file)).resize(1024, 512, { fit: 'fill' }).jpeg({ quality: 85 }).toBuffer();
  return doc.createTexture(name).setImage(new Uint8Array(jpg)).setMimeType('image/jpeg').setURI(`${name}.jpg`);
}

export async function buildSolar(): Promise<{ bytes: number; triangles: number } | null> {
  const files = { earth: sourcePath('nasa/earth-bluemarble.jpg'), mars: sourcePath('nasa/mars.jpg'), jupiter: sourcePath('nasa/jupiter.jpg') };
  if (!files.earth || !files.mars || !files.jupiter) return null;

  const doc = new Document();
  doc.createBuffer();
  const scene = doc.createScene('solar');

  const group = (name: string, componentId?: string) => {
    const n = doc.createNode(name);
    if (componentId) n.setExtras({ componentId });
    scene.addChild(n);
    return n;
  };

  // Sun: no NASA equirectangular map exists for it; an emissive material reads as a light source.
  const sunMat = doc.createMaterial('sun').setBaseColorFactor([1, 0.55, 0.08, 1]).setEmissiveFactor([0.95, 0.42, 0.02]).setRoughnessFactor(1).setMetallicFactor(0);
  group('cmp__sun', 'sun').addChild(addGeometry(doc, new THREE.SphereGeometry(0.45, 64, 32), sunMat, 'sun'));

  const orbitMat = doc.createMaterial('orbit').setBaseColorFactor([0.58, 0.64, 0.72, 1]).setRoughnessFactor(1).setMetallicFactor(0);
  const orbits = group('part__orbits');
  const inner = group('cmp__inner_planets', 'inner_planets');
  const outer = group('cmp__outer_giants', 'outer_giants');

  const planets = [
    { name: 'earth', file: files.earth, r: 0.85, size: 0.12, angle: 0.5, target: inner, tilt: 23.4 },
    { name: 'mars', file: files.mars, r: 1.25, size: 0.085, angle: 2.3, target: inner, tilt: 25.2 },
    { name: 'jupiter', file: files.jupiter, r: 1.65, size: 0.26, angle: 4.1, target: outer, tilt: 3.1 },
  ];
  for (const p of planets) {
    const ring = new THREE.TorusGeometry(p.r, 0.006, 6, 128);
    ring.rotateX(Math.PI / 2);
    orbits.addChild(addGeometry(doc, ring, orbitMat, `orbit_${p.name}`));

    const mat = doc
      .createMaterial(p.name)
      .setBaseColorTexture(await texture(doc, p.file, p.name))
      .setRoughnessFactor(0.9)
      .setMetallicFactor(0);
    const node = addGeometry(doc, new THREE.SphereGeometry(p.size, 64, 32), mat, p.name)
      .setTranslation([Math.cos(p.angle) * p.r, 0, Math.sin(p.angle) * p.r])
      .setRotation(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, THREE.MathUtils.degToRad(p.tilt))).toArray() as [number, number, number, number]);
    p.target.addChild(node);
  }

  return finalizeAndWrite(doc, 'solar-system.glb', { maxTriangles: 200_000, maxTextureSize: 1024 });
}
