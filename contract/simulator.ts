/**
 * Simulador local del contrato Aegis.
 *
 * Ejecuta los circuitos con el runtime de Compact contra un estado en memoria,
 * sin nodo, sin indexer y sin proof server.
 */
import {
  type CircuitResults,
  type CircuitContext,
  createCircuitContext,
  createConstructorContext,
  sampleContractAddress,
} from '@midnight-ntwrk/compact-runtime';
import {
  Contract,
  type Condition,
  type ImpureCircuits,
  type Ledger,
  ledger,
  pureCircuits,
  type Receipt,
  type Reward,
} from './managed/aegis/contract/index.js';
import { buildReward } from './offer.js';
import { buildReceipt, type ReceiptLineInput } from './receipt.js';
import { type AegisPrivateState, buyerState, holderState, witnesses } from './witnesses.js';

const COIN_PUBLIC_KEY = '0'.repeat(64);

type CircuitName = keyof ImpureCircuits<AegisPrivateState>;
type ContractState = CircuitContext['callContext']['currentQueryContext']['state'];

export type SeedCounts = {
  initMobile?: bigint; initTablet?: bigint; initComputer?: bigint;
  initCamera?: bigint; initAudio?: bigint; initGaming?: bigint;
  initShoes?: bigint; initTops?: bigint; initBottoms?: bigint;
  initAccessories?: bigint; initOuterwear?: bigint;
  initGroceries?: bigint; initRestaurant?: bigint; initCafes?: bigint; initFastfood?: bigint; initLocalshops?: bigint;
  initEquipment?: bigint; initClothing?: bigint; initFootwear?: bigint; initSupplements?: bigint;
  initFurniture?: bigint; initAppliances?: bigint; initDecor?: bigint; initTools?: bigint;
  initOther?: bigint;
  totalElectronics?: bigint; totalFashion?: bigint; totalFood?: bigint;
  totalSports?: bigint; totalHome?: bigint;
  grandTotal?: bigint;
};

export class AegisSimulator {
  private constructor(
    readonly contract: Contract<AegisPrivateState>,
    readonly contractAddress: string,
    private state: ContractState,
    private privateState: AegisPrivateState,
  ) {}

  /** Despliega el contrato en memoria; quien despliega queda como admin. */
  static async deploy(
    adminSecretKey: Uint8Array = new Uint8Array(32).fill(1),
    contractAddress: string = sampleContractAddress(),
  ): Promise<AegisSimulator> {
    // Copia de los testigos: un test puede sustituir uno (un probador que
    // intenta hacer trampa) sin afectar a los demás simuladores.
    const contract = new Contract<AegisPrivateState>({ ...witnesses });
    const admin: AegisPrivateState = { as: 'admin', secretKey: adminSecretKey };
    const initial = await contract.initialState(createConstructorContext(admin, COIN_PUBLIC_KEY));
    return new AegisSimulator(contract, contractAddress, initial.currentContractState.data, admin);
  }

  /** Estado público actual, tipado. */
  get ledger(): Ledger {
    return ledger(this.state);
  }

  /** Hash público de una clave secreta de tienda/admin, cálculo local, sin transacción. */
  static storePublicKey(secretKey: Uint8Array): Uint8Array {
    return pureCircuits.storePublicKey(secretKey);
  }

  /** Compromiso de un recibo, cálculo local, sin transacción. */
  static receiptCommitment(receipt: Receipt): Uint8Array {
    return pureCircuits.receiptCommitment(receipt);
  }

  // Quién ejecuta los siguientes circuitos. Cada papel lleva solo sus datos.
  asAdmin(secretKey: Uint8Array): this { return this.actingAs({ as: 'admin', secretKey }); }
  asStore(secretKey: Uint8Array, receipt: Receipt | null = null): this { return this.actingAs({ as: 'store', secretKey, receipt }); }
  asBuyer(receipt: Receipt, customerSecret: Uint8Array): this { return this.actingAs(buyerState(receipt, customerSecret)); }
  asHolder(receipt: Receipt, customerSecret: Uint8Array): this { return this.actingAs(holderState(receipt, customerSecret)); }
  actingAs(privateState: AegisPrivateState): this {
    this.privateState = privateState;
    return this;
  }

