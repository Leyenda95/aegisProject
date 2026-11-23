import { CATEGORY_LABELS, SUBCATEGORY_LABELS } from '../../api.ts';
import { usePreferences } from '../../app/PreferencesProvider.tsx';
import { Arrow, Bar, Canvas, Chip, Node, Tile } from './kit.tsx';
import { Perforation, TextBadge } from './parts.tsx';

/** Ancho de una píldora para ese texto (la misma cuenta que useSignal). */
const chipWidth = (text: string) => Math.round(34 + text.length * 5.9);

/**
 * La oferta (tour, "offer"): la tienda publica un descuento y a quién busca,
 * condición a condición (qué compró, de qué talla, en otra tienda), a la
 * vista de todos. No sale ninguna lista de clientes.
 */
export default function OfferArt() {
  const { lang, t } = usePreferences();
  const a = t.story.art;
  const conditions = [
    `${CATEGORY_LABELS[lang].sports} › ${SUBCATEGORY_LABELS[lang].footwear}`,
    '41 – 43',
    `≠ ${a.store}`,
  ];
  return (
    <Canvas>
      <Tile x={28} y={118} size={64} icon="cart" label={a.store} />
      <Arrow d="M100 150 L140 150" />
      <Node x={150} y={48} w={222} h={204}>
        <Bar x={16} y={22} w={78} strong />
        <Bar x={16} y={38} w={52} />
        <TextBadge x={176} y={32} r={16}>%</TextBadge>
        <Perforation x1={16} x2={206} y={60} />
        {conditions.map((text, i) => (
          <Chip key={text} x={16} y={74 + i * 32} w={chipWidth(text)}>{text}</Chip>
        ))}
        <Perforation x1={16} x2={206} y={174} />
        <Bar x={16} y={186} w={64} />
        <Bar x={164} y={186} w={42} />
      </Node>
      <Tile x={350} y={28} size={40} icon="eye" />
    </Canvas>
  );
}
