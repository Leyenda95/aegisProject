import { useId } from 'react';
import { Bar, Canvas, Node } from './kit.tsx';
import { CheckBadge, TextBadge } from './parts.tsx';

const SCREEN = { x: 24, y: 24, w: 352, h: 252 };
const CARD = { w: 88, h: 52, gap: 12 };
const ROW_Y = [40, 120, 200];
// Desplazamiento de cada fila: la última tarjeta queda cortada por el borde, y la
// del centro, ya desplazada, también por la izquierda.
const ROW_X = [40, 16, 40];
const PICK = { row: 1, card: 1 };

/** Tarjeta de oferta en (x, y): con el «%» o solo con rayas. */
function Card({ x, y, percent }: { x: number; y: number; percent: boolean }) {
  return (
    <Node x={x} y={y} w={CARD.w} h={CARD.h}>
      {percent ? <TextBadge x={20} y={20} r={10}>%</TextBadge> : <Bar x={12} y={17} w={18} strong />}
      <Bar x={38} y={13} w={38} />
      <Bar x={38} y={25} w={26} />
      <Bar x={12} y={38} w={52} />
    </Node>
  );
}

/**
 * El catálogo de ofertas (tour, "shelf"): filas de tarjetas como las
 * estanterías de una plataforma de vídeo, cortadas por el borde para que se
 * vea que siguen. Todas son públicas; una lleva la marca de «la cumples»,
 * la que tu móvil comprobó sin contar nada a nadie.
 */
export default function ShelfArt() {
  const clip = `${useId().replace(/:/g, '')}-shelf`;
  const pickX = ROW_X[PICK.row] + PICK.card * (CARD.w + CARD.gap);
  const pickY = ROW_Y[PICK.row] + 16;
  return (
    <Canvas>
      <defs>
        <clipPath id={clip}>
          <rect x={SCREEN.x} y={SCREEN.y} width={SCREEN.w} height={SCREEN.h} rx={10} />
        </clipPath>
      </defs>
      <Node {...SCREEN} />
      <g clipPath={`url(#${clip})`}>
        {ROW_Y.map((y, r) => (
          <g key={r}>
            <Bar x={40} y={y} w={r === 0 ? 72 : 56} />
            {Array.from({ length: 4 }, (_, c) => (
              <Card key={c} x={ROW_X[r] + c * (CARD.w + CARD.gap)} y={y + 16} percent={(r + c) % 2 === 0} />
            ))}
          </g>
        ))}
        <rect x={pickX} y={pickY} width={CARD.w} height={CARD.h} rx={10} fill="none" stroke="var(--art-tile-to)" strokeWidth={2} />
      </g>
      <CheckBadge x={pickX + CARD.w - 2} y={pickY + 2} />
    </Canvas>
  );
}
