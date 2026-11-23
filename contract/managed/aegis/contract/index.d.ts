import type * as __compactRuntime from '@midnight-ntwrk/compact-runtime';

export enum Subcategory { mobile = 0,
                          tablet = 1,
                          computer = 2,
                          camera = 3,
                          audio = 4,
                          gaming = 5,
                          shoes = 6,
                          tops = 7,
                          bottoms = 8,
                          accessories = 9,
                          outerwear = 10,
                          groceries = 11,
                          restaurant = 12,
                          cafes = 13,
                          fastfood = 14,
                          localshops = 15,
                          equipment = 16,
                          clothing = 17,
                          footwear = 18,
                          supplements = 19,
                          furniture = 20,
                          appliances = 21,
                          decor = 22,
                          tools = 23,
                          other = 24
}

export enum Color { none = 0,
                    black = 1,
                    white = 2,
                    grey = 3,
                    blue = 4,
                    red = 5,
                    green = 6,
                    yellow = 7,
                    orange = 8,
                    pink = 9,
                    purple = 10,
                    brown = 11,
                    beige = 12,
                    multicolor = 13
}

export enum SizeScale { none = 0, shoe = 1, apparel = 2 }

export type ReceiptLine = { subcategory: Subcategory;
                            color: Color;
                            sizeScale: SizeScale;
                            size: bigint;
                            qty: bigint;
                            amount: bigint
                          };

export type Receipt = { store: Uint8Array;
                        lines: ReceiptLine[];
                        lineCount: bigint;
                        timestamp: bigint;
                        nonce: Uint8Array
                      };

export enum StoreRule { any = 0, same = 1, other = 2 }

export type Condition = { subcategory: { is_some: boolean, value: Subcategory };
                          color: { is_some: boolean, value: Color };
                          sizeScale: SizeScale;
                          sizeMin: bigint;
                          sizeMax: bigint;
                          minAmount: bigint;
                          purchasedAfter: bigint;
                          store: StoreRule
                        };

export type Reward = { subcategory: { is_some: boolean, value: Subcategory };
                       color: { is_some: boolean, value: Color }
                     };

export type Campaign = { store: Uint8Array;
                         condition: Condition;
                         reward: Reward;
                         discount: bigint;
                         expiry: bigint
                       };

