import { usePreferences } from '../../app/PreferencesProvider.tsx';
import { Arrow, Bar, Canvas, Node, Tile } from './kit.tsx';
import { CheckBadge, Perforation, Phone, QrGrid, TextBadge } from './parts.tsx';

/**
 * El cupón (tour, "coupon"): el cliente lo enseña en su móvil, con su QR, y
 * la tienda que hizo la oferta lo canjea. Vale una sola vez.
 */
export default function CouponArt() {
  const a = usePreferences().t.story.art;
  return (
    <Canvas>
      <Phone x={30} y={36} w={120} h={228}>
        <Node x={14} y={32} w={92} h={150}>
          <QrGrid x={14} y={12} size={64} />
          <Perforation x1={12} x2={80} y={90} />
          <TextBadge x={26} y={120} r={12}>%</TextBadge>
          <Bar x={46} y={110} w={34} strong />
          <Bar x={46} y={124} w={26} />
        </Node>
        <Bar x={26} y={200} w={68} />
      </Phone>
      <TextBadge x={134} y={70} r={11}>1×</TextBadge>
      <Arrow d="M160 150 L246 150" />
      <Tile x={256} y={118} size={64} icon="cart" label={a.store} />
      <CheckBadge x={318} y={122} />
    </Canvas>
  );
}
