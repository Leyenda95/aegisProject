import { useEffect, useEffectEvent } from 'react';
import { useLocation } from 'react-router';
import { demoIntent, type DemoIntent } from '../marketPillars.ts';

/**
 * Ejecuta `run` cada vez que se llega a la demo con esa intención (ver
 * DemoIntent): desde el catálogo de ofertas del Mercado, a la pestaña
 * Ofertas del móvil o al formulario de crear una oferta. Cada parte de la
 * demo escucha la suya (qué columna se ve, qué pestaña del móvil, las
 * herramientas de tienda), sin pasarse nada entre ellas.
 */
export function useDemoIntent(intent: DemoIntent, run: () => void) {
  const location = useLocation();
  const onIntent = useEffectEvent(run);
  const wanted = demoIntent(location.state) === intent;
  useEffect(() => {
    if (wanted) onIntent();
  }, [location.key, wanted]);
}