export type Witnesses<PS> = {
  getPurchaseDay(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, bigint];
  getPurchaseWeek(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, bigint];
  getSealPath(context: __compactRuntime.WitnessContext<Ledger, PS>,
              leaf_0: Uint8Array): [PS, { leaf: Uint8Array,
                                          path: { sibling: { field: bigint },
                                                  goes_left: boolean
                                                }[]
                                        }];
  local_secret_key(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getStorePath(context: __compactRuntime.WitnessContext<Ledger, PS>,
               pk_0: Uint8Array): [PS, { leaf: Uint8Array,
                                         path: { sibling: { field: bigint },
                                                 goes_left: boolean
                                               }[]
                                       }];
  getReceipt(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Receipt];
  getCustomerKey(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getCreditRand(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getCustomerSecret(context: __compactRuntime.WitnessContext<Ledger, PS>): [PS, Uint8Array];
  getCreditPath(context: __compactRuntime.WitnessContext<Ledger, PS>,
                leaf_0: Uint8Array): [PS, { leaf: Uint8Array,
                                            path: { sibling: { field: bigint },
                                                    goes_left: boolean
                                                  }[]
                                          }];
}

export type ImpureCircuits<PS> = {
  registerStore(context: __compactRuntime.CircuitContext<PS>,
                storePk_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  attestReceipt(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  submitPurchase(context: __compactRuntime.CircuitContext<PS>,
                 shareAmount_0: boolean,
                 shareDate_0: boolean,
                 ageBand_0: bigint,
                 avgBand_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  seed(context: __compactRuntime.CircuitContext<PS>,
       initMobile_0: bigint,
       initTablet_0: bigint,
       initComputer_0: bigint,
       initCamera_0: bigint,
       initAudio_0: bigint,
       initGaming_0: bigint,
       initShoes_0: bigint,
       initTops_0: bigint,
       initBottoms_0: bigint,
       initAccessories_0: bigint,
       initOuterwear_0: bigint,
       initGroceries_0: bigint,
       initRestaurant_0: bigint,
       initCafes_0: bigint,
       initFastfood_0: bigint,
       initLocalshops_0: bigint,
       initEquipment_0: bigint,
       initClothing_0: bigint,
       initFootwear_0: bigint,
       initSupplements_0: bigint,
       initFurniture_0: bigint,
       initAppliances_0: bigint,
       initDecor_0: bigint,
       initTools_0: bigint,
       initOther_0: bigint,
       totalElectronics_0: bigint,
       totalFashion_0: bigint,
       totalFood_0: bigint,
       totalSports_0: bigint,
       totalHome_0: bigint,
       grandTotal_0: bigint,
       ticketsUnder20Init_0: bigint,
       tickets20to50Init_0: bigint,
       tickets50to100Init_0: bigint,
       tickets100to300Init_0: bigint,
       ticketsOver300Init_0: bigint,
       sundayInit_0: bigint,
       mondayInit_0: bigint,
       tuesdayInit_0: bigint,
       wednesdayInit_0: bigint,
       thursdayInit_0: bigint,
       fridayInit_0: bigint,
       saturdayInit_0: bigint,
       age18to24Init_0: bigint,
       age25to34Init_0: bigint,
       age35to44Init_0: bigint,
       age45to54Init_0: bigint,
       age55to64Init_0: bigint,
       age65plusInit_0: bigint,
       avgUnder20Init_0: bigint,
       avg20to50Init_0: bigint,
       avg50to100Init_0: bigint,
       avg100to300Init_0: bigint,
       avgOver300Init_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  createCampaign(context: __compactRuntime.CircuitContext<PS>,
                 condition_0: Condition,
                 reward_0: Reward,
                 discount_0: bigint,
                 expiry_0: bigint): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  applyOffer(context: __compactRuntime.CircuitContext<PS>, campaignId_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  redeemCoupon(context: __compactRuntime.CircuitContext<PS>,
               campaignId_0: bigint,
               key_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  postReview(context: __compactRuntime.CircuitContext<PS>,
             store_0: Uint8Array,
             stars_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type ProvableCircuits<PS> = {
  registerStore(context: __compactRuntime.CircuitContext<PS>,
                storePk_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  attestReceipt(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  submitPurchase(context: __compactRuntime.CircuitContext<PS>,
                 shareAmount_0: boolean,
                 shareDate_0: boolean,
                 ageBand_0: bigint,
                 avgBand_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  seed(context: __compactRuntime.CircuitContext<PS>,
       initMobile_0: bigint,
       initTablet_0: bigint,
       initComputer_0: bigint,
       initCamera_0: bigint,
       initAudio_0: bigint,
       initGaming_0: bigint,
       initShoes_0: bigint,
       initTops_0: bigint,
       initBottoms_0: bigint,
       initAccessories_0: bigint,
       initOuterwear_0: bigint,
       initGroceries_0: bigint,
       initRestaurant_0: bigint,
       initCafes_0: bigint,
       initFastfood_0: bigint,
       initLocalshops_0: bigint,
       initEquipment_0: bigint,
       initClothing_0: bigint,
       initFootwear_0: bigint,
       initSupplements_0: bigint,
       initFurniture_0: bigint,
       initAppliances_0: bigint,
       initDecor_0: bigint,
       initTools_0: bigint,
       initOther_0: bigint,
       totalElectronics_0: bigint,
       totalFashion_0: bigint,
       totalFood_0: bigint,
       totalSports_0: bigint,
       totalHome_0: bigint,
       grandTotal_0: bigint,
       ticketsUnder20Init_0: bigint,
       tickets20to50Init_0: bigint,
       tickets50to100Init_0: bigint,
       tickets100to300Init_0: bigint,
       ticketsOver300Init_0: bigint,
       sundayInit_0: bigint,
       mondayInit_0: bigint,
       tuesdayInit_0: bigint,
       wednesdayInit_0: bigint,
       thursdayInit_0: bigint,
       fridayInit_0: bigint,
       saturdayInit_0: bigint,
       age18to24Init_0: bigint,
       age25to34Init_0: bigint,
       age35to44Init_0: bigint,
       age45to54Init_0: bigint,
       age55to64Init_0: bigint,
       age65plusInit_0: bigint,
       avgUnder20Init_0: bigint,
       avg20to50Init_0: bigint,
       avg50to100Init_0: bigint,
       avg100to300Init_0: bigint,
       avgOver300Init_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  createCampaign(context: __compactRuntime.CircuitContext<PS>,
                 condition_0: Condition,
                 reward_0: Reward,
                 discount_0: bigint,
                 expiry_0: bigint): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  applyOffer(context: __compactRuntime.CircuitContext<PS>, campaignId_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  redeemCoupon(context: __compactRuntime.CircuitContext<PS>,
               campaignId_0: bigint,
               key_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  postReview(context: __compactRuntime.CircuitContext<PS>,
             store_0: Uint8Array,
             stars_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type PureCircuits = {
  storePublicKey(sk_0: Uint8Array): Uint8Array;
  customerPublicKey(secret_0: Uint8Array): Uint8Array;
  receiptCommitment(r_0: Receipt): Uint8Array;
  creditCommitment(receipt_0: Uint8Array,
                   owner_0: Uint8Array,
                   rand_0: Uint8Array): Uint8Array;
  creditRand(secret_0: Uint8Array, receipt_0: Uint8Array): Uint8Array;
  couponKey(secret_0: Uint8Array, campaignId_0: bigint): Uint8Array;
  couponId(campaignId_0: bigint, key_0: Uint8Array): Uint8Array;
  meets(line_0: ReceiptLine,
        purchaseStore_0: Uint8Array,
        timestamp_0: bigint,
        campaignStore_0: Uint8Array,
        c_0: Condition): boolean;
  receiptMeets(r_0: Receipt, campaignStore_0: Uint8Array, c_0: Condition): boolean;
  receiptNullifier(r_0: Receipt): Uint8Array;
  ticketTotal(r_0: Receipt): bigint;
  amountBand(total_0: bigint): bigint;
  ticketBucket(r_0: Receipt): bigint;
}

export type Circuits<PS> = {
  storePublicKey(context: __compactRuntime.CircuitContext<PS>, sk_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  customerPublicKey(context: __compactRuntime.CircuitContext<PS>,
                    secret_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  receiptCommitment(context: __compactRuntime.CircuitContext<PS>, r_0: Receipt): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  creditCommitment(context: __compactRuntime.CircuitContext<PS>,
                   receipt_0: Uint8Array,
                   owner_0: Uint8Array,
                   rand_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  creditRand(context: __compactRuntime.CircuitContext<PS>,
             secret_0: Uint8Array,
             receipt_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  couponKey(context: __compactRuntime.CircuitContext<PS>,
            secret_0: Uint8Array,
            campaignId_0: bigint): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  couponId(context: __compactRuntime.CircuitContext<PS>,
           campaignId_0: bigint,
           key_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  meets(context: __compactRuntime.CircuitContext<PS>,
        line_0: ReceiptLine,
        purchaseStore_0: Uint8Array,
        timestamp_0: bigint,
        campaignStore_0: Uint8Array,
        c_0: Condition): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  receiptMeets(context: __compactRuntime.CircuitContext<PS>,
               r_0: Receipt,
               campaignStore_0: Uint8Array,
               c_0: Condition): Promise<__compactRuntime.CircuitResults<PS, boolean>>;
  registerStore(context: __compactRuntime.CircuitContext<PS>,
                storePk_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  attestReceipt(context: __compactRuntime.CircuitContext<PS>): Promise<__compactRuntime.CircuitResults<PS, []>>;
  receiptNullifier(context: __compactRuntime.CircuitContext<PS>, r_0: Receipt): Promise<__compactRuntime.CircuitResults<PS, Uint8Array>>;
  ticketTotal(context: __compactRuntime.CircuitContext<PS>, r_0: Receipt): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  amountBand(context: __compactRuntime.CircuitContext<PS>, total_0: bigint): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  ticketBucket(context: __compactRuntime.CircuitContext<PS>, r_0: Receipt): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  submitPurchase(context: __compactRuntime.CircuitContext<PS>,
                 shareAmount_0: boolean,
                 shareDate_0: boolean,
                 ageBand_0: bigint,
                 avgBand_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  seed(context: __compactRuntime.CircuitContext<PS>,
       initMobile_0: bigint,
       initTablet_0: bigint,
       initComputer_0: bigint,
       initCamera_0: bigint,
       initAudio_0: bigint,
       initGaming_0: bigint,
       initShoes_0: bigint,
       initTops_0: bigint,
       initBottoms_0: bigint,
       initAccessories_0: bigint,
       initOuterwear_0: bigint,
       initGroceries_0: bigint,
       initRestaurant_0: bigint,
       initCafes_0: bigint,
       initFastfood_0: bigint,
       initLocalshops_0: bigint,
       initEquipment_0: bigint,
       initClothing_0: bigint,
       initFootwear_0: bigint,
       initSupplements_0: bigint,
       initFurniture_0: bigint,
       initAppliances_0: bigint,
       initDecor_0: bigint,
       initTools_0: bigint,
       initOther_0: bigint,
       totalElectronics_0: bigint,
       totalFashion_0: bigint,
       totalFood_0: bigint,
       totalSports_0: bigint,
       totalHome_0: bigint,
       grandTotal_0: bigint,
       ticketsUnder20Init_0: bigint,
       tickets20to50Init_0: bigint,
       tickets50to100Init_0: bigint,
       tickets100to300Init_0: bigint,
       ticketsOver300Init_0: bigint,
       sundayInit_0: bigint,
       mondayInit_0: bigint,
       tuesdayInit_0: bigint,
       wednesdayInit_0: bigint,
       thursdayInit_0: bigint,
       fridayInit_0: bigint,
       saturdayInit_0: bigint,
       age18to24Init_0: bigint,
       age25to34Init_0: bigint,
       age35to44Init_0: bigint,
       age45to54Init_0: bigint,
       age55to64Init_0: bigint,
       age65plusInit_0: bigint,
       avgUnder20Init_0: bigint,
       avg20to50Init_0: bigint,
       avg50to100Init_0: bigint,
       avg100to300Init_0: bigint,
       avgOver300Init_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  createCampaign(context: __compactRuntime.CircuitContext<PS>,
                 condition_0: Condition,
                 reward_0: Reward,
                 discount_0: bigint,
                 expiry_0: bigint): Promise<__compactRuntime.CircuitResults<PS, bigint>>;
  applyOffer(context: __compactRuntime.CircuitContext<PS>, campaignId_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
  redeemCoupon(context: __compactRuntime.CircuitContext<PS>,
               campaignId_0: bigint,
               key_0: Uint8Array): Promise<__compactRuntime.CircuitResults<PS, []>>;
  postReview(context: __compactRuntime.CircuitContext<PS>,
             store_0: Uint8Array,
             stars_0: bigint): Promise<__compactRuntime.CircuitResults<PS, []>>;
}

export type Ledger = {
  readonly signalsElectronics: bigint;
  readonly signalsFashion: bigint;
  readonly signalsFood: bigint;
  readonly signalsSports: bigint;
  readonly signalsHome: bigint;
  readonly signalsOther: bigint;
  readonly signalsMobile: bigint;
  readonly signalsTablet: bigint;
  readonly signalsComputer: bigint;
  readonly signalsCamera: bigint;
  readonly signalsAudio: bigint;
  readonly signalsGaming: bigint;
  readonly signalsShoes: bigint;
  readonly signalsTops: bigint;
  readonly signalsBottoms: bigint;
  readonly signalsAccessories: bigint;
  readonly signalsOuterwear: bigint;
  readonly signalsGroceries: bigint;
  readonly signalsRestaurant: bigint;
  readonly signalsCafes: bigint;
  readonly signalsFastfood: bigint;
  readonly signalsLocalshops: bigint;
  readonly signalsEquipment: bigint;
  readonly signalsClothing: bigint;
  readonly signalsFootwear: bigint;
  readonly signalsSupplements: bigint;
  readonly signalsFurniture: bigint;
  readonly signalsAppliances: bigint;
  readonly signalsDecor: bigint;
  readonly signalsTools: bigint;
  readonly totalSignals: bigint;
  readonly campaignCount: bigint;
  readonly isSeeded: bigint;
  readonly admin: Uint8Array;
  registeredStores: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  sealedReceipts: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  usedReceipts: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  credits: {
    isFull(): boolean;
    checkRoot(rt_0: { field: bigint }): boolean;
    root(): __compactRuntime.MerkleTreeDigest;
    firstFree(): bigint;
    pathForLeaf(index_0: bigint, leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array>;
    findPathForLeaf(leaf_0: Uint8Array): __compactRuntime.MerkleTreePath<Uint8Array> | undefined;
    history(): Iterator<__compactRuntime.MerkleTreeDigest>
  };
  campaigns: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): Campaign;
    [Symbol.iterator](): Iterator<[bigint, Campaign]>
  };
  applications: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): { read(): bigint }
  };
  coupons: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  redeemedCoupons: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  reviewed: {
    isEmpty(): boolean;
    size(): bigint;
    member(elem_0: Uint8Array): boolean;
    [Symbol.iterator](): Iterator<Uint8Array>
  };
  storeReviews: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): { read(): bigint }
  };
  storeStars: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: Uint8Array): boolean;
    lookup(key_0: Uint8Array): { read(): bigint }
  };
  readonly ticketsUnder20: bigint;
  readonly tickets20to50: bigint;
  readonly tickets50to100: bigint;
  readonly tickets100to300: bigint;
  readonly ticketsOver300: bigint;
  readonly buysSunday: bigint;
  readonly buysMonday: bigint;
  readonly buysTuesday: bigint;
  readonly buysWednesday: bigint;
  readonly buysThursday: bigint;
  readonly buysFriday: bigint;
  readonly buysSaturday: bigint;
  readonly age18to24: bigint;
  readonly age25to34: bigint;
  readonly age35to44: bigint;
  readonly age45to54: bigint;
  readonly age55to64: bigint;
  readonly age65plus: bigint;
  readonly avgUnder20: bigint;
  readonly avg20to50: bigint;
  readonly avg50to100: bigint;
  readonly avg100to300: bigint;
  readonly avgOver300: bigint;
  unitsByDay: {
    isEmpty(): boolean;
    size(): bigint;
    member(key_0: bigint): boolean;
    lookup(key_0: bigint): { read(): bigint }
  };
}

export declare class Contract<PS = any, W extends Witnesses<PS> = Witnesses<PS>> {
  witnesses: W;
  circuits: Circuits<PS>;
  impureCircuits: ImpureCircuits<PS>;
  provableCircuits: ProvableCircuits<PS>;
  constructor(witnesses: W);
  initialState(context: __compactRuntime.ConstructorContext<PS>): Promise<__compactRuntime.ConstructorResult<PS>>;
}

export declare function ledger(state: __compactRuntime.StateValue | __compactRuntime.ChargedState): Ledger;
export declare const pureCircuits: PureCircuits;
export declare const expectedVk: Record<string, string>;
export declare const circuitSignatures: __compactRuntime.CircuitSignatures;
export declare const declaredInterfaces: __compactRuntime.DeclaredInterfaces;
