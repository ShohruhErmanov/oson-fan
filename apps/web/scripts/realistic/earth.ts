/**
 * Earth's interior, true to scale: NASA Blue Marble true-colour map (Visible Earth, via Wikimedia Commons: Land_ocean_ice_2048.jpg) on the outside and
 * layer boundaries from PREM (Dziewonski & Anderson 1981, Preliminary Reference Earth Model):
 *   surface 6371 km · crust base ~35 km deep (continental average) · core–mantle boundary 3480 km · inner core 1221 km.
 * A 90° wedge is cut out so the layers are visible on the two cut faces.
 */
import { readFileSync } from 'node:fs';
import { Document, type Material, type Node } from '@gltf-transform/core';
import sharp from 'sharp';
import * as THREE from 'three';
import { finalizeAndWrite, sourcePath } from './common';

const R = 6371;
const LAYERS = [
  // outer radius (km), component, colour (cut face), emissive strength (hot core glows)
  { r: R, component: 'crust', color: '#7c5a3c', glow: 0 },
  { r: R - 35, component: 'mantle', color: '#b4441b', glow: 0.08 },
  { r: 3480, component: 'outer_core', color: '#f08a24', glow: 0.35 },
  { r: 1221, component: 'inner_core', color: '#ffe68a', glow: 0.55 },
] as const;

const CUT_START = 0; // the wedge between phi = 0 and phi = 90° is removed
const CUT = Math.PI / 2;

export async function buildEarth(): Promise<{ bytes: number; triangles: number } | null> {
  const tex = sourcePath('nasa/earth-bluemarble.jpg');
  if (!tex) return null;

  const doc = new Document();
  const buffer = doc.createBuffer();
  const scene = doc.createScene('earth');
  const groups = new Map<string, Node>();
  const group = (component: string) => {
    let g = groups.get(component);
    if (!g) {
      g = doc.createNode(`cmp__${component}`).setExtras({ componentId: component });
      scene.addChild(g);
      groups.set(component, g);
    }
    return g;
  };
  const write = (geo: THREE.BufferGeometry, material: Material, name: string, component: string) => {
    const acc = (n: string, type: 'VEC2' | 'VEC3') => doc.createAccessor().setType(type).setArray(new Float32Array((geo.getAttribute(n) as THREE.BufferAttribute).array)).setBuffer(buffer);
    const prim = doc.createPrimitive().setAttribute('POSITION', acc('position', 'VEC3')).setAttribute('NORMAL', acc('normal', 'VEC3')).setMaterial(material);
    if (geo.getAttribute('uv')) prim.setAttribute('TEXCOORD_0', acc('uv', 'VEC2'));
    prim.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(geo.getIndex()!.array)).setBuffer(buffer));
    group(component).addChild(doc.createNode(name).setMesh(doc.createMesh(name).addPrimitive(prim)));
  };
  const solid = (hex: string, glow: number) => {
    const c = new THREE.Color(hex);
    return doc.createMaterial(hex).setBaseColorFactor([c.r, c.g, c.b, 1]).setRoughnessFactor(0.85).setMetallicFactor(0).setEmissiveFactor([c.r * glow, c.g * glow, c.b * glow]).setDoubleSided(true);
  };

  // Outer surface (270°) with the NASA map; UVs remapped so the texture is not stretched over the partial sphere.
  const surface = new THREE.SphereGeometry(R, 128, 64, CUT_START + CUT, 2 * Math.PI - CUT);
  const uv = surface.getAttribute('uv') as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (CUT_START + CUT + uv.getX(i) * (2 * Math.PI - CUT)) / (2 * Math.PI));
  const jpg = await sharp(readFileSync(tex)).resize(2048, 1024, { fit: 'fill' }).jpeg({ quality: 85 }).toBuffer();
  const earthMat = doc
    .createMaterial('earth_surface')
    .setBaseColorTexture(doc.createTexture('earth').setImage(new Uint8Array(jpg)).setMimeType('image/jpeg').setURI('earth.jpg'))
    .setRoughnessFactor(0.8)
    .setMetallicFactor(0);
  write(surface, earthMat, 'earth_surface', 'crust');

  // Cut faces: for each layer a half-annulus on each of the two planes bounding the wedge.
  LAYERS.forEach((layer, i) => {
    const inner = LAYERS[i + 1]?.r ?? 0;
    const mat = solid(layer.color, layer.glow);
    for (const [k, phi] of [CUT_START, CUT_START + CUT].entries()) {
      // A ring segment in the XY plane covering the half-plane x >= 0 (theta -90°..90°), then rotated about Y to the cut plane.
      const g = inner === 0 ? new THREE.CircleGeometry(layer.r, 96, -Math.PI / 2, Math.PI) : new THREE.RingGeometry(inner, layer.r, 96, 1, -Math.PI / 2, Math.PI);
      // SphereGeometry's direction at longitude phi is (-cos phi, 0, sin phi); rotating +X by (π + phi) about Y lands there.
      g.rotateY(Math.PI + phi);
      write(g, mat, `${layer.component}_cut_${k}`, layer.component);
    }
  });

  return finalizeAndWrite(doc, 'earth-layers.glb', { maxTriangles: 200_000, maxTextureSize: 2048, sizeM: 0.28 });
}
