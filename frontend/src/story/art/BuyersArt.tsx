import { Bar, Canvas, Node } from './kit.tsx';
import { CheckBadge } from './parts.tsx';

// Ancho de cada franja: arriba lo probado con el recibo, abajo lo declarado.
const PROVEN = [150, 212, 118, 84];
const DECLARED = [176, 104, 138];
const LEFT = 68;

/**
 * Quién compra (tour, "buyers"): el reparto por franjas en dos grupos. Arriba,
 * lo que se prueba con el recibo sellado (importe, día), barras macizas con
 * su marca de verificado; abajo, lo que el cliente declara (edad, ticket
 * medio), solo el contorno y sin marca. En ninguno aparece quién es nadie.
 */
export default function BuyersArt() {
  return (
    <Canvas>
      <Node x={40} y={34} w={320} h={232}>
        <Bar x={20} y={20} w={64} strong />
        <CheckBadge x={292} y={23} />
        {PROVEN.map((w, i) => {
          const y = 44 + i * 20;
          return (
            <g key={i}>
              <Bar x={20} y={y + 3} w={32} />
              <rect x={LEFT} y={y} width={w} height={12} rx={6} fill="var(--art-tile-to)" />
            </g>
          );
        })}
        <line x1={20} x2={300} y1={130} y2={130} stroke="var(--art-line)" strokeOpacity={0.35} />
        <Bar x={20} y={146} w={64} />
        {DECLARED.map((w, i) => {
          const y = 166 + i * 20;
          return (
            <g key={i}>
              <Bar x={20} y={y + 3} w={32} />
              <rect x={LEFT} y={y} width={w} height={12} rx={6} fill="none" stroke="var(--art-line)" strokeDasharray="4 4" />
            </g>
          );
        })}
      </Node>
    </Canvas>
  );
}