  private async run<R>(
    circuitId: CircuitName,
    call: (context: CircuitContext<AegisPrivateState>) => Promise<CircuitResults<AegisPrivateState, R>>,
  ): Promise<R> {
    const results = await call(createCircuitContext({
      circuitId,
      contractAddress: this.contractAddress,
      coinPublicKeyOrZswapState: COIN_PUBLIC_KEY,
      contractState: this.state,
      privateState: this.privateState,
    }));
    this.state = results.context.callContext.currentQueryContext.state;
    return results.result;
  }

  registerStore(storePk: Uint8Array): Promise<[]> {
    return this.run('registerStore', c => this.contract.impureCircuits.registerStore(c, storePk));
  }

  /** Sella el recibo con el que se llamó a asStore(). */
  attestReceipt(): Promise<[]> {
    return this.run('attestReceipt', c => this.contract.impureCircuits.attestReceipt(c));
  }

  /** Publica la señal del recibo con el que se llamó a asBuyer(). */
  submitPurchase(): Promise<[]> {
    return this.run('submitPurchase', c => this.contract.impureCircuits.submitPurchase(c));
  }

  /** Sin reward, el descuento vale en toda la tienda. */
  createCampaign(condition: Condition, discount: bigint, expiry: bigint, reward: Reward = buildReward()): Promise<bigint> {
    return this.run('createCampaign', c => this.contract.impureCircuits.createCampaign(c, condition, reward, discount, expiry));
  }

  /** Aplica a una campaña con la compra con la que se llamó a asHolder(). */
  applyOffer(campaignId: bigint): Promise<[]> {
    return this.run('applyOffer', c => this.contract.impureCircuits.applyOffer(c, campaignId));
  }

  redeemCoupon(campaignId: bigint, key: Uint8Array): Promise<[]> {
    return this.run('redeemCoupon', c => this.contract.impureCircuits.redeemCoupon(c, campaignId, key));
  }

  /** Reseña una tienda con la compra con la que se llamó a asHolder(). */
  postReview(store: Uint8Array, stars: bigint): Promise<[]> {
    return this.run('postReview', c => this.contract.impureCircuits.postReview(c, store, stars));
  }

  seed(counts: SeedCounts = {}): Promise<[]> {
    const z = 0n;
    return this.run('seed', c => this.contract.impureCircuits.seed(
      c,
      counts.initMobile ?? z, counts.initTablet ?? z, counts.initComputer ?? z,
      counts.initCamera ?? z, counts.initAudio ?? z, counts.initGaming ?? z,
      counts.initShoes ?? z, counts.initTops ?? z, counts.initBottoms ?? z,
      counts.initAccessories ?? z, counts.initOuterwear ?? z,
      counts.initGroceries ?? z, counts.initRestaurant ?? z, counts.initCafes ?? z, counts.initFastfood ?? z, counts.initLocalshops ?? z,
      counts.initEquipment ?? z, counts.initClothing ?? z, counts.initFootwear ?? z, counts.initSupplements ?? z,
      counts.initFurniture ?? z, counts.initAppliances ?? z, counts.initDecor ?? z, counts.initTools ?? z,
      counts.initOther ?? z,
      counts.totalElectronics ?? z, counts.totalFashion ?? z, counts.totalFood ?? z,
      counts.totalSports ?? z, counts.totalHome ?? z,
      counts.grandTotal ?? z,
    ));
  }
}

/** Recibo de prueba con nonce aleatorio. */
export function makeReceipt(
  store: Uint8Array,
  lines: readonly ReceiptLineInput[],
  timestamp = 1n,
  nonce: Uint8Array = crypto.getRandomValues(new Uint8Array(32)),
): Receipt {
  return buildReceipt(store, lines, timestamp, nonce);
}
