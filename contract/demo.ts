/**
 * Aegis de punta a punta en el simulador: una compra, su señal, y lo que
 * esa compra permite demostrar después.
 *
 *   npm run demo          (desde contract/)
 *
 * No necesita nodo, indexer ni proof server: todo corre en memoria.
 */
import { Color, pureCircuits, SizeScale, StoreRule, Subcategory } from './managed/aegis/contract/index.js';
import { buildCondition } from './offer.js';
import { AegisSimulator, makeReceipt } from './simulator.js';

const line = (s = '') => console.log(s);
const failure = async (action: () => Promise<unknown>): Promise<string> => {
  try {
    await action();
    return 'no falló (!)';
  } catch (error) {
    return (error instanceof Error ? error.message : String(error)).split('\n')[0]!;
  }
};

const ADMIN_KEY = new Uint8Array(32).fill(1);
const STORE_A_KEY = new Uint8Array(32).fill(2);
const STORE_B_KEY = new Uint8Array(32).fill(3);
const ANA = new Uint8Array(32).fill(10);

const STORE_A = AegisSimulator.storePublicKey(STORE_A_KEY);
const STORE_B = AegisSimulator.storePublicKey(STORE_B_KEY);

line('=== Aegis · demo end-to-end (simulador) ===');
line();

const sim = await AegisSimulator.deploy(ADMIN_KEY);
line('1) Contrato desplegado en el simulador');
line(`   dirección: ${sim.contractAddress}`);
line();

await sim.asAdmin(ADMIN_KEY).registerStore(STORE_A);
await sim.registerStore(STORE_B);
line('2) registerStore: el admin da de alta las tiendas A y B');
line();

const receipt = makeReceipt(STORE_A, [{
  subcategory: Subcategory.footwear, qty: 1n, amount: 8999n,
  color: Color.blue, sizeScale: SizeScale.shoe, size: 42n,
}]);
await sim.asStore(STORE_A_KEY, receipt).attestReceipt();
line('3) attestReceipt: la tienda A sella el recibo de Ana (zapatillas de running, talla 42)');
line('   demuestra que es una tienda registrada sin decir cuál, y solo publica el sello');
line();

await sim.asBuyer(receipt, ANA).submitPurchase();
line('4) submitPurchase: Ana publica la señal de su compra');
line(`   totalSignals    = ${sim.ledger.totalSignals}`);
line(`   signalsSports   = ${sim.ledger.signalsSports}`);
line(`   signalsFootwear = ${sim.ledger.signalsFootwear}`);
line(`   créditos en el árbol = ${sim.ledger.credits.firstFree()} (oculto, ligado al secreto de Ana)`);
line();

line('5) Reintentar submitPurchase con el mismo recibo');
line(`   -> ${await failure(() => sim.asBuyer(receipt, ANA).submitPurchase())}`);
line();

const condition = buildCondition({
  subcategory: Subcategory.footwear,
  size: { scale: SizeScale.shoe, min: 41n, max: 43n },
  store: StoreRule.other,
});
const campaignId = await sim.asStore(STORE_B_KEY).createCampaign(condition, 15n, 0n);
line('6) createCampaign: la tienda B ofrece un 15 % a quien compró calzado deportivo');
line('   de la talla 41 a la 43 en OTRA tienda');
line(`   id de campaña = ${campaignId}`);
line(`   ¿la compra de Ana cumple? ${pureCircuits.receiptMeets(receipt, STORE_B, condition)} (lo calcula su app, en local)`);
line();

await sim.asHolder(receipt, ANA).applyOffer(campaignId);
const couponKey = pureCircuits.couponKey(ANA, campaignId);
line('7) applyOffer: Ana demuestra que tiene una compra verificada que cumple');
line('   no revela cuál, ni su talla exacta, ni dónde compró, ni quién es');
line(`   aplicaciones a la campaña = ${sim.ledger.applications.lookup(campaignId).read()}`);
line();

line('8) Aplicar otra vez a la misma campaña');
line(`   -> ${await failure(() => sim.asHolder(receipt, ANA).applyOffer(campaignId))}`);
line();

await sim.asStore(STORE_B_KEY).redeemCoupon(campaignId, couponKey);
line('9) redeemCoupon: Ana enseña la llave de su cupón en la tienda B y esta lo canjea');
line(`   cupones canjeados = ${sim.ledger.redeemedCoupons.size()}`);
line(`   canjearlo de nuevo -> ${await failure(() => sim.asStore(STORE_B_KEY).redeemCoupon(campaignId, couponKey))}`);
line();

await sim.asHolder(receipt, ANA).postReview(STORE_A, 5n);
line('10) postReview: Ana puntúa a la tienda A demostrando que compró allí');
line(`   reseñas de A = ${sim.ledger.storeReviews.lookup(STORE_A).read()}, estrellas = ${sim.ledger.storeStars.lookup(STORE_A).read()}`);
line(`   reseñar a B, donde no compró -> ${await failure(() => sim.asHolder(receipt, ANA).postReview(STORE_B, 1n))}`);
line();

await sim.asAdmin(ADMIN_KEY).seed({ initMobile: 10n, totalElectronics: 10n, grandTotal: 10n });
line('11) seed(...): el admin carga datos de base para la demo, re-ejecutable');
line(`   una tienda lo intenta -> ${await failure(() => sim.asStore(STORE_B_KEY).seed({ grandTotal: 1n }))}`);
line(`   isSeeded = ${sim.ledger.isSeeded}, totalSignals = ${sim.ledger.totalSignals}`);
