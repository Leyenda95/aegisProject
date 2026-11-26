// Caché corta de una lectura cara (el estado del contrato que sirven GET
// /stores, /campaigns y /store-registered): cada una deserializa el ledger
// entero, que bloquea el proceso, y la web las pide a menudo (al cargar, al
// cambiar de pestaña, al esperar a que se confirme un alta).

/**
 * Guarda el último valor leído para una clave (la dirección del contrato)
 * durante `ttlMs`, y comparte entre todas las peticiones la lectura en curso:
 * nunca hay dos a la vez. `invalidate` lo olvida (llega una transacción nueva
 * del contrato); una lectura que empezó antes no se guarda al terminar, porque
 * puede traer el estado de antes de esa transacción.
 */
export class SharedReadCache<K, V> {
  private entry: { key: K; value: V; at: number } | null = null;
  private inFlight: { key: K; promise: Promise<V> } | null = null;
  // Sube con cada invalidate: así se sabe si una lectura empezó antes.
  private generation = 0;

  constructor(readonly ttlMs: number, private readonly now: () => number = Date.now) {}

  /**
   * El valor de `key`: el guardado si tiene menos de ttlMs, o uno leído con
   * `load`. Con `fresh` no se usa el guardado, pero sí se comparte una lectura
   * que ya esté en curso (ha empezado hace nada y no pasa por la caché).
   */
  get(key: K, load: () => Promise<V>, { fresh = false } = {}): Promise<V> {
    const entry = this.entry;
    if (!fresh && entry && entry.key === key && this.now() - entry.at < this.ttlMs) {
      return Promise.resolve(entry.value);
    }
    if (this.inFlight && this.inFlight.key === key) return this.inFlight.promise;
    const generation = this.generation;
    const promise = load().then(
      (value) => {
        if (generation === this.generation) this.entry = { key, value, at: this.now() };
        return value;
      },
    ).finally(() => {
      if (this.inFlight?.promise === promise) this.inFlight = null;
    });
    this.inFlight = { key, promise };
    return promise;
  }

  /** Olvida lo guardado. La lectura en curso sigue, pero ya no se guarda ni se comparte con las siguientes. */
  invalidate(): void {
    this.generation++;
    this.entry = null;
    this.inFlight = null;
  }
}
