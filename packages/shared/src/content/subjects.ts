import type { Subject } from '../types';

/**
 * The five launch subjects. Descriptions are new UI copy (not legacy lesson
 * content) and can be edited freely by administrators later.
 */
export const SUBJECTS: Subject[] = [
  { slug: 'geometriya', name: 'Geometriya', description: "Fazoviy jismlar, ularning elementlari va yoyilmalari", icon: 'shapes', color: '#2563eb', order: 1 },
  { slug: 'biologiya', name: 'Biologiya', description: "Hujayra, DNK va odam a'zolarining tuzilishi", icon: 'dna', color: '#059669', order: 2 },
  { slug: 'kimyo', name: 'Kimyo', description: "Molekulalar va kristall panjaralarning fazoviy tuzilishi", icon: 'flask-conical', color: '#7c3aed', order: 3 },
  { slug: 'fizika', name: 'Fizika', description: "Atom, magnit maydoni va Quyosh sistemasi", icon: 'atom', color: '#d97706', order: 4 },
  { slug: 'geografiya', name: 'Geografiya', description: "Yer sayyorasining ichki tuzilishi", icon: 'globe', color: '#0284c7', order: 5 },
];
