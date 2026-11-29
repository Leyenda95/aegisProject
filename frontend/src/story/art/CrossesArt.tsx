import { Bar, Canvas, Node } from './kit.tsx';

const COLS = 5;
const CELL = 40;
const GAP = 6;
const LEFT = 80;
const TOP = 44;

// Intensidad de cada celda (0 a 1); null, una celda oculta por tener pocos datos.
const HEAT: (number | null)[][] = [
  [0.85, 0.4, 0.6, null, 0.25],
  [0.3, 0.7, 0.45, 0.9, 0.55],
  [0.5, null, 0.75, 0.35, 0.65],
  [0.2, 0.6, 0.3, 0.5, null],
];

/** Candado pequeño centrado en (x, y): cuerpo y arco. */
function Lock({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`} stroke="var(--art-line)" strokeWidth={1.6} fill="none" strokeLinecap="round">
      <path d="M-4 -1 V-4.5 A4 4 0 0 1 4 -4.5 V-1" />
      <rect x={-6} y={-1} width={12} height={9} rx={2} fill="var(--art-line)" fillOpacity={0.25} />
    </g>
  );
}

/**
 * El laboratorio de cruces (tour, "crosses"): una tabla que cruza dos
 * repartos, cada celda más o menos intensa según lo que suma. Las celdas con
 * pocos datos salen vacías, con un candado: ningún cruce deja señalar a nadie.
 */
export default function CrossesArt() {
  return (
    <Canvas>
      <Node x={40} y={30} w={320} h={240}>
        {Array.from({ length: COLS }, (_, c) => (
          <Bar key={c} x={LEFT + c * (CELL + GAP) + 8} y={22} w={24} />
        ))}
        {HEAT.map((row, r) => {
          const y = TOP + r * (CELL + GAP);
          return (
            <g key={r}>
              <Bar x={20} y={y + CELL / 2 - 3} w={44} />
              {row.map((v, c) => {
                const x = LEFT + c * (CELL + GAP);
                return v === null ? (
                  <g key={c}>
                    <rect x={x + 0.8} y={y + 0.8} width={CELL - 1.6} height={CELL - 1.6} rx={7} fill="none" stroke="var(--art-line)" strokeDasharray="3 3" />
                    <Lock x={x + CELL / 2} y={y + CELL / 2 - 1} />
                  </g>
                ) : (
                  <rect key={c} x={x} y={y} width={CELL} height={CELL} rx={7} fill="var(--art-tile-to)" fillOpacity={0.15 + v * 0.85} />
                );
              })}
            </g>
          );
        })}
      </Node>
    </Canvas>
  );
}
