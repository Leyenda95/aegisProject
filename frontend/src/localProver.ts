// Construye y prueba en el propio navegador las llamadas del cliente (la
// señal, aplicar a una oferta, reseñar), contra el proof server que el
// usuario tiene en su equipo, en vez de mandar el recibo y su secreto al
// backend para que las pruebe allí. Así ni el recibo completo (líneas,
// importes, fecha) ni el secreto salen nunca del dispositivo: lo único que
// se envía es la transacción ya probada, que solo revela lo mismo que queda
// on-chain.
//
// Este módulo carga ~11MB de WebAssembly en cuanto se importa (arrastra
// @midnightntwrk/ledger-v9 a través de midnight-js y del runtime del
// contrato compilado). Por eso solo se carga con un import() dinámico (ver
// lace.ts), y solo cuando el usuario elige probar en su equipo.
import { CompiledContract } from '@midnight-ntwrk/compact-js';
import { createUnprovenCallTxFromInitialStates } from '@midnight-ntwrk/midnight-js-contracts';
import { httpClientProofProvider } from '@midnight-ntwrk/midnight-js-http-client-proof-provider';
import { FetchZkConfigProvider } from '@midnight-ntwrk/midnight-js-fetch-zk-config-provider';
import {
  SerializedContractState, SerializedLedgerParameters, SerializedZswapChainState,
} from '@midnight-ntwrk/midnight-js-types';

type LedgerEra = 'v8' | 'v9';
import { sampleCoinPublicKey, sampleEncryptionPublicKey } from '@midnightntwrk/ledger-v9';
// eslint-disable-next-line -- artefacto generado por `compact compile`, no hay tipos de paquete propios.
import { Contract } from '../../contract/managed/aegis/contract/index.js';
import { fromHex, receiptFromJSON, toHex, type ReceiptJSON } from '../../contract/receipt.ts';
import { submitPurchaseArgs, type SignalArgs } from '../../contract/signal.ts';
import { buyerState, holderState, witnesses, type AegisPrivateState } from '../../contract/witnesses.ts';
import { API_BASE } from './api.ts';
import { NETWORK_ID } from './chainConfig.ts';
import { LOCAL_PROOF_SERVER } from './localProofServer.ts';

// Un contrato Ledger 9 (compactc 0.36) va envuelto en CompiledContract:
// midnight-js 5 rechaza la instancia a secas. Los artefactos ZK llegan por
// FetchZkConfigProvider, que los comprueba contra compiler/contract-manifest.json.
const aegisContract = CompiledContract.make('aegis', Contract).pipe(CompiledContract.withWitnesses(witnesses as never));

const zkConfigProvider = new FetchZkConfigProvider<CustomerCircuit>(`${window.location.origin}/zk`, {
  fetchFunc: fetch.bind(window),
});
const proofProvider = httpClientProofProvider(LOCAL_PROOF_SERVER, zkConfigProvider);

async function fetchContractStates() {
  const r = await fetch(`${API_BASE}/contract-states`);
  if (!r.ok) throw new Error(`Contract state request failed (${r.status})`);
  const s = await r.json() as {
    zswapState: string; contractState: string; ledgerParameters: string;
    zswapEra: LedgerEra; contractEra: LedgerEra; ledgerParametersEra: LedgerEra;
  };
  // midnight-js 5 no decodifica el estado: viaja como bytes con su era.
  return {
    zswapChainState: SerializedZswapChainState.fromBytes(s.zswapEra, fromHex(s.zswapState)),
    contractState: SerializedContractState.fromBytes(s.contractEra, fromHex(s.contractState)),
    ledgerParameters: SerializedLedgerParameters.fromBytes(s.ledgerParametersEra, fromHex(s.ledgerParameters)),
  };
}

/** Las llamadas al contrato que hace el cliente, y que por tanto puede probar en su equipo. */
type CustomerCircuit = 'submitPurchase' | 'applyOffer' | 'postReview';

/** Construye y prueba aquí una llamada del cliente; devuelve la transacción en hex, lista para pagarla. */
async function proveLocally(
  circuitId: CustomerCircuit,
  args: unknown[],
  initialPrivateState: AegisPrivateState,
  contractAddress: string,
): Promise<string> {
  const { zswapChainState, contractState, ledgerParameters } = await fetchContractStates();

  const unproven = await (createUnprovenCallTxFromInitialStates as any)(zkConfigProvider, {
    compiledContract: aegisContract,
    contractAddress,
    circuitId,
    // Un circuito sin argumentos no lleva `args`.
    ...(args.length > 0 ? { args } : {}),
    config: { networkId: NETWORK_ID, ttlSeconds: 3600 },
    // El backend usa las mismas claves de ejemplo (ver providers.ts): estas
    // llamadas no crean ni reciben monedas, así que no hay a quién cifrarlas.
    coinPublicKey: sampleCoinPublicKey(),
    initialContractState: contractState,
    initialZswapChainState: zswapChainState,
    ledgerParameters,
    initialPrivateState,
  }, sampleEncryptionPublicKey());

  const proven = await proofProvider.proveTx(unproven.private.unprovenTx);
  return toHex(proven.serialize());
}

/**
 * La señal de una compra, con lo que el cliente eligió compartir (`share`).
 * El secreto del cliente no entra en la prueba: de él solo salen su clave
 * pública y la aleatoriedad del crédito.
 */
export function proveSignalLocally(
  receipt: ReceiptJSON, customerSecret: string, contractAddress: string, share: SignalArgs,
): Promise<string> {
  const state = buyerState(receiptFromJSON(receipt), fromHex(customerSecret));
  return proveLocally('submitPurchase', submitPurchaseArgs(share), state, contractAddress);
}

/** Aplicar a una oferta con una compra propia. */
export function proveApplyLocally(campaignId: string, receipt: ReceiptJSON, customerSecret: string, contractAddress: string): Promise<string> {
  return proveLocally('applyOffer', [BigInt(campaignId)], holderState(receiptFromJSON(receipt), fromHex(customerSecret)), contractAddress);
}

/** Reseñar la tienda de una compra propia. */
export function proveReviewLocally(stars: number, receipt: ReceiptJSON, customerSecret: string, contractAddress: string): Promise<string> {
  const state = holderState(receiptFromJSON(receipt), fromHex(customerSecret));
  return proveLocally('postReview', [fromHex(receipt.store), BigInt(stars)], state, contractAddress);
}
