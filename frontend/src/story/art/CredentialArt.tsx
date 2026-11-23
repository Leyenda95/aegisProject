import { Arrow, Bar, Canvas, Node, Tile } from './kit.tsx';
import { CheckBadge, Phone, Receipt, TextBadge } from './parts.tsx';

/**
 * El recibo como credencial (tour, "credential"): el recibo no sale del
 * móvil, bajo llave; una de sus líneas cumple la oferta y de ahí solo sale
 * una prueba. A la oferta le llega un «cumple», nada más.
 */
export default function CredentialArt() {
  return (
    <Canvas>
      <Phone x={22} y={36} w={112} h={228}>
        <Receipt x={12} y={28} w={88} h={168} strong={3} />
        <Bar x={24} y={210} w={64} />
      </Phone>
      <Tile x={108} y={238} size={36} icon="lock" />
      <Arrow d="M142 150 L170 150" />
      <Tile x={178} y={118} size={64} icon="proof" />
      <Arrow d="M250 150 L278 150" />
      <Node x={286} y={92} w={92} h={116}>
        <TextBadge x={46} y={34} r={16}>%</TextBadge>
        <Bar x={14} y={66} w={64} strong />
        <Bar x={14} y={82} w={48} />
        <Bar x={14} y={96} w={56} />
      </Node>
      <CheckBadge x={376} y={94} />
    </Canvas>
  );
}
