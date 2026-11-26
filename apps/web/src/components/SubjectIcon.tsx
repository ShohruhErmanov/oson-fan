import { Atom, Dna, FlaskConical, Globe, Shapes, type LucideProps } from 'lucide-react';

const icons = { shapes: Shapes, dna: Dna, 'flask-conical': FlaskConical, atom: Atom, globe: Globe } as const;

export function SubjectIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = icons[name as keyof typeof icons] ?? Shapes;
  return <Icon aria-hidden {...props} />;
}
