import * as __compactRuntime from '@midnight-ntwrk/compact-runtime';
__compactRuntime.checkRuntimeVersion('0.21.0');

export var Subcategory;
(function (Subcategory) {
  Subcategory[Subcategory['mobile'] = 0] = 'mobile';
  Subcategory[Subcategory['tablet'] = 1] = 'tablet';
  Subcategory[Subcategory['computer'] = 2] = 'computer';
  Subcategory[Subcategory['camera'] = 3] = 'camera';
  Subcategory[Subcategory['audio'] = 4] = 'audio';
  Subcategory[Subcategory['gaming'] = 5] = 'gaming';
  Subcategory[Subcategory['shoes'] = 6] = 'shoes';
  Subcategory[Subcategory['tops'] = 7] = 'tops';
  Subcategory[Subcategory['bottoms'] = 8] = 'bottoms';
  Subcategory[Subcategory['accessories'] = 9] = 'accessories';
  Subcategory[Subcategory['outerwear'] = 10] = 'outerwear';
  Subcategory[Subcategory['groceries'] = 11] = 'groceries';
  Subcategory[Subcategory['restaurant'] = 12] = 'restaurant';
  Subcategory[Subcategory['cafes'] = 13] = 'cafes';
  Subcategory[Subcategory['fastfood'] = 14] = 'fastfood';
  Subcategory[Subcategory['localshops'] = 15] = 'localshops';
  Subcategory[Subcategory['equipment'] = 16] = 'equipment';
  Subcategory[Subcategory['clothing'] = 17] = 'clothing';
  Subcategory[Subcategory['footwear'] = 18] = 'footwear';
  Subcategory[Subcategory['supplements'] = 19] = 'supplements';
  Subcategory[Subcategory['furniture'] = 20] = 'furniture';
  Subcategory[Subcategory['appliances'] = 21] = 'appliances';
  Subcategory[Subcategory['decor'] = 22] = 'decor';
  Subcategory[Subcategory['tools'] = 23] = 'tools';
  Subcategory[Subcategory['other'] = 24] = 'other';
})(Subcategory || (Subcategory = {}));

export var Color;
(function (Color) {
  Color[Color['none'] = 0] = 'none';
  Color[Color['black'] = 1] = 'black';
  Color[Color['white'] = 2] = 'white';
  Color[Color['grey'] = 3] = 'grey';
  Color[Color['blue'] = 4] = 'blue';
  Color[Color['red'] = 5] = 'red';
  Color[Color['green'] = 6] = 'green';
  Color[Color['yellow'] = 7] = 'yellow';
  Color[Color['orange'] = 8] = 'orange';
  Color[Color['pink'] = 9] = 'pink';
  Color[Color['purple'] = 10] = 'purple';
  Color[Color['brown'] = 11] = 'brown';
  Color[Color['beige'] = 12] = 'beige';
  Color[Color['multicolor'] = 13] = 'multicolor';
})(Color || (Color = {}));

export var SizeScale;
(function (SizeScale) {
  SizeScale[SizeScale['none'] = 0] = 'none';
  SizeScale[SizeScale['shoe'] = 1] = 'shoe';
  SizeScale[SizeScale['apparel'] = 2] = 'apparel';
})(SizeScale || (SizeScale = {}));

export var StoreRule;
(function (StoreRule) {
  StoreRule[StoreRule['any'] = 0] = 'any';
  StoreRule[StoreRule['same'] = 1] = 'same';
  StoreRule[StoreRule['other'] = 2] = 'other';
})(StoreRule || (StoreRule = {}));

const _descriptor_0 = new __compactRuntime.CompactTypeUnsignedInteger(18446744073709551615n, 8);

const _descriptor_1 = new __compactRuntime.CompactTypeBytes(32);

const _descriptor_2 = __compactRuntime.CompactTypeBoolean;

const _descriptor_3 = new __compactRuntime.CompactTypeEnum(24, 1);

class _Maybe_0 {
  alignment() {
    return _descriptor_2.alignment().concat(_descriptor_3.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_2.fromValue(value_0),
      value: _descriptor_3.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.is_some).concat(_descriptor_3.toValue(value_0.value));
  }
}

const _descriptor_4 = new _Maybe_0();

const _descriptor_5 = new __compactRuntime.CompactTypeEnum(13, 1);

class _Maybe_1 {
  alignment() {
    return _descriptor_2.alignment().concat(_descriptor_5.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_2.fromValue(value_0),
      value: _descriptor_5.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.is_some).concat(_descriptor_5.toValue(value_0.value));
  }
}

const _descriptor_6 = new _Maybe_1();

const _descriptor_7 = new __compactRuntime.CompactTypeEnum(2, 1);

const _descriptor_8 = new __compactRuntime.CompactTypeUnsignedInteger(255n, 1);

const _descriptor_9 = new __compactRuntime.CompactTypeEnum(2, 1);

class _Condition_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_6.alignment().concat(_descriptor_7.alignment().concat(_descriptor_8.alignment().concat(_descriptor_8.alignment().concat(_descriptor_0.alignment().concat(_descriptor_0.alignment().concat(_descriptor_9.alignment())))))));
  }
  fromValue(value_0) {
    return {
      subcategory: _descriptor_4.fromValue(value_0),
      color: _descriptor_6.fromValue(value_0),
      sizeScale: _descriptor_7.fromValue(value_0),
      sizeMin: _descriptor_8.fromValue(value_0),
      sizeMax: _descriptor_8.fromValue(value_0),
      minAmount: _descriptor_0.fromValue(value_0),
      purchasedAfter: _descriptor_0.fromValue(value_0),
      store: _descriptor_9.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.subcategory).concat(_descriptor_6.toValue(value_0.color).concat(_descriptor_7.toValue(value_0.sizeScale).concat(_descriptor_8.toValue(value_0.sizeMin).concat(_descriptor_8.toValue(value_0.sizeMax).concat(_descriptor_0.toValue(value_0.minAmount).concat(_descriptor_0.toValue(value_0.purchasedAfter).concat(_descriptor_9.toValue(value_0.store))))))));
  }
}

const _descriptor_10 = new _Condition_0();

class _Reward_0 {
  alignment() {
    return _descriptor_4.alignment().concat(_descriptor_6.alignment());
  }
  fromValue(value_0) {
    return {
      subcategory: _descriptor_4.fromValue(value_0),
      color: _descriptor_6.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_4.toValue(value_0.subcategory).concat(_descriptor_6.toValue(value_0.color));
  }
}

const _descriptor_11 = new _Reward_0();

class _Campaign_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_10.alignment().concat(_descriptor_11.alignment().concat(_descriptor_8.alignment().concat(_descriptor_0.alignment()))));
  }
  fromValue(value_0) {
    return {
      store: _descriptor_1.fromValue(value_0),
      condition: _descriptor_10.fromValue(value_0),
      reward: _descriptor_11.fromValue(value_0),
      discount: _descriptor_8.fromValue(value_0),
      expiry: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.store).concat(_descriptor_10.toValue(value_0.condition).concat(_descriptor_11.toValue(value_0.reward).concat(_descriptor_8.toValue(value_0.discount).concat(_descriptor_0.toValue(value_0.expiry)))));
  }
}

const _descriptor_12 = new _Campaign_0();

const _descriptor_13 = new __compactRuntime.CompactTypeUnsignedInteger(65535n, 2);

const _descriptor_14 = __compactRuntime.CompactTypeField;

class _MerkleTreeDigest_0 {
  alignment() {
    return _descriptor_14.alignment();
  }
  fromValue(value_0) {
    return {
      field: _descriptor_14.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_14.toValue(value_0.field);
  }
}

const _descriptor_15 = new _MerkleTreeDigest_0();

class _ReceiptLine_0 {
  alignment() {
    return _descriptor_3.alignment().concat(_descriptor_5.alignment().concat(_descriptor_7.alignment().concat(_descriptor_8.alignment().concat(_descriptor_13.alignment().concat(_descriptor_0.alignment())))));
  }
  fromValue(value_0) {
    return {
      subcategory: _descriptor_3.fromValue(value_0),
      color: _descriptor_5.fromValue(value_0),
      sizeScale: _descriptor_7.fromValue(value_0),
      size: _descriptor_8.fromValue(value_0),
      qty: _descriptor_13.fromValue(value_0),
      amount: _descriptor_0.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_3.toValue(value_0.subcategory).concat(_descriptor_5.toValue(value_0.color).concat(_descriptor_7.toValue(value_0.sizeScale).concat(_descriptor_8.toValue(value_0.size).concat(_descriptor_13.toValue(value_0.qty).concat(_descriptor_0.toValue(value_0.amount))))));
  }
}

const _descriptor_16 = new _ReceiptLine_0();

const _descriptor_17 = new __compactRuntime.CompactTypeVector(8, _descriptor_16);

class _Receipt_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_17.alignment().concat(_descriptor_8.alignment().concat(_descriptor_0.alignment().concat(_descriptor_1.alignment()))));
  }
  fromValue(value_0) {
    return {
      store: _descriptor_1.fromValue(value_0),
      lines: _descriptor_17.fromValue(value_0),
      lineCount: _descriptor_8.fromValue(value_0),
      timestamp: _descriptor_0.fromValue(value_0),
      nonce: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.store).concat(_descriptor_17.toValue(value_0.lines).concat(_descriptor_8.toValue(value_0.lineCount).concat(_descriptor_0.toValue(value_0.timestamp).concat(_descriptor_1.toValue(value_0.nonce)))));
  }
}

const _descriptor_18 = new _Receipt_0();

class _tuple_0 {
  alignment() {
    return _descriptor_18.alignment().concat(_descriptor_1.alignment());
  }
  fromValue(value_0) {
    return [
      _descriptor_18.fromValue(value_0),
      _descriptor_1.fromValue(value_0)
    ]
  }
  toValue(value_0) {
    return _descriptor_18.toValue(value_0[0]).concat(_descriptor_1.toValue(value_0[1]));
  }
}

const _descriptor_19 = new _tuple_0();

const _descriptor_20 = new __compactRuntime.CompactTypeUnsignedInteger(340282366920938463463374607431768211455n, 16);

class _MerkleTreePathEntry_0 {
  alignment() {
    return _descriptor_15.alignment().concat(_descriptor_2.alignment());
  }
  fromValue(value_0) {
    return {
      sibling: _descriptor_15.fromValue(value_0),
      goes_left: _descriptor_2.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_15.toValue(value_0.sibling).concat(_descriptor_2.toValue(value_0.goes_left));
  }
}

const _descriptor_21 = new _MerkleTreePathEntry_0();

const _descriptor_22 = new __compactRuntime.CompactTypeVector(20, _descriptor_21);

class _MerkleTreePath_0 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_22.alignment());
  }
  fromValue(value_0) {
    return {
      leaf: _descriptor_1.fromValue(value_0),
      path: _descriptor_22.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.leaf).concat(_descriptor_22.toValue(value_0.path));
  }
}

const _descriptor_23 = new _MerkleTreePath_0();

const _descriptor_24 = new __compactRuntime.CompactTypeVector(10, _descriptor_21);

class _MerkleTreePath_1 {
  alignment() {
    return _descriptor_1.alignment().concat(_descriptor_24.alignment());
  }
  fromValue(value_0) {
    return {
      leaf: _descriptor_1.fromValue(value_0),
      path: _descriptor_24.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.leaf).concat(_descriptor_24.toValue(value_0.path));
  }
}

const _descriptor_25 = new _MerkleTreePath_1();

const _descriptor_26 = new __compactRuntime.CompactTypeUnsignedInteger(4294967295n, 4);

const _descriptor_27 = new __compactRuntime.CompactTypeVector(2, _descriptor_1);

const _descriptor_28 = new __compactRuntime.CompactTypeBytes(6);

class _LeafPreimage_0 {
  alignment() {
    return _descriptor_28.alignment().concat(_descriptor_1.alignment());
  }
  fromValue(value_0) {
    return {
      domain_sep: _descriptor_28.fromValue(value_0),
      data: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_28.toValue(value_0.domain_sep).concat(_descriptor_1.toValue(value_0.data));
  }
}

const _descriptor_29 = new _LeafPreimage_0();

const _descriptor_30 = new __compactRuntime.CompactTypeVector(3, _descriptor_1);

const _descriptor_31 = new __compactRuntime.CompactTypeVector(2, _descriptor_14);

class _Either_0 {
  alignment() {
    return _descriptor_2.alignment().concat(_descriptor_1.alignment().concat(_descriptor_1.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_2.fromValue(value_0),
      left: _descriptor_1.fromValue(value_0),
      right: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.is_left).concat(_descriptor_1.toValue(value_0.left).concat(_descriptor_1.toValue(value_0.right)));
  }
}

const _descriptor_32 = new _Either_0();

class _ContractAddress_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.bytes);
  }
}

const _descriptor_33 = new _ContractAddress_0();

class _UserAddress_0 {
  alignment() {
    return _descriptor_1.alignment();
  }
  fromValue(value_0) {
    return {
      bytes: _descriptor_1.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_1.toValue(value_0.bytes);
  }
}

const _descriptor_34 = new _UserAddress_0();

class _Either_1 {
  alignment() {
    return _descriptor_2.alignment().concat(_descriptor_33.alignment().concat(_descriptor_34.alignment()));
  }
  fromValue(value_0) {
    return {
      is_left: _descriptor_2.fromValue(value_0),
      left: _descriptor_33.fromValue(value_0),
      right: _descriptor_34.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.is_left).concat(_descriptor_33.toValue(value_0.left).concat(_descriptor_34.toValue(value_0.right)));
  }
}

const _descriptor_35 = new _Either_1();

class _Maybe_2 {
  alignment() {
    return _descriptor_2.alignment().concat(_descriptor_35.alignment());
  }
  fromValue(value_0) {
    return {
      is_some: _descriptor_2.fromValue(value_0),
      value: _descriptor_35.fromValue(value_0)
    }
  }
  toValue(value_0) {
    return _descriptor_2.toValue(value_0.is_some).concat(_descriptor_35.toValue(value_0.value));
  }
}

const _descriptor_36 = new _Maybe_2();

export class Contract {
  witnesses;
  constructor(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract constructor: expected 1 argument, received ${args_0.length}`);
    }
    const witnesses_0 = args_0[0];
    if (typeof(witnesses_0) !== 'object') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor is not an object');
    }
    if (typeof(witnesses_0.getPurchaseDay) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getPurchaseDay');
    }
    if (typeof(witnesses_0.getPurchaseWeek) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getPurchaseWeek');
    }
    if (typeof(witnesses_0.getSealPath) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getSealPath');
    }
    if (typeof(witnesses_0.local_secret_key) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named local_secret_key');
    }
    if (typeof(witnesses_0.getStorePath) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getStorePath');
    }
    if (typeof(witnesses_0.getReceipt) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getReceipt');
    }
    if (typeof(witnesses_0.getCustomerKey) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getCustomerKey');
    }
    if (typeof(witnesses_0.getCreditRand) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getCreditRand');
    }
    if (typeof(witnesses_0.getCustomerSecret) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getCustomerSecret');
    }
    if (typeof(witnesses_0.getCreditPath) !== 'function') {
      throw new __compactRuntime.CompactError('first (witnesses) argument to Contract constructor does not contain a function-valued field named getCreditPath');
    }
    this.witnesses = witnesses_0;
    this.circuits = {
      async storePublicKey(context, ...args_1) {
        return { result: pureCircuits.storePublicKey(...args_1), context };
      },
      async customerPublicKey(context, ...args_1) {
        return { result: pureCircuits.customerPublicKey(...args_1), context };
      },
      async receiptCommitment(context, ...args_1) {
        return { result: pureCircuits.receiptCommitment(...args_1), context };
      },
      async creditCommitment(context, ...args_1) {
        return { result: pureCircuits.creditCommitment(...args_1), context };
      },
      async creditRand(context, ...args_1) {
        return { result: pureCircuits.creditRand(...args_1), context };
      },
      async couponKey(context, ...args_1) {
        return { result: pureCircuits.couponKey(...args_1), context };
      },
      async couponId(context, ...args_1) {
        return { result: pureCircuits.couponId(...args_1), context };
      },
      async meets(context, ...args_1) {
        return { result: pureCircuits.meets(...args_1), context };
      },
      async receiptMeets(context, ...args_1) {
        return { result: pureCircuits.receiptMeets(...args_1), context };
      },
      registerStore: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`registerStore: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const storePk_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('registerStore',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 336 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(storePk_0.buffer instanceof ArrayBuffer && storePk_0.BYTES_PER_ELEMENT === 1 && storePk_0.length === 32)) {
          __compactRuntime.typeError('registerStore',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 336 char 1',
                                     'Bytes<32>',
                                     storePk_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(storePk_0),
            alignment: _descriptor_1.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._registerStore_0(context,
                                                     partialProofData,
                                                     storePk_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      attestReceipt: async (...args_1) => {
        if (args_1.length !== 1) {
          throw new __compactRuntime.CompactError(`attestReceipt: expected 1 argument (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('attestReceipt',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 362 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: { value: [], alignment: [] },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._attestReceipt_0(context, partialProofData);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      async receiptNullifier(context, ...args_1) {
        return { result: pureCircuits.receiptNullifier(...args_1), context };
      },
      async ticketTotal(context, ...args_1) {
        return { result: pureCircuits.ticketTotal(...args_1), context };
      },
      async amountBand(context, ...args_1) {
        return { result: pureCircuits.amountBand(...args_1), context };
      },
      async ticketBucket(context, ...args_1) {
        return { result: pureCircuits.ticketBucket(...args_1), context };
      },
      submitPurchase: async (...args_1) => {
        if (args_1.length !== 5) {
          throw new __compactRuntime.CompactError(`submitPurchase: expected 5 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const shareAmount_0 = args_1[1];
        const shareDate_0 = args_1[2];
        const ageBand_0 = args_1[3];
        const avgBand_0 = args_1[4];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('submitPurchase',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 520 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(shareAmount_0) === 'boolean')) {
          __compactRuntime.typeError('submitPurchase',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 520 char 1',
                                     'Boolean',
                                     shareAmount_0)
        }
        if (!(typeof(shareDate_0) === 'boolean')) {
          __compactRuntime.typeError('submitPurchase',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'aegis.compact line 520 char 1',
                                     'Boolean',
                                     shareDate_0)
        }
        if (!(typeof(ageBand_0) === 'bigint' && ageBand_0 >= 0n && ageBand_0 <= 255n)) {
          __compactRuntime.typeError('submitPurchase',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'aegis.compact line 520 char 1',
                                     'Uint<0..256>',
                                     ageBand_0)
        }
        if (!(typeof(avgBand_0) === 'bigint' && avgBand_0 >= 0n && avgBand_0 <= 255n)) {
          __compactRuntime.typeError('submitPurchase',
                                     'argument 4 (argument 5 as invoked from Typescript)',
                                     'aegis.compact line 520 char 1',
                                     'Uint<0..256>',
                                     avgBand_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_2.toValue(shareAmount_0).concat(_descriptor_2.toValue(shareDate_0).concat(_descriptor_8.toValue(ageBand_0).concat(_descriptor_8.toValue(avgBand_0)))),
            alignment: _descriptor_2.alignment().concat(_descriptor_2.alignment().concat(_descriptor_8.alignment().concat(_descriptor_8.alignment())))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._submitPurchase_0(context,
                                                      partialProofData,
                                                      shareAmount_0,
                                                      shareDate_0,
                                                      ageBand_0,
                                                      avgBand_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      seed: async (...args_1) => {
        if (args_1.length !== 55) {
          throw new __compactRuntime.CompactError(`seed: expected 55 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const initMobile_0 = args_1[1];
        const initTablet_0 = args_1[2];
        const initComputer_0 = args_1[3];
        const initCamera_0 = args_1[4];
        const initAudio_0 = args_1[5];
        const initGaming_0 = args_1[6];
        const initShoes_0 = args_1[7];
        const initTops_0 = args_1[8];
        const initBottoms_0 = args_1[9];
        const initAccessories_0 = args_1[10];
        const initOuterwear_0 = args_1[11];
        const initGroceries_0 = args_1[12];
        const initRestaurant_0 = args_1[13];
        const initCafes_0 = args_1[14];
        const initFastfood_0 = args_1[15];
        const initLocalshops_0 = args_1[16];
        const initEquipment_0 = args_1[17];
        const initClothing_0 = args_1[18];
        const initFootwear_0 = args_1[19];
        const initSupplements_0 = args_1[20];
        const initFurniture_0 = args_1[21];
        const initAppliances_0 = args_1[22];
        const initDecor_0 = args_1[23];
        const initTools_0 = args_1[24];
        const initOther_0 = args_1[25];
        const totalElectronics_0 = args_1[26];
        const totalFashion_0 = args_1[27];
        const totalFood_0 = args_1[28];
        const totalSports_0 = args_1[29];
        const totalHome_0 = args_1[30];
        const grandTotal_0 = args_1[31];
        const ticketsUnder20Init_0 = args_1[32];
        const tickets20to50Init_0 = args_1[33];
        const tickets50to100Init_0 = args_1[34];
        const tickets100to300Init_0 = args_1[35];
        const ticketsOver300Init_0 = args_1[36];
        const sundayInit_0 = args_1[37];
        const mondayInit_0 = args_1[38];
        const tuesdayInit_0 = args_1[39];
        const wednesdayInit_0 = args_1[40];
        const thursdayInit_0 = args_1[41];
        const fridayInit_0 = args_1[42];
        const saturdayInit_0 = args_1[43];
        const age18to24Init_0 = args_1[44];
        const age25to34Init_0 = args_1[45];
        const age35to44Init_0 = args_1[46];
        const age45to54Init_0 = args_1[47];
        const age55to64Init_0 = args_1[48];
        const age65plusInit_0 = args_1[49];
        const avgUnder20Init_0 = args_1[50];
        const avg20to50Init_0 = args_1[51];
        const avg50to100Init_0 = args_1[52];
        const avg100to300Init_0 = args_1[53];
        const avgOver300Init_0 = args_1[54];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('seed',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(initMobile_0) === 'bigint' && initMobile_0 >= 0n && initMobile_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initMobile_0)
        }
        if (!(typeof(initTablet_0) === 'bigint' && initTablet_0 >= 0n && initTablet_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initTablet_0)
        }
        if (!(typeof(initComputer_0) === 'bigint' && initComputer_0 >= 0n && initComputer_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initComputer_0)
        }
        if (!(typeof(initCamera_0) === 'bigint' && initCamera_0 >= 0n && initCamera_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 4 (argument 5 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initCamera_0)
        }
        if (!(typeof(initAudio_0) === 'bigint' && initAudio_0 >= 0n && initAudio_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 5 (argument 6 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initAudio_0)
        }
        if (!(typeof(initGaming_0) === 'bigint' && initGaming_0 >= 0n && initGaming_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 6 (argument 7 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initGaming_0)
        }
        if (!(typeof(initShoes_0) === 'bigint' && initShoes_0 >= 0n && initShoes_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 7 (argument 8 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initShoes_0)
        }
        if (!(typeof(initTops_0) === 'bigint' && initTops_0 >= 0n && initTops_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 8 (argument 9 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initTops_0)
        }
        if (!(typeof(initBottoms_0) === 'bigint' && initBottoms_0 >= 0n && initBottoms_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 9 (argument 10 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initBottoms_0)
        }
        if (!(typeof(initAccessories_0) === 'bigint' && initAccessories_0 >= 0n && initAccessories_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 10 (argument 11 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initAccessories_0)
        }
        if (!(typeof(initOuterwear_0) === 'bigint' && initOuterwear_0 >= 0n && initOuterwear_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 11 (argument 12 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initOuterwear_0)
        }
        if (!(typeof(initGroceries_0) === 'bigint' && initGroceries_0 >= 0n && initGroceries_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 12 (argument 13 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initGroceries_0)
        }
        if (!(typeof(initRestaurant_0) === 'bigint' && initRestaurant_0 >= 0n && initRestaurant_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 13 (argument 14 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initRestaurant_0)
        }
        if (!(typeof(initCafes_0) === 'bigint' && initCafes_0 >= 0n && initCafes_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 14 (argument 15 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initCafes_0)
        }
        if (!(typeof(initFastfood_0) === 'bigint' && initFastfood_0 >= 0n && initFastfood_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 15 (argument 16 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initFastfood_0)
        }
        if (!(typeof(initLocalshops_0) === 'bigint' && initLocalshops_0 >= 0n && initLocalshops_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 16 (argument 17 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initLocalshops_0)
        }
        if (!(typeof(initEquipment_0) === 'bigint' && initEquipment_0 >= 0n && initEquipment_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 17 (argument 18 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initEquipment_0)
        }
        if (!(typeof(initClothing_0) === 'bigint' && initClothing_0 >= 0n && initClothing_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 18 (argument 19 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initClothing_0)
        }
        if (!(typeof(initFootwear_0) === 'bigint' && initFootwear_0 >= 0n && initFootwear_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 19 (argument 20 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initFootwear_0)
        }
        if (!(typeof(initSupplements_0) === 'bigint' && initSupplements_0 >= 0n && initSupplements_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 20 (argument 21 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initSupplements_0)
        }
        if (!(typeof(initFurniture_0) === 'bigint' && initFurniture_0 >= 0n && initFurniture_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 21 (argument 22 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initFurniture_0)
        }
        if (!(typeof(initAppliances_0) === 'bigint' && initAppliances_0 >= 0n && initAppliances_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 22 (argument 23 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initAppliances_0)
        }
        if (!(typeof(initDecor_0) === 'bigint' && initDecor_0 >= 0n && initDecor_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 23 (argument 24 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initDecor_0)
        }
        if (!(typeof(initTools_0) === 'bigint' && initTools_0 >= 0n && initTools_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 24 (argument 25 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initTools_0)
        }
        if (!(typeof(initOther_0) === 'bigint' && initOther_0 >= 0n && initOther_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 25 (argument 26 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     initOther_0)
        }
        if (!(typeof(totalElectronics_0) === 'bigint' && totalElectronics_0 >= 0n && totalElectronics_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 26 (argument 27 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     totalElectronics_0)
        }
        if (!(typeof(totalFashion_0) === 'bigint' && totalFashion_0 >= 0n && totalFashion_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 27 (argument 28 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     totalFashion_0)
        }
        if (!(typeof(totalFood_0) === 'bigint' && totalFood_0 >= 0n && totalFood_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 28 (argument 29 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     totalFood_0)
        }
        if (!(typeof(totalSports_0) === 'bigint' && totalSports_0 >= 0n && totalSports_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 29 (argument 30 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     totalSports_0)
        }
        if (!(typeof(totalHome_0) === 'bigint' && totalHome_0 >= 0n && totalHome_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 30 (argument 31 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     totalHome_0)
        }
        if (!(typeof(grandTotal_0) === 'bigint' && grandTotal_0 >= 0n && grandTotal_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 31 (argument 32 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     grandTotal_0)
        }
        if (!(typeof(ticketsUnder20Init_0) === 'bigint' && ticketsUnder20Init_0 >= 0n && ticketsUnder20Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 32 (argument 33 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     ticketsUnder20Init_0)
        }
        if (!(typeof(tickets20to50Init_0) === 'bigint' && tickets20to50Init_0 >= 0n && tickets20to50Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 33 (argument 34 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     tickets20to50Init_0)
        }
        if (!(typeof(tickets50to100Init_0) === 'bigint' && tickets50to100Init_0 >= 0n && tickets50to100Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 34 (argument 35 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     tickets50to100Init_0)
        }
        if (!(typeof(tickets100to300Init_0) === 'bigint' && tickets100to300Init_0 >= 0n && tickets100to300Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 35 (argument 36 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     tickets100to300Init_0)
        }
        if (!(typeof(ticketsOver300Init_0) === 'bigint' && ticketsOver300Init_0 >= 0n && ticketsOver300Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 36 (argument 37 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     ticketsOver300Init_0)
        }
        if (!(typeof(sundayInit_0) === 'bigint' && sundayInit_0 >= 0n && sundayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 37 (argument 38 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     sundayInit_0)
        }
        if (!(typeof(mondayInit_0) === 'bigint' && mondayInit_0 >= 0n && mondayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 38 (argument 39 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     mondayInit_0)
        }
        if (!(typeof(tuesdayInit_0) === 'bigint' && tuesdayInit_0 >= 0n && tuesdayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 39 (argument 40 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     tuesdayInit_0)
        }
        if (!(typeof(wednesdayInit_0) === 'bigint' && wednesdayInit_0 >= 0n && wednesdayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 40 (argument 41 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     wednesdayInit_0)
        }
        if (!(typeof(thursdayInit_0) === 'bigint' && thursdayInit_0 >= 0n && thursdayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 41 (argument 42 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     thursdayInit_0)
        }
        if (!(typeof(fridayInit_0) === 'bigint' && fridayInit_0 >= 0n && fridayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 42 (argument 43 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     fridayInit_0)
        }
        if (!(typeof(saturdayInit_0) === 'bigint' && saturdayInit_0 >= 0n && saturdayInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 43 (argument 44 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     saturdayInit_0)
        }
        if (!(typeof(age18to24Init_0) === 'bigint' && age18to24Init_0 >= 0n && age18to24Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 44 (argument 45 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age18to24Init_0)
        }
        if (!(typeof(age25to34Init_0) === 'bigint' && age25to34Init_0 >= 0n && age25to34Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 45 (argument 46 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age25to34Init_0)
        }
        if (!(typeof(age35to44Init_0) === 'bigint' && age35to44Init_0 >= 0n && age35to44Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 46 (argument 47 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age35to44Init_0)
        }
        if (!(typeof(age45to54Init_0) === 'bigint' && age45to54Init_0 >= 0n && age45to54Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 47 (argument 48 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age45to54Init_0)
        }
        if (!(typeof(age55to64Init_0) === 'bigint' && age55to64Init_0 >= 0n && age55to64Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 48 (argument 49 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age55to64Init_0)
        }
        if (!(typeof(age65plusInit_0) === 'bigint' && age65plusInit_0 >= 0n && age65plusInit_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 49 (argument 50 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     age65plusInit_0)
        }
        if (!(typeof(avgUnder20Init_0) === 'bigint' && avgUnder20Init_0 >= 0n && avgUnder20Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 50 (argument 51 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     avgUnder20Init_0)
        }
        if (!(typeof(avg20to50Init_0) === 'bigint' && avg20to50Init_0 >= 0n && avg20to50Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 51 (argument 52 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     avg20to50Init_0)
        }
        if (!(typeof(avg50to100Init_0) === 'bigint' && avg50to100Init_0 >= 0n && avg50to100Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 52 (argument 53 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     avg50to100Init_0)
        }
        if (!(typeof(avg100to300Init_0) === 'bigint' && avg100to300Init_0 >= 0n && avg100to300Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 53 (argument 54 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     avg100to300Init_0)
        }
        if (!(typeof(avgOver300Init_0) === 'bigint' && avgOver300Init_0 >= 0n && avgOver300Init_0 <= 65535n)) {
          __compactRuntime.typeError('seed',
                                     'argument 54 (argument 55 as invoked from Typescript)',
                                     'aegis.compact line 598 char 1',
                                     'Uint<0..65536>',
                                     avgOver300Init_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_13.toValue(initMobile_0).concat(_descriptor_13.toValue(initTablet_0).concat(_descriptor_13.toValue(initComputer_0).concat(_descriptor_13.toValue(initCamera_0).concat(_descriptor_13.toValue(initAudio_0).concat(_descriptor_13.toValue(initGaming_0).concat(_descriptor_13.toValue(initShoes_0).concat(_descriptor_13.toValue(initTops_0).concat(_descriptor_13.toValue(initBottoms_0).concat(_descriptor_13.toValue(initAccessories_0).concat(_descriptor_13.toValue(initOuterwear_0).concat(_descriptor_13.toValue(initGroceries_0).concat(_descriptor_13.toValue(initRestaurant_0).concat(_descriptor_13.toValue(initCafes_0).concat(_descriptor_13.toValue(initFastfood_0).concat(_descriptor_13.toValue(initLocalshops_0).concat(_descriptor_13.toValue(initEquipment_0).concat(_descriptor_13.toValue(initClothing_0).concat(_descriptor_13.toValue(initFootwear_0).concat(_descriptor_13.toValue(initSupplements_0).concat(_descriptor_13.toValue(initFurniture_0).concat(_descriptor_13.toValue(initAppliances_0).concat(_descriptor_13.toValue(initDecor_0).concat(_descriptor_13.toValue(initTools_0).concat(_descriptor_13.toValue(initOther_0).concat(_descriptor_13.toValue(totalElectronics_0).concat(_descriptor_13.toValue(totalFashion_0).concat(_descriptor_13.toValue(totalFood_0).concat(_descriptor_13.toValue(totalSports_0).concat(_descriptor_13.toValue(totalHome_0).concat(_descriptor_13.toValue(grandTotal_0).concat(_descriptor_13.toValue(ticketsUnder20Init_0).concat(_descriptor_13.toValue(tickets20to50Init_0).concat(_descriptor_13.toValue(tickets50to100Init_0).concat(_descriptor_13.toValue(tickets100to300Init_0).concat(_descriptor_13.toValue(ticketsOver300Init_0).concat(_descriptor_13.toValue(sundayInit_0).concat(_descriptor_13.toValue(mondayInit_0).concat(_descriptor_13.toValue(tuesdayInit_0).concat(_descriptor_13.toValue(wednesdayInit_0).concat(_descriptor_13.toValue(thursdayInit_0).concat(_descriptor_13.toValue(fridayInit_0).concat(_descriptor_13.toValue(saturdayInit_0).concat(_descriptor_13.toValue(age18to24Init_0).concat(_descriptor_13.toValue(age25to34Init_0).concat(_descriptor_13.toValue(age35to44Init_0).concat(_descriptor_13.toValue(age45to54Init_0).concat(_descriptor_13.toValue(age55to64Init_0).concat(_descriptor_13.toValue(age65plusInit_0).concat(_descriptor_13.toValue(avgUnder20Init_0).concat(_descriptor_13.toValue(avg20to50Init_0).concat(_descriptor_13.toValue(avg50to100Init_0).concat(_descriptor_13.toValue(avg100to300Init_0).concat(_descriptor_13.toValue(avgOver300Init_0)))))))))))))))))))))))))))))))))))))))))))))))))))))),
            alignment: _descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment().concat(_descriptor_13.alignment())))))))))))))))))))))))))))))))))))))))))))))))))))))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._seed_0(context,
                                            partialProofData,
                                            initMobile_0,
                                            initTablet_0,
                                            initComputer_0,
                                            initCamera_0,
                                            initAudio_0,
                                            initGaming_0,
                                            initShoes_0,
                                            initTops_0,
                                            initBottoms_0,
                                            initAccessories_0,
                                            initOuterwear_0,
                                            initGroceries_0,
                                            initRestaurant_0,
                                            initCafes_0,
                                            initFastfood_0,
                                            initLocalshops_0,
                                            initEquipment_0,
                                            initClothing_0,
                                            initFootwear_0,
                                            initSupplements_0,
                                            initFurniture_0,
                                            initAppliances_0,
                                            initDecor_0,
                                            initTools_0,
                                            initOther_0,
                                            totalElectronics_0,
                                            totalFashion_0,
                                            totalFood_0,
                                            totalSports_0,
                                            totalHome_0,
                                            grandTotal_0,
                                            ticketsUnder20Init_0,
                                            tickets20to50Init_0,
                                            tickets50to100Init_0,
                                            tickets100to300Init_0,
                                            ticketsOver300Init_0,
                                            sundayInit_0,
                                            mondayInit_0,
                                            tuesdayInit_0,
                                            wednesdayInit_0,
                                            thursdayInit_0,
                                            fridayInit_0,
                                            saturdayInit_0,
                                            age18to24Init_0,
                                            age25to34Init_0,
                                            age35to44Init_0,
                                            age45to54Init_0,
                                            age55to64Init_0,
                                            age65plusInit_0,
                                            avgUnder20Init_0,
                                            avg20to50Init_0,
                                            avg50to100Init_0,
                                            avg100to300Init_0,
                                            avgOver300Init_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      createCampaign: async (...args_1) => {
        if (args_1.length !== 5) {
          throw new __compactRuntime.CompactError(`createCampaign: expected 5 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const condition_0 = args_1[1];
        const reward_0 = args_1[2];
        const discount_0 = args_1[3];
        const expiry_0 = args_1[4];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('createCampaign',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 698 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(condition_0) === 'object' && typeof(condition_0.subcategory) === 'object' && typeof(condition_0.subcategory.is_some) === 'boolean' && typeof(condition_0.subcategory.value) === 'number' && condition_0.subcategory.value >= 0 && condition_0.subcategory.value <= 24 && typeof(condition_0.color) === 'object' && typeof(condition_0.color.is_some) === 'boolean' && typeof(condition_0.color.value) === 'number' && condition_0.color.value >= 0 && condition_0.color.value <= 13 && typeof(condition_0.sizeScale) === 'number' && condition_0.sizeScale >= 0 && condition_0.sizeScale <= 2 && typeof(condition_0.sizeMin) === 'bigint' && condition_0.sizeMin >= 0n && condition_0.sizeMin <= 255n && typeof(condition_0.sizeMax) === 'bigint' && condition_0.sizeMax >= 0n && condition_0.sizeMax <= 255n && typeof(condition_0.minAmount) === 'bigint' && condition_0.minAmount >= 0n && condition_0.minAmount <= 18446744073709551615n && typeof(condition_0.purchasedAfter) === 'bigint' && condition_0.purchasedAfter >= 0n && condition_0.purchasedAfter <= 18446744073709551615n && typeof(condition_0.store) === 'number' && condition_0.store >= 0 && condition_0.store <= 2)) {
          __compactRuntime.typeError('createCampaign',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 698 char 1',
                                     'struct Condition<subcategory: struct Maybe<is_some: Boolean, value: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>>, color: struct Maybe<is_some: Boolean, value: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>>, sizeScale: Enum<SizeScale, none, shoe, apparel>, sizeMin: Uint<0..256>, sizeMax: Uint<0..256>, minAmount: Uint<0..18446744073709551616>, purchasedAfter: Uint<0..18446744073709551616>, store: Enum<StoreRule, any, same, other>>',
                                     condition_0)
        }
        if (!(typeof(reward_0) === 'object' && typeof(reward_0.subcategory) === 'object' && typeof(reward_0.subcategory.is_some) === 'boolean' && typeof(reward_0.subcategory.value) === 'number' && reward_0.subcategory.value >= 0 && reward_0.subcategory.value <= 24 && typeof(reward_0.color) === 'object' && typeof(reward_0.color.is_some) === 'boolean' && typeof(reward_0.color.value) === 'number' && reward_0.color.value >= 0 && reward_0.color.value <= 13)) {
          __compactRuntime.typeError('createCampaign',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'aegis.compact line 698 char 1',
                                     'struct Reward<subcategory: struct Maybe<is_some: Boolean, value: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>>, color: struct Maybe<is_some: Boolean, value: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>>>',
                                     reward_0)
        }
        if (!(typeof(discount_0) === 'bigint' && discount_0 >= 0n && discount_0 <= 255n)) {
          __compactRuntime.typeError('createCampaign',
                                     'argument 3 (argument 4 as invoked from Typescript)',
                                     'aegis.compact line 698 char 1',
                                     'Uint<0..256>',
                                     discount_0)
        }
        if (!(typeof(expiry_0) === 'bigint' && expiry_0 >= 0n && expiry_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('createCampaign',
                                     'argument 4 (argument 5 as invoked from Typescript)',
                                     'aegis.compact line 698 char 1',
                                     'Uint<0..18446744073709551616>',
                                     expiry_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_10.toValue(condition_0).concat(_descriptor_11.toValue(reward_0).concat(_descriptor_8.toValue(discount_0).concat(_descriptor_0.toValue(expiry_0)))),
            alignment: _descriptor_10.alignment().concat(_descriptor_11.alignment().concat(_descriptor_8.alignment().concat(_descriptor_0.alignment())))
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._createCampaign_0(context,
                                                      partialProofData,
                                                      condition_0,
                                                      reward_0,
                                                      discount_0,
                                                      expiry_0);
        partialProofData.output = { value: _descriptor_0.toValue(result_0), alignment: _descriptor_0.alignment() };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      applyOffer: async (...args_1) => {
        if (args_1.length !== 2) {
          throw new __compactRuntime.CompactError(`applyOffer: expected 2 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const campaignId_0 = args_1[1];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('applyOffer',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 728 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(campaignId_0) === 'bigint' && campaignId_0 >= 0n && campaignId_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('applyOffer',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 728 char 1',
                                     'Uint<0..18446744073709551616>',
                                     campaignId_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(campaignId_0),
            alignment: _descriptor_0.alignment()
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._applyOffer_0(context,
                                                  partialProofData,
                                                  campaignId_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      redeemCoupon: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`redeemCoupon: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const campaignId_0 = args_1[1];
        const key_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('redeemCoupon',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 745 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(typeof(campaignId_0) === 'bigint' && campaignId_0 >= 0n && campaignId_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('redeemCoupon',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 745 char 1',
                                     'Uint<0..18446744073709551616>',
                                     campaignId_0)
        }
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('redeemCoupon',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'aegis.compact line 745 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_0.toValue(campaignId_0).concat(_descriptor_1.toValue(key_0)),
            alignment: _descriptor_0.alignment().concat(_descriptor_1.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._redeemCoupon_0(context,
                                                    partialProofData,
                                                    campaignId_0,
                                                    key_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      },
      postReview: async (...args_1) => {
        if (args_1.length !== 3) {
          throw new __compactRuntime.CompactError(`postReview: expected 3 arguments (as invoked from Typescript), received ${args_1.length}`);
        }
        const contextOrig_0 = args_1[0];
        const store_0 = args_1[1];
        const stars_0 = args_1[2];
        if (!(typeof(contextOrig_0) === 'object' && contextOrig_0.callContext.currentQueryContext != undefined)) {
          __compactRuntime.typeError('postReview',
                                     'argument 1 (as invoked from Typescript)',
                                     'aegis.compact line 759 char 1',
                                     'CircuitContext',
                                     contextOrig_0)
        }
        if (!(store_0.buffer instanceof ArrayBuffer && store_0.BYTES_PER_ELEMENT === 1 && store_0.length === 32)) {
          __compactRuntime.typeError('postReview',
                                     'argument 1 (argument 2 as invoked from Typescript)',
                                     'aegis.compact line 759 char 1',
                                     'Bytes<32>',
                                     store_0)
        }
        if (!(typeof(stars_0) === 'bigint' && stars_0 >= 0n && stars_0 <= 255n)) {
          __compactRuntime.typeError('postReview',
                                     'argument 2 (argument 3 as invoked from Typescript)',
                                     'aegis.compact line 759 char 1',
                                     'Uint<0..256>',
                                     stars_0)
        }
        const context = __compactRuntime.copyCircuitContext(contextOrig_0);
        const partialProofData = {
          input: {
            value: _descriptor_1.toValue(store_0).concat(_descriptor_8.toValue(stars_0)),
            alignment: _descriptor_1.alignment().concat(_descriptor_8.alignment())
          },
          output: undefined,
          publicTranscript: [],
          privateTranscriptOutputs: []
        };
        const result_0 = await this._postReview_0(context,
                                                  partialProofData,
                                                  store_0,
                                                  stars_0);
        partialProofData.output = { value: [], alignment: [] };
        __compactRuntime.finalizeCallProofData(context, partialProofData);
        return { result: result_0, context: context, gasCost: context.callContext.currentGasCost };
      }
    };
    this.impureCircuits = {
      registerStore: this.circuits.registerStore,
      attestReceipt: this.circuits.attestReceipt,
      submitPurchase: this.circuits.submitPurchase,
      seed: this.circuits.seed,
      createCampaign: this.circuits.createCampaign,
      applyOffer: this.circuits.applyOffer,
      redeemCoupon: this.circuits.redeemCoupon,
      postReview: this.circuits.postReview
    };
    this.provableCircuits = {
      registerStore: this.circuits.registerStore,
      attestReceipt: this.circuits.attestReceipt,
      submitPurchase: this.circuits.submitPurchase,
      seed: this.circuits.seed,
      createCampaign: this.circuits.createCampaign,
      applyOffer: this.circuits.applyOffer,
      redeemCoupon: this.circuits.redeemCoupon,
      postReview: this.circuits.postReview
    };
  }
  async initialState(...args_0) {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const constructorContext_0 = args_0[0];
    if (typeof(constructorContext_0) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'constructorContext' in argument 1 (as invoked from Typescript) to be an object`);
    }
    if (!('initialPrivateState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialPrivateState' in argument 1 (as invoked from Typescript)`);
    }
    if (!('initialZswapLocalState' in constructorContext_0)) {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript)`);
    }
    if (typeof(constructorContext_0.initialZswapLocalState) !== 'object') {
      throw new __compactRuntime.CompactError(`Contract state constructor: expected 'initialZswapLocalState' in argument 1 (as invoked from Typescript) to be an object`);
    }
    const state_0 = new __compactRuntime.ContractState();
    let stateValue_0 = __compactRuntime.StateValue.newArray();
    let stateValue_5 = __compactRuntime.StateValue.newArray();
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_5 = stateValue_5.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(stateValue_5);
    let stateValue_4 = __compactRuntime.StateValue.newArray();
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_4 = stateValue_4.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(stateValue_4);
    let stateValue_3 = __compactRuntime.StateValue.newArray();
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_3 = stateValue_3.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(stateValue_3);
    let stateValue_2 = __compactRuntime.StateValue.newArray();
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_2 = stateValue_2.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(stateValue_2);
    let stateValue_1 = __compactRuntime.StateValue.newArray();
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_1 = stateValue_1.arrayPush(__compactRuntime.StateValue.newNull());
    stateValue_0 = stateValue_0.arrayPush(stateValue_1);
    state_0.data = new __compactRuntime.ChargedState(stateValue_0);
    state_0.setOperation('registerStore', new __compactRuntime.ContractOperation());
    state_0.setOperation('attestReceipt', new __compactRuntime.ContractOperation());
    state_0.setOperation('submitPurchase', new __compactRuntime.ContractOperation());
    state_0.setOperation('seed', new __compactRuntime.ContractOperation());
    state_0.setOperation('createCampaign', new __compactRuntime.ContractOperation());
    state_0.setOperation('applyOffer', new __compactRuntime.ContractOperation());
    state_0.setOperation('redeemCoupon', new __compactRuntime.ContractOperation());
    state_0.setOperation('postReview', new __compactRuntime.ContractOperation());
    const context = __compactRuntime.createCircuitContext({circuitId: 'constructor', contractAddress: __compactRuntime.dummyContractAddress(), coinPublicKeyOrZswapState: constructorContext_0.initialZswapLocalState.coinPublicKey, contractState: state_0.data, privateState: constructorContext_0.initialPrivateState});
    const partialProofData = {
      input: { value: [], alignment: [] },
      output: undefined,
      publicTranscript: [],
      privateTranscriptOutputs: []
    };
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(3n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(4n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(5n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(6n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(7n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(8n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(3n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(4n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(5n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(6n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(7n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(8n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(9n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(10n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(11n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(12n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(13n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(14n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(3n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(4n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(5n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(6n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(7n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(8n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(9n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(new Uint8Array(32)),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(10n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newBoundedMerkleTree(
                                                                       new __compactRuntime.StateBoundedMerkleTree(10)
                                                                     )).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                        alignment: _descriptor_0.alignment() })).arrayPush(__compactRuntime.StateValue.newMap(
                                                                                                                                                                             new __compactRuntime.StateMap()
                                                                                                                                                                           ))
                                                          .encode() } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: true, n: 2 } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(11n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newBoundedMerkleTree(
                                                                       new __compactRuntime.StateBoundedMerkleTree(20)
                                                                     )).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                        alignment: _descriptor_0.alignment() })).arrayPush(__compactRuntime.StateValue.newMap(
                                                                                                                                                                             new __compactRuntime.StateMap()
                                                                                                                                                                           ))
                                                          .encode() } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: true, n: 2 } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(12n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(13n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newArray()
                                                          .arrayPush(__compactRuntime.StateValue.newBoundedMerkleTree(
                                                                       new __compactRuntime.StateBoundedMerkleTree(20)
                                                                     )).arrayPush(__compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                        alignment: _descriptor_0.alignment() })).arrayPush(__compactRuntime.StateValue.newMap(
                                                                                                                                                                             new __compactRuntime.StateMap()
                                                                                                                                                                           ))
                                                          .encode() } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: true, n: 2 } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(14n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(3n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(4n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(5n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(6n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(7n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(8n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(9n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(10n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(11n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(12n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(13n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(14n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(3n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(4n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(5n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(6n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(7n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(8n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(9n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(10n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(11n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(12n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(13n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(14n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newMap(
                                                          new __compactRuntime.StateMap()
                                                        ).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    const tmp_0 = this._storePublicKey_0(this._local_secret_key_0(context,
                                                                  partialProofData));
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_8.toValue(9n),
                                                                                              alignment: _descriptor_8.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(tmp_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } }]);
    state_0.data = new __compactRuntime.ChargedState(context.callContext.currentQueryContext.state.state);
    return {
      currentContractState: state_0,
      currentPrivateState: context.callContext.currentPrivateState,
      currentZswapLocalState: context.callContext.currentZswapLocalState
    }
  }
  _merkleTreePathRoot_0(path_0) {
    return { field:
               this._folder_0((...args_0) =>
                                this._merkleTreePathEntryRoot_0(...args_0),
                              this._degradeToTransient_0(this._persistentHash_1({ domain_sep:
                                                                                    new Uint8Array([109, 100, 110, 58, 108, 104]),
                                                                                  data:
                                                                                    path_0.leaf })),
                              path_0.path) };
  }
  _merkleTreePathRoot_1(path_0) {
    return { field:
               this._folder_1((...args_0) =>
                                this._merkleTreePathEntryRoot_0(...args_0),
                              this._degradeToTransient_0(this._persistentHash_1({ domain_sep:
                                                                                    new Uint8Array([109, 100, 110, 58, 108, 104]),
                                                                                  data:
                                                                                    path_0.leaf })),
                              path_0.path) };
  }
  _merkleTreePathEntryRoot_0(recursiveDigest_0, entry_0) {
    const left_0 = entry_0.goes_left ? recursiveDigest_0 : entry_0.sibling.field;
    const right_0 = entry_0.goes_left ?
                    entry_0.sibling.field :
                    recursiveDigest_0;
    return this._transientHash_0([left_0, right_0]);
  }
  _transientHash_0(value_0) {
    const result_0 = __compactRuntime.transientHash(_descriptor_31, value_0);
    return result_0;
  }
  _persistentHash_0(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_27, value_0);
    return result_0;
  }
  _persistentHash_1(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_29, value_0);
    return result_0;
  }
  _persistentHash_2(value_0) {
    const result_0 = __compactRuntime.persistentHash(_descriptor_30, value_0);
    return result_0;
  }
  _persistentCommit_0(value_0, rand_0) {
    const result_0 = __compactRuntime.persistentCommit(_descriptor_18,
                                                       value_0,
                                                       rand_0);
    return result_0;
  }
  _persistentCommit_1(value_0, rand_0) {
    const result_0 = __compactRuntime.persistentCommit(_descriptor_27,
                                                       value_0,
                                                       rand_0);
    return result_0;
  }
  _degradeToTransient_0(x_0) {
    const result_0 = __compactRuntime.degradeToTransient(x_0);
    return result_0;
  }
  _getPurchaseDay_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getPurchaseDay(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'bigint' && result_0 >= 0n && result_0 <= 4294967295n)) {
      __compactRuntime.typeError('getPurchaseDay',
                                 'return value',
                                 'aegis.compact line 232 char 1',
                                 'Uint<0..4294967296>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_26.toValue(result_0),
      alignment: _descriptor_26.alignment()
    });
    return result_0;
  }
  _getPurchaseWeek_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getPurchaseWeek(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'bigint' && result_0 >= 0n && result_0 <= 4294967295n)) {
      __compactRuntime.typeError('getPurchaseWeek',
                                 'return value',
                                 'aegis.compact line 233 char 1',
                                 'Uint<0..4294967296>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_26.toValue(result_0),
      alignment: _descriptor_26.alignment()
    });
    return result_0;
  }
  _getSealPath_0(context, partialProofData, leaf_0) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getSealPath(witnessContext_0,
                                                                      leaf_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.leaf.buffer instanceof ArrayBuffer && result_0.leaf.BYTES_PER_ELEMENT === 1 && result_0.leaf.length === 32 && Array.isArray(result_0.path) && result_0.path.length === 20 && result_0.path.every((t) => typeof(t) === 'object' && typeof(t.sibling) === 'object' && typeof(t.sibling.field) === 'bigint' && t.sibling.field >= 0 && t.sibling.field <= __compactRuntime.MAX_FIELD && typeof(t.goes_left) === 'boolean'))) {
      __compactRuntime.typeError('getSealPath',
                                 'return value',
                                 'aegis.compact line 235 char 1',
                                 'struct MerkleTreePath<leaf: Bytes<32>, path: Vector<20, struct MerkleTreePathEntry<sibling: struct MerkleTreeDigest<field: Field>, goes_left: Boolean>>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_23.toValue(result_0),
      alignment: _descriptor_23.alignment()
    });
    return result_0;
  }
  _local_secret_key_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.local_secret_key(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0.buffer instanceof ArrayBuffer && result_0.BYTES_PER_ELEMENT === 1 && result_0.length === 32)) {
      __compactRuntime.typeError('local_secret_key',
                                 'return value',
                                 'aegis.compact line 238 char 1',
                                 'Bytes<32>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_1.toValue(result_0),
      alignment: _descriptor_1.alignment()
    });
    return result_0;
  }
  _getStorePath_0(context, partialProofData, pk_0) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getStorePath(witnessContext_0,
                                                                       pk_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.leaf.buffer instanceof ArrayBuffer && result_0.leaf.BYTES_PER_ELEMENT === 1 && result_0.leaf.length === 32 && Array.isArray(result_0.path) && result_0.path.length === 10 && result_0.path.every((t) => typeof(t) === 'object' && typeof(t.sibling) === 'object' && typeof(t.sibling.field) === 'bigint' && t.sibling.field >= 0 && t.sibling.field <= __compactRuntime.MAX_FIELD && typeof(t.goes_left) === 'boolean'))) {
      __compactRuntime.typeError('getStorePath',
                                 'return value',
                                 'aegis.compact line 239 char 1',
                                 'struct MerkleTreePath<leaf: Bytes<32>, path: Vector<10, struct MerkleTreePathEntry<sibling: struct MerkleTreeDigest<field: Field>, goes_left: Boolean>>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_25.toValue(result_0),
      alignment: _descriptor_25.alignment()
    });
    return result_0;
  }
  _getReceipt_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getReceipt(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.store.buffer instanceof ArrayBuffer && result_0.store.BYTES_PER_ELEMENT === 1 && result_0.store.length === 32 && Array.isArray(result_0.lines) && result_0.lines.length === 8 && result_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(result_0.lineCount) === 'bigint' && result_0.lineCount >= 0n && result_0.lineCount <= 255n && typeof(result_0.timestamp) === 'bigint' && result_0.timestamp >= 0n && result_0.timestamp <= 18446744073709551615n && result_0.nonce.buffer instanceof ArrayBuffer && result_0.nonce.BYTES_PER_ELEMENT === 1 && result_0.nonce.length === 32)) {
      __compactRuntime.typeError('getReceipt',
                                 'return value',
                                 'aegis.compact line 240 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_18.toValue(result_0),
      alignment: _descriptor_18.alignment()
    });
    return result_0;
  }
  _getCustomerKey_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getCustomerKey(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0.buffer instanceof ArrayBuffer && result_0.BYTES_PER_ELEMENT === 1 && result_0.length === 32)) {
      __compactRuntime.typeError('getCustomerKey',
                                 'return value',
                                 'aegis.compact line 244 char 1',
                                 'Bytes<32>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_1.toValue(result_0),
      alignment: _descriptor_1.alignment()
    });
    return result_0;
  }
  _getCreditRand_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getCreditRand(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0.buffer instanceof ArrayBuffer && result_0.BYTES_PER_ELEMENT === 1 && result_0.length === 32)) {
      __compactRuntime.typeError('getCreditRand',
                                 'return value',
                                 'aegis.compact line 245 char 1',
                                 'Bytes<32>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_1.toValue(result_0),
      alignment: _descriptor_1.alignment()
    });
    return result_0;
  }
  _getCustomerSecret_0(context, partialProofData) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getCustomerSecret(witnessContext_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(result_0.buffer instanceof ArrayBuffer && result_0.BYTES_PER_ELEMENT === 1 && result_0.length === 32)) {
      __compactRuntime.typeError('getCustomerSecret',
                                 'return value',
                                 'aegis.compact line 247 char 1',
                                 'Bytes<32>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_1.toValue(result_0),
      alignment: _descriptor_1.alignment()
    });
    return result_0;
  }
  _getCreditPath_0(context, partialProofData, leaf_0) {
    const witnessContext_0 = __compactRuntime.createWitnessContext(ledger(context.callContext.currentQueryContext.state), context.callContext.currentPrivateState, context.callContext.currentQueryContext.address);
    const [nextPrivateState_0, result_0] = this.witnesses.getCreditPath(witnessContext_0,
                                                                        leaf_0);
    context.callContext.currentPrivateState = nextPrivateState_0;
    if (!(typeof(result_0) === 'object' && result_0.leaf.buffer instanceof ArrayBuffer && result_0.leaf.BYTES_PER_ELEMENT === 1 && result_0.leaf.length === 32 && Array.isArray(result_0.path) && result_0.path.length === 20 && result_0.path.every((t) => typeof(t) === 'object' && typeof(t.sibling) === 'object' && typeof(t.sibling.field) === 'bigint' && t.sibling.field >= 0 && t.sibling.field <= __compactRuntime.MAX_FIELD && typeof(t.goes_left) === 'boolean'))) {
      __compactRuntime.typeError('getCreditPath',
                                 'return value',
                                 'aegis.compact line 248 char 1',
                                 'struct MerkleTreePath<leaf: Bytes<32>, path: Vector<20, struct MerkleTreePathEntry<sibling: struct MerkleTreeDigest<field: Field>, goes_left: Boolean>>>',
                                 result_0)
    }
    partialProofData.privateTranscriptOutputs.push({
      value: _descriptor_23.toValue(result_0),
      alignment: _descriptor_23.alignment()
    });
    return result_0;
  }
  _storePublicKey_0(sk_0) {
    return this._persistentHash_0([new Uint8Array([97, 101, 103, 105, 115, 58, 115, 116, 111, 114, 101, 58, 112, 107, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                   sk_0]);
  }
  _customerPublicKey_0(secret_0) {
    return this._persistentHash_0([new Uint8Array([97, 101, 103, 105, 115, 58, 99, 117, 115, 116, 111, 109, 101, 114, 58, 112, 107, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                   secret_0]);
  }
  _receiptCommitment_0(r_0) { return this._persistentCommit_0(r_0, r_0.nonce); }
  _creditCommitment_0(receipt_0, owner_0, rand_0) {
    return this._persistentCommit_1([receipt_0, owner_0], rand_0);
  }
  _creditRand_0(secret_0, receipt_0) {
    return this._persistentHash_2([new Uint8Array([97, 101, 103, 105, 115, 58, 99, 114, 101, 100, 105, 116, 58, 114, 97, 110, 100, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                   secret_0,
                                   receipt_0]);
  }
  _couponKey_0(secret_0, campaignId_0) {
    return this._persistentHash_2([new Uint8Array([97, 101, 103, 105, 115, 58, 99, 111, 117, 112, 111, 110, 58, 107, 101, 121, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                   secret_0,
                                   __compactRuntime.convertBigintToBytes(32,
                                                                         campaignId_0,
                                                                         'aegis.compact line 287 char 43')]);
  }
  _couponId_0(campaignId_0, key_0) {
    return this._persistentHash_2([new Uint8Array([97, 101, 103, 105, 115, 58, 99, 111, 117, 112, 111, 110, 58, 105, 100, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                   __compactRuntime.convertBigintToBytes(32,
                                                                         campaignId_0,
                                                                         'aegis.compact line 295 char 34'),
                                   key_0]);
  }
  _meets_0(line_0, purchaseStore_0, timestamp_0, campaignStore_0, c_0) {
    const subOk_0 = !c_0.subcategory.is_some
                    ||
                    line_0.subcategory === c_0.subcategory.value;
    const colorOk_0 = !c_0.color.is_some || line_0.color === c_0.color.value;
    let t_0, t_1;
    const sizeOk_0 = c_0.sizeScale === 0
                     ||
                     line_0.sizeScale === c_0.sizeScale
                     &&
                     (t_1 = line_0.size, t_1 >= c_0.sizeMin)
                     &&
                     (t_0 = line_0.size, t_0 <= c_0.sizeMax);
    let t_2; const amountOk_0 = (t_2 = line_0.amount, t_2 >= c_0.minAmount);
    const dateOk_0 = timestamp_0 >= c_0.purchasedAfter;
    const storeOk_0 = c_0.store === 0
                      ||
                      c_0.store === 1
                      &&
                      this._equal_0(purchaseStore_0, campaignStore_0)
                      ||
                      c_0.store === 2
                      &&
                      !this._equal_1(purchaseStore_0, campaignStore_0);
    return subOk_0 && colorOk_0 && sizeOk_0 && amountOk_0 && dateOk_0
           &&
           storeOk_0;
  }
  _receiptMeets_0(r_0, campaignStore_0, c_0) {
    let t_6, t_7, t_4, t_5, t_2, t_3, t_0, t_1;
    return (t_1 = r_0.lineCount, t_1 > 0n)
           &&
           this._meets_0(r_0.lines[0],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_0 = r_0.lineCount, t_0 > 1n)
           &&
           this._meets_0(r_0.lines[1],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_3 = r_0.lineCount, t_3 > 2n)
           &&
           this._meets_0(r_0.lines[2],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_2 = r_0.lineCount, t_2 > 3n)
           &&
           this._meets_0(r_0.lines[3],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_5 = r_0.lineCount, t_5 > 4n)
           &&
           this._meets_0(r_0.lines[4],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_4 = r_0.lineCount, t_4 > 5n)
           &&
           this._meets_0(r_0.lines[5],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_7 = r_0.lineCount, t_7 > 6n)
           &&
           this._meets_0(r_0.lines[6],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0)
           ||
           (t_6 = r_0.lineCount, t_6 > 7n)
           &&
           this._meets_0(r_0.lines[7],
                         r_0.store,
                         r_0.timestamp,
                         campaignStore_0,
                         c_0);
  }
  async _registerStore_0(context, partialProofData, storePk_0) {
    const sk_0 = this._local_secret_key_0(context, partialProofData);
    __compactRuntime.assert(this._equal_2(this._storePublicKey_0(sk_0),
                                          _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                    partialProofData,
                                                                                                    [
                                                                                                     { dup: { n: 0 } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_8.toValue(2n),
                                                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_8.toValue(9n),
                                                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                                                     { popeq: { cached: false,
                                                                                                                result: undefined } }]).value)),
                            'Not admin');
    const pk_0 = storePk_0;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(10n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.leafHash(
                                                                                              { value: _descriptor_1.toValue(pk_0),
                                                                                                alignment: _descriptor_1.alignment() }
                                                                                            )).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 3 } }]);
    if (!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                   partialProofData,
                                                                   [
                                                                    { dup: { n: 0 } },
                                                                    { idx: { cached: false,
                                                                             pushPath: false,
                                                                             path: [
                                                                                    { tag: 'value',
                                                                                      value: { value: _descriptor_8.toValue(3n),
                                                                                               alignment: _descriptor_8.alignment() } },
                                                                                    { tag: 'value',
                                                                                      value: { value: _descriptor_8.toValue(4n),
                                                                                               alignment: _descriptor_8.alignment() } }] } },
                                                                    { push: { storage: false,
                                                                              value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(pk_0),
                                                                                                                           alignment: _descriptor_1.alignment() }).encode() } },
                                                                    'member',
                                                                    { popeq: { cached: true,
                                                                               result: undefined } }]).value))
    {
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(3n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(4n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(pk_0),
                                                                                                alignment: _descriptor_1.alignment() }).encode() } },
                                         { push: { storage: true,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { ins: { cached: false, n: 1 } },
                                         { ins: { cached: true, n: 2 } }]);
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(3n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(5n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(pk_0),
                                                                                                alignment: _descriptor_1.alignment() }).encode() } },
                                         { push: { storage: true,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { ins: { cached: false, n: 1 } },
                                         { ins: { cached: true, n: 2 } }]);
    }
    return [];
  }
  async _registeredStoreKey_0(context, partialProofData) {
    const pk_0 = this._storePublicKey_0(this._local_secret_key_0(context,
                                                                 partialProofData));
    const path_0 = this._getStorePath_0(context, partialProofData, pk_0);
    __compactRuntime.assert(this._equal_3(path_0.leaf, pk_0),
                            'Path is for another store');
    const digest_0 = this._merkleTreePathRoot_0(path_0);
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(10n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(digest_0),
                                                                                                                                              alignment: _descriptor_15.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Not a registered store');
    return pk_0;
  }
  async _attestReceipt_0(context, partialProofData) {
    const pk_0 = await this._registeredStoreKey_0(context, partialProofData);
    const receipt_0 = this._getReceipt_0(context, partialProofData);
    __compactRuntime.assert(this._equal_4(receipt_0.store, pk_0),
                            'Receipt names another store');
    const tmp_0 = this._receiptCommitment_0(receipt_0);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(11n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.leafHash(
                                                                                              { value: _descriptor_1.toValue(tmp_0),
                                                                                                alignment: _descriptor_1.alignment() }
                                                                                            )).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 3 } }]);
    return [];
  }
  async _bumpSubcategory_0(context, partialProofData, sub_0, q_0) {
    if (sub_0 === 0) {
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(0n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(0n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(q_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(0n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(6n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(q_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
    } else {
      if (sub_0 === 1) {
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(0n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(0n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(q_0),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(0n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(7n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(q_0),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
      } else {
        if (sub_0 === 2) {
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(0n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(0n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(q_0),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(0n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(8n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(q_0),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
        } else {
          if (sub_0 === 3) {
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(0n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(0n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(q_0),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(1n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(0n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(q_0),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          } else {
            if (sub_0 === 4) {
              __compactRuntime.queryLedgerState(context,
                                                partialProofData,
                                                [
                                                 { idx: { cached: false,
                                                          pushPath: true,
                                                          path: [
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(0n),
                                                                            alignment: _descriptor_8.alignment() } },
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(0n),
                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                        { value: _descriptor_13.toValue(q_0),
                                                                          alignment: _descriptor_13.alignment() }
                                                                          .value
                                                                      )) } },
                                                 { ins: { cached: true, n: 2 } }]);
              __compactRuntime.queryLedgerState(context,
                                                partialProofData,
                                                [
                                                 { idx: { cached: false,
                                                          pushPath: true,
                                                          path: [
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(1n),
                                                                            alignment: _descriptor_8.alignment() } },
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(1n),
                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                        { value: _descriptor_13.toValue(q_0),
                                                                          alignment: _descriptor_13.alignment() }
                                                                          .value
                                                                      )) } },
                                                 { ins: { cached: true, n: 2 } }]);
            } else {
              if (sub_0 === 5) {
                __compactRuntime.queryLedgerState(context,
                                                  partialProofData,
                                                  [
                                                   { idx: { cached: false,
                                                            pushPath: true,
                                                            path: [
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(0n),
                                                                              alignment: _descriptor_8.alignment() } },
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(0n),
                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                          { value: _descriptor_13.toValue(q_0),
                                                                            alignment: _descriptor_13.alignment() }
                                                                            .value
                                                                        )) } },
                                                   { ins: { cached: true, n: 2 } }]);
                __compactRuntime.queryLedgerState(context,
                                                  partialProofData,
                                                  [
                                                   { idx: { cached: false,
                                                            pushPath: true,
                                                            path: [
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(1n),
                                                                              alignment: _descriptor_8.alignment() } },
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(2n),
                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                          { value: _descriptor_13.toValue(q_0),
                                                                            alignment: _descriptor_13.alignment() }
                                                                            .value
                                                                        )) } },
                                                   { ins: { cached: true, n: 2 } }]);
              } else {
                if (sub_0 === 6) {
                  __compactRuntime.queryLedgerState(context,
                                                    partialProofData,
                                                    [
                                                     { idx: { cached: false,
                                                              pushPath: true,
                                                              path: [
                                                                     { tag: 'value',
                                                                       value: { value: _descriptor_8.toValue(0n),
                                                                                alignment: _descriptor_8.alignment() } },
                                                                     { tag: 'value',
                                                                       value: { value: _descriptor_8.toValue(1n),
                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                            { value: _descriptor_13.toValue(q_0),
                                                                              alignment: _descriptor_13.alignment() }
                                                                              .value
                                                                          )) } },
                                                     { ins: { cached: true, n: 2 } }]);
                  __compactRuntime.queryLedgerState(context,
                                                    partialProofData,
                                                    [
                                                     { idx: { cached: false,
                                                              pushPath: true,
                                                              path: [
                                                                     { tag: 'value',
                                                                       value: { value: _descriptor_8.toValue(1n),
                                                                                alignment: _descriptor_8.alignment() } },
                                                                     { tag: 'value',
                                                                       value: { value: _descriptor_8.toValue(3n),
                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                            { value: _descriptor_13.toValue(q_0),
                                                                              alignment: _descriptor_13.alignment() }
                                                                              .value
                                                                          )) } },
                                                     { ins: { cached: true, n: 2 } }]);
                } else {
                  if (sub_0 === 7) {
                    __compactRuntime.queryLedgerState(context,
                                                      partialProofData,
                                                      [
                                                       { idx: { cached: false,
                                                                pushPath: true,
                                                                path: [
                                                                       { tag: 'value',
                                                                         value: { value: _descriptor_8.toValue(0n),
                                                                                  alignment: _descriptor_8.alignment() } },
                                                                       { tag: 'value',
                                                                         value: { value: _descriptor_8.toValue(1n),
                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                alignment: _descriptor_13.alignment() }
                                                                                .value
                                                                            )) } },
                                                       { ins: { cached: true,
                                                                n: 2 } }]);
                    __compactRuntime.queryLedgerState(context,
                                                      partialProofData,
                                                      [
                                                       { idx: { cached: false,
                                                                pushPath: true,
                                                                path: [
                                                                       { tag: 'value',
                                                                         value: { value: _descriptor_8.toValue(1n),
                                                                                  alignment: _descriptor_8.alignment() } },
                                                                       { tag: 'value',
                                                                         value: { value: _descriptor_8.toValue(4n),
                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                alignment: _descriptor_13.alignment() }
                                                                                .value
                                                                            )) } },
                                                       { ins: { cached: true,
                                                                n: 2 } }]);
                  } else {
                    if (sub_0 === 8) {
                      __compactRuntime.queryLedgerState(context,
                                                        partialProofData,
                                                        [
                                                         { idx: { cached: false,
                                                                  pushPath: true,
                                                                  path: [
                                                                         { tag: 'value',
                                                                           value: { value: _descriptor_8.toValue(0n),
                                                                                    alignment: _descriptor_8.alignment() } },
                                                                         { tag: 'value',
                                                                           value: { value: _descriptor_8.toValue(1n),
                                                                                    alignment: _descriptor_8.alignment() } }] } },
                                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                { value: _descriptor_13.toValue(q_0),
                                                                                  alignment: _descriptor_13.alignment() }
                                                                                  .value
                                                                              )) } },
                                                         { ins: { cached: true,
                                                                  n: 2 } }]);
                      __compactRuntime.queryLedgerState(context,
                                                        partialProofData,
                                                        [
                                                         { idx: { cached: false,
                                                                  pushPath: true,
                                                                  path: [
                                                                         { tag: 'value',
                                                                           value: { value: _descriptor_8.toValue(1n),
                                                                                    alignment: _descriptor_8.alignment() } },
                                                                         { tag: 'value',
                                                                           value: { value: _descriptor_8.toValue(5n),
                                                                                    alignment: _descriptor_8.alignment() } }] } },
                                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                { value: _descriptor_13.toValue(q_0),
                                                                                  alignment: _descriptor_13.alignment() }
                                                                                  .value
                                                                              )) } },
                                                         { ins: { cached: true,
                                                                  n: 2 } }]);
                    } else {
                      if (sub_0 === 9) {
                        __compactRuntime.queryLedgerState(context,
                                                          partialProofData,
                                                          [
                                                           { idx: { cached: false,
                                                                    pushPath: true,
                                                                    path: [
                                                                           { tag: 'value',
                                                                             value: { value: _descriptor_8.toValue(0n),
                                                                                      alignment: _descriptor_8.alignment() } },
                                                                           { tag: 'value',
                                                                             value: { value: _descriptor_8.toValue(1n),
                                                                                      alignment: _descriptor_8.alignment() } }] } },
                                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                  { value: _descriptor_13.toValue(q_0),
                                                                                    alignment: _descriptor_13.alignment() }
                                                                                    .value
                                                                                )) } },
                                                           { ins: { cached: true,
                                                                    n: 2 } }]);
                        __compactRuntime.queryLedgerState(context,
                                                          partialProofData,
                                                          [
                                                           { idx: { cached: false,
                                                                    pushPath: true,
                                                                    path: [
                                                                           { tag: 'value',
                                                                             value: { value: _descriptor_8.toValue(1n),
                                                                                      alignment: _descriptor_8.alignment() } },
                                                                           { tag: 'value',
                                                                             value: { value: _descriptor_8.toValue(6n),
                                                                                      alignment: _descriptor_8.alignment() } }] } },
                                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                  { value: _descriptor_13.toValue(q_0),
                                                                                    alignment: _descriptor_13.alignment() }
                                                                                    .value
                                                                                )) } },
                                                           { ins: { cached: true,
                                                                    n: 2 } }]);
                      } else {
                        if (sub_0 === 10) {
                          __compactRuntime.queryLedgerState(context,
                                                            partialProofData,
                                                            [
                                                             { idx: { cached: false,
                                                                      pushPath: true,
                                                                      path: [
                                                                             { tag: 'value',
                                                                               value: { value: _descriptor_8.toValue(0n),
                                                                                        alignment: _descriptor_8.alignment() } },
                                                                             { tag: 'value',
                                                                               value: { value: _descriptor_8.toValue(1n),
                                                                                        alignment: _descriptor_8.alignment() } }] } },
                                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                    { value: _descriptor_13.toValue(q_0),
                                                                                      alignment: _descriptor_13.alignment() }
                                                                                      .value
                                                                                  )) } },
                                                             { ins: { cached: true,
                                                                      n: 2 } }]);
                          __compactRuntime.queryLedgerState(context,
                                                            partialProofData,
                                                            [
                                                             { idx: { cached: false,
                                                                      pushPath: true,
                                                                      path: [
                                                                             { tag: 'value',
                                                                               value: { value: _descriptor_8.toValue(1n),
                                                                                        alignment: _descriptor_8.alignment() } },
                                                                             { tag: 'value',
                                                                               value: { value: _descriptor_8.toValue(7n),
                                                                                        alignment: _descriptor_8.alignment() } }] } },
                                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                    { value: _descriptor_13.toValue(q_0),
                                                                                      alignment: _descriptor_13.alignment() }
                                                                                      .value
                                                                                  )) } },
                                                             { ins: { cached: true,
                                                                      n: 2 } }]);
                        } else {
                          if (sub_0 === 11) {
                            __compactRuntime.queryLedgerState(context,
                                                              partialProofData,
                                                              [
                                                               { idx: { cached: false,
                                                                        pushPath: true,
                                                                        path: [
                                                                               { tag: 'value',
                                                                                 value: { value: _descriptor_8.toValue(0n),
                                                                                          alignment: _descriptor_8.alignment() } },
                                                                               { tag: 'value',
                                                                                 value: { value: _descriptor_8.toValue(2n),
                                                                                          alignment: _descriptor_8.alignment() } }] } },
                                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                      { value: _descriptor_13.toValue(q_0),
                                                                                        alignment: _descriptor_13.alignment() }
                                                                                        .value
                                                                                    )) } },
                                                               { ins: { cached: true,
                                                                        n: 2 } }]);
                            __compactRuntime.queryLedgerState(context,
                                                              partialProofData,
                                                              [
                                                               { idx: { cached: false,
                                                                        pushPath: true,
                                                                        path: [
                                                                               { tag: 'value',
                                                                                 value: { value: _descriptor_8.toValue(1n),
                                                                                          alignment: _descriptor_8.alignment() } },
                                                                               { tag: 'value',
                                                                                 value: { value: _descriptor_8.toValue(8n),
                                                                                          alignment: _descriptor_8.alignment() } }] } },
                                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                      { value: _descriptor_13.toValue(q_0),
                                                                                        alignment: _descriptor_13.alignment() }
                                                                                        .value
                                                                                    )) } },
                                                               { ins: { cached: true,
                                                                        n: 2 } }]);
                          } else {
                            if (sub_0 === 12) {
                              __compactRuntime.queryLedgerState(context,
                                                                partialProofData,
                                                                [
                                                                 { idx: { cached: false,
                                                                          pushPath: true,
                                                                          path: [
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(0n),
                                                                                            alignment: _descriptor_8.alignment() } },
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(2n),
                                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                        { value: _descriptor_13.toValue(q_0),
                                                                                          alignment: _descriptor_13.alignment() }
                                                                                          .value
                                                                                      )) } },
                                                                 { ins: { cached: true,
                                                                          n: 2 } }]);
                              __compactRuntime.queryLedgerState(context,
                                                                partialProofData,
                                                                [
                                                                 { idx: { cached: false,
                                                                          pushPath: true,
                                                                          path: [
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(1n),
                                                                                            alignment: _descriptor_8.alignment() } },
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(9n),
                                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                        { value: _descriptor_13.toValue(q_0),
                                                                                          alignment: _descriptor_13.alignment() }
                                                                                          .value
                                                                                      )) } },
                                                                 { ins: { cached: true,
                                                                          n: 2 } }]);
                            } else {
                              if (sub_0 === 13) {
                                __compactRuntime.queryLedgerState(context,
                                                                  partialProofData,
                                                                  [
                                                                   { idx: { cached: false,
                                                                            pushPath: true,
                                                                            path: [
                                                                                   { tag: 'value',
                                                                                     value: { value: _descriptor_8.toValue(0n),
                                                                                              alignment: _descriptor_8.alignment() } },
                                                                                   { tag: 'value',
                                                                                     value: { value: _descriptor_8.toValue(2n),
                                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                          { value: _descriptor_13.toValue(q_0),
                                                                                            alignment: _descriptor_13.alignment() }
                                                                                            .value
                                                                                        )) } },
                                                                   { ins: { cached: true,
                                                                            n: 2 } }]);
                                __compactRuntime.queryLedgerState(context,
                                                                  partialProofData,
                                                                  [
                                                                   { idx: { cached: false,
                                                                            pushPath: true,
                                                                            path: [
                                                                                   { tag: 'value',
                                                                                     value: { value: _descriptor_8.toValue(1n),
                                                                                              alignment: _descriptor_8.alignment() } },
                                                                                   { tag: 'value',
                                                                                     value: { value: _descriptor_8.toValue(10n),
                                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                          { value: _descriptor_13.toValue(q_0),
                                                                                            alignment: _descriptor_13.alignment() }
                                                                                            .value
                                                                                        )) } },
                                                                   { ins: { cached: true,
                                                                            n: 2 } }]);
                              } else {
                                if (sub_0 === 14) {
                                  __compactRuntime.queryLedgerState(context,
                                                                    partialProofData,
                                                                    [
                                                                     { idx: { cached: false,
                                                                              pushPath: true,
                                                                              path: [
                                                                                     { tag: 'value',
                                                                                       value: { value: _descriptor_8.toValue(0n),
                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                     { tag: 'value',
                                                                                       value: { value: _descriptor_8.toValue(2n),
                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                            { value: _descriptor_13.toValue(q_0),
                                                                                              alignment: _descriptor_13.alignment() }
                                                                                              .value
                                                                                          )) } },
                                                                     { ins: { cached: true,
                                                                              n: 2 } }]);
                                  __compactRuntime.queryLedgerState(context,
                                                                    partialProofData,
                                                                    [
                                                                     { idx: { cached: false,
                                                                              pushPath: true,
                                                                              path: [
                                                                                     { tag: 'value',
                                                                                       value: { value: _descriptor_8.toValue(1n),
                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                     { tag: 'value',
                                                                                       value: { value: _descriptor_8.toValue(11n),
                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                            { value: _descriptor_13.toValue(q_0),
                                                                                              alignment: _descriptor_13.alignment() }
                                                                                              .value
                                                                                          )) } },
                                                                     { ins: { cached: true,
                                                                              n: 2 } }]);
                                } else {
                                  if (sub_0 === 15) {
                                    __compactRuntime.queryLedgerState(context,
                                                                      partialProofData,
                                                                      [
                                                                       { idx: { cached: false,
                                                                                pushPath: true,
                                                                                path: [
                                                                                       { tag: 'value',
                                                                                         value: { value: _descriptor_8.toValue(0n),
                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                       { tag: 'value',
                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                                alignment: _descriptor_13.alignment() }
                                                                                                .value
                                                                                            )) } },
                                                                       { ins: { cached: true,
                                                                                n: 2 } }]);
                                    __compactRuntime.queryLedgerState(context,
                                                                      partialProofData,
                                                                      [
                                                                       { idx: { cached: false,
                                                                                pushPath: true,
                                                                                path: [
                                                                                       { tag: 'value',
                                                                                         value: { value: _descriptor_8.toValue(1n),
                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                       { tag: 'value',
                                                                                         value: { value: _descriptor_8.toValue(12n),
                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                                alignment: _descriptor_13.alignment() }
                                                                                                .value
                                                                                            )) } },
                                                                       { ins: { cached: true,
                                                                                n: 2 } }]);
                                  } else {
                                    if (sub_0 === 16) {
                                      __compactRuntime.queryLedgerState(context,
                                                                        partialProofData,
                                                                        [
                                                                         { idx: { cached: false,
                                                                                  pushPath: true,
                                                                                  path: [
                                                                                         { tag: 'value',
                                                                                           value: { value: _descriptor_8.toValue(0n),
                                                                                                    alignment: _descriptor_8.alignment() } },
                                                                                         { tag: 'value',
                                                                                           value: { value: _descriptor_8.toValue(3n),
                                                                                                    alignment: _descriptor_8.alignment() } }] } },
                                                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                { value: _descriptor_13.toValue(q_0),
                                                                                                  alignment: _descriptor_13.alignment() }
                                                                                                  .value
                                                                                              )) } },
                                                                         { ins: { cached: true,
                                                                                  n: 2 } }]);
                                      __compactRuntime.queryLedgerState(context,
                                                                        partialProofData,
                                                                        [
                                                                         { idx: { cached: false,
                                                                                  pushPath: true,
                                                                                  path: [
                                                                                         { tag: 'value',
                                                                                           value: { value: _descriptor_8.toValue(1n),
                                                                                                    alignment: _descriptor_8.alignment() } },
                                                                                         { tag: 'value',
                                                                                           value: { value: _descriptor_8.toValue(13n),
                                                                                                    alignment: _descriptor_8.alignment() } }] } },
                                                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                { value: _descriptor_13.toValue(q_0),
                                                                                                  alignment: _descriptor_13.alignment() }
                                                                                                  .value
                                                                                              )) } },
                                                                         { ins: { cached: true,
                                                                                  n: 2 } }]);
                                    } else {
                                      if (sub_0 === 17) {
                                        __compactRuntime.queryLedgerState(context,
                                                                          partialProofData,
                                                                          [
                                                                           { idx: { cached: false,
                                                                                    pushPath: true,
                                                                                    path: [
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(0n),
                                                                                                      alignment: _descriptor_8.alignment() } },
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(3n),
                                                                                                      alignment: _descriptor_8.alignment() } }] } },
                                                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                  { value: _descriptor_13.toValue(q_0),
                                                                                                    alignment: _descriptor_13.alignment() }
                                                                                                    .value
                                                                                                )) } },
                                                                           { ins: { cached: true,
                                                                                    n: 2 } }]);
                                        __compactRuntime.queryLedgerState(context,
                                                                          partialProofData,
                                                                          [
                                                                           { idx: { cached: false,
                                                                                    pushPath: true,
                                                                                    path: [
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(1n),
                                                                                                      alignment: _descriptor_8.alignment() } },
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(14n),
                                                                                                      alignment: _descriptor_8.alignment() } }] } },
                                                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                  { value: _descriptor_13.toValue(q_0),
                                                                                                    alignment: _descriptor_13.alignment() }
                                                                                                    .value
                                                                                                )) } },
                                                                           { ins: { cached: true,
                                                                                    n: 2 } }]);
                                      } else {
                                        if (sub_0 === 18) {
                                          __compactRuntime.queryLedgerState(context,
                                                                            partialProofData,
                                                                            [
                                                                             { idx: { cached: false,
                                                                                      pushPath: true,
                                                                                      path: [
                                                                                             { tag: 'value',
                                                                                               value: { value: _descriptor_8.toValue(0n),
                                                                                                        alignment: _descriptor_8.alignment() } },
                                                                                             { tag: 'value',
                                                                                               value: { value: _descriptor_8.toValue(3n),
                                                                                                        alignment: _descriptor_8.alignment() } }] } },
                                                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                    { value: _descriptor_13.toValue(q_0),
                                                                                                      alignment: _descriptor_13.alignment() }
                                                                                                      .value
                                                                                                  )) } },
                                                                             { ins: { cached: true,
                                                                                      n: 2 } }]);
                                          __compactRuntime.queryLedgerState(context,
                                                                            partialProofData,
                                                                            [
                                                                             { idx: { cached: false,
                                                                                      pushPath: true,
                                                                                      path: [
                                                                                             { tag: 'value',
                                                                                               value: { value: _descriptor_8.toValue(2n),
                                                                                                        alignment: _descriptor_8.alignment() } },
                                                                                             { tag: 'value',
                                                                                               value: { value: _descriptor_8.toValue(0n),
                                                                                                        alignment: _descriptor_8.alignment() } }] } },
                                                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                    { value: _descriptor_13.toValue(q_0),
                                                                                                      alignment: _descriptor_13.alignment() }
                                                                                                      .value
                                                                                                  )) } },
                                                                             { ins: { cached: true,
                                                                                      n: 2 } }]);
                                        } else {
                                          if (sub_0 === 19) {
                                            __compactRuntime.queryLedgerState(context,
                                                                              partialProofData,
                                                                              [
                                                                               { idx: { cached: false,
                                                                                        pushPath: true,
                                                                                        path: [
                                                                                               { tag: 'value',
                                                                                                 value: { value: _descriptor_8.toValue(0n),
                                                                                                          alignment: _descriptor_8.alignment() } },
                                                                                               { tag: 'value',
                                                                                                 value: { value: _descriptor_8.toValue(3n),
                                                                                                          alignment: _descriptor_8.alignment() } }] } },
                                                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                      { value: _descriptor_13.toValue(q_0),
                                                                                                        alignment: _descriptor_13.alignment() }
                                                                                                        .value
                                                                                                    )) } },
                                                                               { ins: { cached: true,
                                                                                        n: 2 } }]);
                                            __compactRuntime.queryLedgerState(context,
                                                                              partialProofData,
                                                                              [
                                                                               { idx: { cached: false,
                                                                                        pushPath: true,
                                                                                        path: [
                                                                                               { tag: 'value',
                                                                                                 value: { value: _descriptor_8.toValue(2n),
                                                                                                          alignment: _descriptor_8.alignment() } },
                                                                                               { tag: 'value',
                                                                                                 value: { value: _descriptor_8.toValue(1n),
                                                                                                          alignment: _descriptor_8.alignment() } }] } },
                                                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                      { value: _descriptor_13.toValue(q_0),
                                                                                                        alignment: _descriptor_13.alignment() }
                                                                                                        .value
                                                                                                    )) } },
                                                                               { ins: { cached: true,
                                                                                        n: 2 } }]);
                                          } else {
                                            if (sub_0 === 20) {
                                              __compactRuntime.queryLedgerState(context,
                                                                                partialProofData,
                                                                                [
                                                                                 { idx: { cached: false,
                                                                                          pushPath: true,
                                                                                          path: [
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_8.toValue(0n),
                                                                                                            alignment: _descriptor_8.alignment() } },
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_8.toValue(4n),
                                                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                        { value: _descriptor_13.toValue(q_0),
                                                                                                          alignment: _descriptor_13.alignment() }
                                                                                                          .value
                                                                                                      )) } },
                                                                                 { ins: { cached: true,
                                                                                          n: 2 } }]);
                                              __compactRuntime.queryLedgerState(context,
                                                                                partialProofData,
                                                                                [
                                                                                 { idx: { cached: false,
                                                                                          pushPath: true,
                                                                                          path: [
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_8.toValue(2n),
                                                                                                            alignment: _descriptor_8.alignment() } },
                                                                                                 { tag: 'value',
                                                                                                   value: { value: _descriptor_8.toValue(2n),
                                                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                        { value: _descriptor_13.toValue(q_0),
                                                                                                          alignment: _descriptor_13.alignment() }
                                                                                                          .value
                                                                                                      )) } },
                                                                                 { ins: { cached: true,
                                                                                          n: 2 } }]);
                                            } else {
                                              if (sub_0 === 21) {
                                                __compactRuntime.queryLedgerState(context,
                                                                                  partialProofData,
                                                                                  [
                                                                                   { idx: { cached: false,
                                                                                            pushPath: true,
                                                                                            path: [
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(0n),
                                                                                                              alignment: _descriptor_8.alignment() } },
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(4n),
                                                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                          { value: _descriptor_13.toValue(q_0),
                                                                                                            alignment: _descriptor_13.alignment() }
                                                                                                            .value
                                                                                                        )) } },
                                                                                   { ins: { cached: true,
                                                                                            n: 2 } }]);
                                                __compactRuntime.queryLedgerState(context,
                                                                                  partialProofData,
                                                                                  [
                                                                                   { idx: { cached: false,
                                                                                            pushPath: true,
                                                                                            path: [
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(2n),
                                                                                                              alignment: _descriptor_8.alignment() } },
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(3n),
                                                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                          { value: _descriptor_13.toValue(q_0),
                                                                                                            alignment: _descriptor_13.alignment() }
                                                                                                            .value
                                                                                                        )) } },
                                                                                   { ins: { cached: true,
                                                                                            n: 2 } }]);
                                              } else {
                                                if (sub_0 === 22) {
                                                  __compactRuntime.queryLedgerState(context,
                                                                                    partialProofData,
                                                                                    [
                                                                                     { idx: { cached: false,
                                                                                              pushPath: true,
                                                                                              path: [
                                                                                                     { tag: 'value',
                                                                                                       value: { value: _descriptor_8.toValue(0n),
                                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                                     { tag: 'value',
                                                                                                       value: { value: _descriptor_8.toValue(4n),
                                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                            { value: _descriptor_13.toValue(q_0),
                                                                                                              alignment: _descriptor_13.alignment() }
                                                                                                              .value
                                                                                                          )) } },
                                                                                     { ins: { cached: true,
                                                                                              n: 2 } }]);
                                                  __compactRuntime.queryLedgerState(context,
                                                                                    partialProofData,
                                                                                    [
                                                                                     { idx: { cached: false,
                                                                                              pushPath: true,
                                                                                              path: [
                                                                                                     { tag: 'value',
                                                                                                       value: { value: _descriptor_8.toValue(2n),
                                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                                     { tag: 'value',
                                                                                                       value: { value: _descriptor_8.toValue(4n),
                                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                                     { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                            { value: _descriptor_13.toValue(q_0),
                                                                                                              alignment: _descriptor_13.alignment() }
                                                                                                              .value
                                                                                                          )) } },
                                                                                     { ins: { cached: true,
                                                                                              n: 2 } }]);
                                                } else {
                                                  if (sub_0 === 23) {
                                                    __compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { idx: { cached: false,
                                                                                                pushPath: true,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(0n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(4n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                                                alignment: _descriptor_13.alignment() }
                                                                                                                .value
                                                                                                            )) } },
                                                                                       { ins: { cached: true,
                                                                                                n: 2 } }]);
                                                    __compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { idx: { cached: false,
                                                                                                pushPath: true,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(5n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                                                alignment: _descriptor_13.alignment() }
                                                                                                                .value
                                                                                                            )) } },
                                                                                       { ins: { cached: true,
                                                                                                n: 2 } }]);
                                                  } else {
                                                    __compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { idx: { cached: false,
                                                                                                pushPath: true,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(0n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(5n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                                              { value: _descriptor_13.toValue(q_0),
                                                                                                                alignment: _descriptor_13.alignment() }
                                                                                                                .value
                                                                                                            )) } },
                                                                                       { ins: { cached: true,
                                                                                                n: 2 } }]);
                                                  }
                                                }
                                              }
                                            }
                                          }
                                        }
                                      }
                                    }
                                  }
                                }
                              }
                            }
                          }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    }
    return [];
  }
  _receiptNullifier_0(r_0) {
    return this._nullifierOf_0(this._receiptCommitment_0(r_0), r_0.nonce);
  }
  _nullifierOf_0(commitment_0, nonce_0) {
    return this._persistentHash_0([commitment_0, nonce_0]);
  }
  _activeAmount_0(r_0, i_0) {
    if (i_0 < r_0.lineCount) {
      return r_0.lines[i_0].amount;
    } else {
      return 0n;
    }
  }
  _ticketTotal_0(r_0) {
    return this._activeAmount_0(r_0, 0n) + this._activeAmount_0(r_0, 1n)
           +
           this._activeAmount_0(r_0, 2n)
           +
           this._activeAmount_0(r_0, 3n)
           +
           this._activeAmount_0(r_0, 4n)
           +
           this._activeAmount_0(r_0, 5n)
           +
           this._activeAmount_0(r_0, 6n)
           +
           this._activeAmount_0(r_0, 7n);
  }
  _amountBand_0(total_0) {
    return total_0 < 2000n ?
           1n :
           total_0 < 5000n ?
           2n :
           total_0 < 10000n ? 3n : total_0 < 30000n ? 4n : 5n;
  }
  _ticketBucket_0(r_0) { return this._amountBand_0(this._ticketTotal_0(r_0)); }
  async _bumpTicketBucket_0(context, partialProofData, b_0) {
    if (b_0 === 1n) {
      const tmp_0 = 1n;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(3n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(6n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(tmp_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
    } else {
      if (b_0 === 2n) {
        const tmp_1 = 1n;
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(3n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(7n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(tmp_1),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
      } else {
        if (b_0 === 3n) {
          const tmp_2 = 1n;
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(3n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(8n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(tmp_2),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
        } else {
          if (b_0 === 4n) {
            const tmp_3 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(3n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(9n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_3),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          } else {
            const tmp_4 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(3n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(10n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_4),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          }
        }
      }
    }
    return [];
  }
  async _bumpAvgBand_0(context, partialProofData, b_0) {
    if (b_0 === 1n) {
      const tmp_0 = 1n;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(4n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(9n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(tmp_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
    } else {
      if (b_0 === 2n) {
        const tmp_1 = 1n;
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(4n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(10n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(tmp_1),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
      } else {
        if (b_0 === 3n) {
          const tmp_2 = 1n;
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(4n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(11n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(tmp_2),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
        } else {
          if (b_0 === 4n) {
            const tmp_3 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(4n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(12n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_3),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          } else {
            const tmp_4 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(4n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(13n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_4),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          }
        }
      }
    }
    return [];
  }
  async _bumpAgeBand_0(context, partialProofData, b_0) {
    if (b_0 === 1n) {
      const tmp_0 = 1n;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(4n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(3n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(tmp_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
    } else {
      if (b_0 === 2n) {
        const tmp_1 = 1n;
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(4n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(4n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(tmp_1),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
      } else {
        if (b_0 === 3n) {
          const tmp_2 = 1n;
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(4n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(5n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(tmp_2),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
        } else {
          if (b_0 === 4n) {
            const tmp_3 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(4n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(6n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_3),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          } else {
            if (b_0 === 5n) {
              const tmp_4 = 1n;
              __compactRuntime.queryLedgerState(context,
                                                partialProofData,
                                                [
                                                 { idx: { cached: false,
                                                          pushPath: true,
                                                          path: [
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(4n),
                                                                            alignment: _descriptor_8.alignment() } },
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(7n),
                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                        { value: _descriptor_13.toValue(tmp_4),
                                                                          alignment: _descriptor_13.alignment() }
                                                                          .value
                                                                      )) } },
                                                 { ins: { cached: true, n: 2 } }]);
            } else {
              const tmp_5 = 1n;
              __compactRuntime.queryLedgerState(context,
                                                partialProofData,
                                                [
                                                 { idx: { cached: false,
                                                          pushPath: true,
                                                          path: [
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(4n),
                                                                            alignment: _descriptor_8.alignment() } },
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(8n),
                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                        { value: _descriptor_13.toValue(tmp_5),
                                                                          alignment: _descriptor_13.alignment() }
                                                                          .value
                                                                      )) } },
                                                 { ins: { cached: true, n: 2 } }]);
            }
          }
        }
      }
    }
    return [];
  }
  async _bumpWeekday_0(context, partialProofData, d_0) {
    if (d_0 === 0n) {
      const tmp_0 = 1n;
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(3n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(11n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                { value: _descriptor_13.toValue(tmp_0),
                                                                  alignment: _descriptor_13.alignment() }
                                                                  .value
                                                              )) } },
                                         { ins: { cached: true, n: 2 } }]);
    } else {
      if (d_0 === 1n) {
        const tmp_1 = 1n;
        __compactRuntime.queryLedgerState(context,
                                          partialProofData,
                                          [
                                           { idx: { cached: false,
                                                    pushPath: true,
                                                    path: [
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(3n),
                                                                      alignment: _descriptor_8.alignment() } },
                                                           { tag: 'value',
                                                             value: { value: _descriptor_8.toValue(12n),
                                                                      alignment: _descriptor_8.alignment() } }] } },
                                           { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                  { value: _descriptor_13.toValue(tmp_1),
                                                                    alignment: _descriptor_13.alignment() }
                                                                    .value
                                                                )) } },
                                           { ins: { cached: true, n: 2 } }]);
      } else {
        if (d_0 === 2n) {
          const tmp_2 = 1n;
          __compactRuntime.queryLedgerState(context,
                                            partialProofData,
                                            [
                                             { idx: { cached: false,
                                                      pushPath: true,
                                                      path: [
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(3n),
                                                                        alignment: _descriptor_8.alignment() } },
                                                             { tag: 'value',
                                                               value: { value: _descriptor_8.toValue(13n),
                                                                        alignment: _descriptor_8.alignment() } }] } },
                                             { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                    { value: _descriptor_13.toValue(tmp_2),
                                                                      alignment: _descriptor_13.alignment() }
                                                                      .value
                                                                  )) } },
                                             { ins: { cached: true, n: 2 } }]);
        } else {
          if (d_0 === 3n) {
            const tmp_3 = 1n;
            __compactRuntime.queryLedgerState(context,
                                              partialProofData,
                                              [
                                               { idx: { cached: false,
                                                        pushPath: true,
                                                        path: [
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(3n),
                                                                          alignment: _descriptor_8.alignment() } },
                                                               { tag: 'value',
                                                                 value: { value: _descriptor_8.toValue(14n),
                                                                          alignment: _descriptor_8.alignment() } }] } },
                                               { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                      { value: _descriptor_13.toValue(tmp_3),
                                                                        alignment: _descriptor_13.alignment() }
                                                                        .value
                                                                    )) } },
                                               { ins: { cached: true, n: 2 } }]);
          } else {
            if (d_0 === 4n) {
              const tmp_4 = 1n;
              __compactRuntime.queryLedgerState(context,
                                                partialProofData,
                                                [
                                                 { idx: { cached: false,
                                                          pushPath: true,
                                                          path: [
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(4n),
                                                                            alignment: _descriptor_8.alignment() } },
                                                                 { tag: 'value',
                                                                   value: { value: _descriptor_8.toValue(0n),
                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                        { value: _descriptor_13.toValue(tmp_4),
                                                                          alignment: _descriptor_13.alignment() }
                                                                          .value
                                                                      )) } },
                                                 { ins: { cached: true, n: 2 } }]);
            } else {
              if (d_0 === 5n) {
                const tmp_5 = 1n;
                __compactRuntime.queryLedgerState(context,
                                                  partialProofData,
                                                  [
                                                   { idx: { cached: false,
                                                            pushPath: true,
                                                            path: [
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(4n),
                                                                              alignment: _descriptor_8.alignment() } },
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(1n),
                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                          { value: _descriptor_13.toValue(tmp_5),
                                                                            alignment: _descriptor_13.alignment() }
                                                                            .value
                                                                        )) } },
                                                   { ins: { cached: true, n: 2 } }]);
              } else {
                const tmp_6 = 1n;
                __compactRuntime.queryLedgerState(context,
                                                  partialProofData,
                                                  [
                                                   { idx: { cached: false,
                                                            pushPath: true,
                                                            path: [
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(4n),
                                                                              alignment: _descriptor_8.alignment() } },
                                                                   { tag: 'value',
                                                                     value: { value: _descriptor_8.toValue(2n),
                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                   { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                          { value: _descriptor_13.toValue(tmp_6),
                                                                            alignment: _descriptor_13.alignment() }
                                                                            .value
                                                                        )) } },
                                                   { ins: { cached: true, n: 2 } }]);
              }
            }
          }
        }
      }
    }
    return [];
  }
  async _bumpDayUnits_0(context, partialProofData, key_0, q_0) {
    if (!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                   partialProofData,
                                                                   [
                                                                    { dup: { n: 0 } },
                                                                    { idx: { cached: false,
                                                                             pushPath: false,
                                                                             path: [
                                                                                    { tag: 'value',
                                                                                      value: { value: _descriptor_8.toValue(4n),
                                                                                               alignment: _descriptor_8.alignment() } },
                                                                                    { tag: 'value',
                                                                                      value: { value: _descriptor_8.toValue(14n),
                                                                                               alignment: _descriptor_8.alignment() } }] } },
                                                                    { push: { storage: false,
                                                                              value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                           alignment: _descriptor_0.alignment() }).encode() } },
                                                                    'member',
                                                                    { popeq: { cached: true,
                                                                               result: undefined } }]).value))
    {
      __compactRuntime.queryLedgerState(context,
                                        partialProofData,
                                        [
                                         { idx: { cached: false,
                                                  pushPath: true,
                                                  path: [
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(4n),
                                                                    alignment: _descriptor_8.alignment() } },
                                                         { tag: 'value',
                                                           value: { value: _descriptor_8.toValue(14n),
                                                                    alignment: _descriptor_8.alignment() } }] } },
                                         { push: { storage: false,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { push: { storage: true,
                                                   value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                alignment: _descriptor_0.alignment() }).encode() } },
                                         { ins: { cached: false, n: 1 } },
                                         { ins: { cached: true, n: 2 } }]);
    }
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(14n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_0.toValue(key_0),
                                                                  alignment: _descriptor_0.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(q_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 3 } }]);
    return [];
  }
  async _submitPurchase_0(context,
                          partialProofData,
                          shareAmount_0,
                          shareDate_0,
                          ageBand_0,
                          avgBand_0)
  {
    const receipt_0 = this._getReceipt_0(context, partialProofData);
    const commitment_0 = this._receiptCommitment_0(receipt_0);
    const sealPath_0 = this._getSealPath_0(context,
                                           partialProofData,
                                           commitment_0);
    __compactRuntime.assert(this._equal_5(sealPath_0.leaf, commitment_0),
                            'Path is for another receipt');
    let tmp_0;
    __compactRuntime.assert((tmp_0 = this._merkleTreePathRoot_1(sealPath_0),
                             _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(11n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(tmp_0),
                                                                                                                                               alignment: _descriptor_15.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value)),
                            'Receipt not attested by a registered store');
    const nul_0 = this._nullifierOf_0(commitment_0, receipt_0.nonce);
    __compactRuntime.assert(!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(12n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(nul_0),
                                                                                                                                               alignment: _descriptor_1.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Receipt already used');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(12n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(nul_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    const tmp_1 = this._creditCommitment_0(commitment_0,
                                           this._getCustomerKey_0(context,
                                                                  partialProofData),
                                           this._getCreditRand_0(context,
                                                                 partialProofData));
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(13n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell(__compactRuntime.leafHash(
                                                                                              { value: _descriptor_1.toValue(tmp_1),
                                                                                                alignment: _descriptor_1.alignment() }
                                                                                            )).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: 1 } },
                                       { ins: { cached: true, n: 1 } },
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { dup: { n: 2 } },
                                       { idx: { cached: false,
                                                pushPath: false,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       'root',
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 3 } }]);
    const dated_0 = shareDate_0;
    const day_0 = this._getPurchaseDay_0(context, partialProofData);
    if (dated_0) {
      const t_0 = receipt_0.timestamp + 3600000n;
      let t_1;
      __compactRuntime.assert((t_1 = day_0 * 86400000n, t_1 <= t_0)
                              &&
                              t_0 < (day_0 + 1n) * 86400000n,
                              'Wrong day');
    }
    const count_0 = receipt_0.lineCount;
    await this._folder_2(context,
                         partialProofData,
                         (async (context, partialProofData, t_2, i_0) =>
                          {
                            let t_3;
                            if (t_3 = i_0, t_3 < count_0) {
                              const sub_0 = receipt_0.lines[i_0].subcategory;
                              const q_0 = receipt_0.lines[i_0].qty;
                              await this._bumpSubcategory_0(context,
                                                            partialProofData,
                                                            sub_0,
                                                            q_0);
                              __compactRuntime.queryLedgerState(context,
                                                                partialProofData,
                                                                [
                                                                 { idx: { cached: false,
                                                                          pushPath: true,
                                                                          path: [
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(2n),
                                                                                            alignment: _descriptor_8.alignment() } },
                                                                                 { tag: 'value',
                                                                                   value: { value: _descriptor_8.toValue(6n),
                                                                                            alignment: _descriptor_8.alignment() } }] } },
                                                                 { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                                                        { value: _descriptor_13.toValue(q_0),
                                                                                          alignment: _descriptor_13.alignment() }
                                                                                          .value
                                                                                      )) } },
                                                                 { ins: { cached: true,
                                                                          n: 2 } }]);
                              if (dated_0) {
                                await this._bumpDayUnits_0(context,
                                                           partialProofData,
                                                           day_0 * 32n
                                                           +
                                                           ((t1) => {
                                                             if (t1 > 255n) {
                                                               throw new __compactRuntime.CompactError('aegis.compact line 562 char 45: cast from Field or Uint value to smaller Uint value failed: ' + t1 + ' is greater than 255');
                                                             }
                                                             return t1;
                                                           })(BigInt(sub_0)),
                                                           q_0);
                              }
                            }
                            return t_2;
                          }),
                         [],
                         [0n, 1n, 2n, 3n, 4n, 5n, 6n, 7n]);
    if (shareAmount_0) {
      await this._bumpTicketBucket_0(context,
                                     partialProofData,
                                     this._ticketBucket_0(receipt_0));
    }
    if (dated_0) {
      const week_0 = this._getPurchaseWeek_0(context, partialProofData);
      const shifted_0 = day_0 + 4n;
      let t_4;
      __compactRuntime.assert((t_4 = week_0 * 7n, t_4 <= shifted_0)
                              &&
                              shifted_0 < week_0 * 7n + 7n,
                              'Wrong week');
      let t_5;
      await this._bumpWeekday_0(context,
                                partialProofData,
                                ((t1) => {
                                  if (t1 > 255n) {
                                    throw new __compactRuntime.CompactError('aegis.compact line 579 char 26: cast from Field or Uint value to smaller Uint value failed: ' + t1 + ' is greater than 255');
                                  }
                                  return t1;
                                })((t_5 = week_0 * 7n,
                                    (__compactRuntime.assert(shifted_0 >= t_5,
                                                             'result of subtraction would be negative'),
                                     shifted_0 - t_5))));
    }
    const age_0 = ageBand_0;
    __compactRuntime.assert(age_0 <= 6n, 'Unknown age band');
    if (age_0 !== 0n) {
      await this._bumpAgeBand_0(context, partialProofData, age_0);
    }
    const avg_0 = avgBand_0;
    __compactRuntime.assert(avg_0 <= 5n, 'Unknown average band');
    if (avg_0 !== 0n) {
      await this._bumpAvgBand_0(context, partialProofData, avg_0);
    }
    return [];
  }
  async _seed_0(context,
                partialProofData,
                initMobile_0,
                initTablet_0,
                initComputer_0,
                initCamera_0,
                initAudio_0,
                initGaming_0,
                initShoes_0,
                initTops_0,
                initBottoms_0,
                initAccessories_0,
                initOuterwear_0,
                initGroceries_0,
                initRestaurant_0,
                initCafes_0,
                initFastfood_0,
                initLocalshops_0,
                initEquipment_0,
                initClothing_0,
                initFootwear_0,
                initSupplements_0,
                initFurniture_0,
                initAppliances_0,
                initDecor_0,
                initTools_0,
                initOther_0,
                totalElectronics_0,
                totalFashion_0,
                totalFood_0,
                totalSports_0,
                totalHome_0,
                grandTotal_0,
                ticketsUnder20Init_0,
                tickets20to50Init_0,
                tickets50to100Init_0,
                tickets100to300Init_0,
                ticketsOver300Init_0,
                sundayInit_0,
                mondayInit_0,
                tuesdayInit_0,
                wednesdayInit_0,
                thursdayInit_0,
                fridayInit_0,
                saturdayInit_0,
                age18to24Init_0,
                age25to34Init_0,
                age35to44Init_0,
                age45to54Init_0,
                age55to64Init_0,
                age65plusInit_0,
                avgUnder20Init_0,
                avg20to50Init_0,
                avg50to100Init_0,
                avg100to300Init_0,
                avgOver300Init_0)
  {
    const sk_0 = this._local_secret_key_0(context, partialProofData);
    __compactRuntime.assert(this._equal_6(this._storePublicKey_0(sk_0),
                                          _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                    partialProofData,
                                                                                                    [
                                                                                                     { dup: { n: 0 } },
                                                                                                     { idx: { cached: false,
                                                                                                              pushPath: false,
                                                                                                              path: [
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_8.toValue(2n),
                                                                                                                                alignment: _descriptor_8.alignment() } },
                                                                                                                     { tag: 'value',
                                                                                                                       value: { value: _descriptor_8.toValue(9n),
                                                                                                                                alignment: _descriptor_8.alignment() } }] } },
                                                                                                     { popeq: { cached: false,
                                                                                                                result: undefined } }]).value)),
                            'Not admin');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(6n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initMobile_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(7n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initTablet_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(8n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initComputer_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initCamera_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initAudio_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initGaming_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initShoes_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initTops_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(5n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initBottoms_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(6n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initAccessories_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(7n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initOuterwear_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(8n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initGroceries_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(9n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initRestaurant_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(10n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initCafes_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(11n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initFastfood_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(12n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initLocalshops_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(13n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initEquipment_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(14n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initClothing_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initFootwear_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initSupplements_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initFurniture_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initAppliances_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initDecor_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(5n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initTools_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(totalElectronics_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(totalFashion_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(totalFood_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(totalSports_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(totalHome_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(5n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(initOther_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(6n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(grandTotal_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(6n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(ticketsUnder20Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(7n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tickets20to50Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(8n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tickets50to100Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(9n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tickets100to300Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(10n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(ticketsOver300Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(11n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(sundayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(12n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(mondayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(13n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tuesdayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(14n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(wednesdayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(thursdayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(fridayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(saturdayInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age18to24Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age25to34Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(5n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age35to44Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(6n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age45to54Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(7n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age55to64Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(8n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(age65plusInit_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(9n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(avgUnder20Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(10n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(avg20to50Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(11n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(avg50to100Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(12n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(avg100to300Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(13n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(avgOver300Init_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(8n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tmp_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    return [];
  }
  async _createCampaign_0(context,
                          partialProofData,
                          condition_0,
                          reward_0,
                          discount_0,
                          expiry_0)
  {
    const store_0 = await this._registeredStoreKey_0(context, partialProofData);
    const cond_0 = condition_0;
    const pct_0 = discount_0;
    __compactRuntime.assert(pct_0 >= 1n && pct_0 <= 100n,
                            'Discount must be between 1 and 100');
    let t_0;
    __compactRuntime.assert((t_0 = cond_0.sizeMin, t_0 <= cond_0.sizeMax),
                            'Empty size range');
    const id_0 = _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                           partialProofData,
                                                                           [
                                                                            { dup: { n: 0 } },
                                                                            { idx: { cached: false,
                                                                                     pushPath: false,
                                                                                     path: [
                                                                                            { tag: 'value',
                                                                                              value: { value: _descriptor_8.toValue(2n),
                                                                                                       alignment: _descriptor_8.alignment() } },
                                                                                            { tag: 'value',
                                                                                              value: { value: _descriptor_8.toValue(7n),
                                                                                                       alignment: _descriptor_8.alignment() } }] } },
                                                                            { popeq: { cached: true,
                                                                                       result: undefined } }]).value);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(7n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tmp_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 2 } }]);
    const tmp_1 = { store: store_0,
                    condition: cond_0,
                    reward: reward_0,
                    discount: pct_0,
                    expiry: expiry_0 };
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(14n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(id_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_12.toValue(tmp_1),
                                                                                              alignment: _descriptor_12.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(id_0),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    return id_0;
  }
  async _ownedPurchase_0(context, partialProofData, secret_0) {
    const receipt_0 = this._getReceipt_0(context, partialProofData);
    const commitment_0 = this._receiptCommitment_0(receipt_0);
    const leaf_0 = this._creditCommitment_0(commitment_0,
                                            this._customerPublicKey_0(secret_0),
                                            this._getCreditRand_0(context,
                                                                  partialProofData));
    const path_0 = this._getCreditPath_0(context, partialProofData, leaf_0);
    __compactRuntime.assert(this._equal_7(path_0.leaf, leaf_0),
                            'Path is for another credit');
    const digest_0 = this._merkleTreePathRoot_1(path_0);
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(13n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(digest_0),
                                                                                                                                              alignment: _descriptor_15.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'No verified purchase of yours');
    return [receipt_0, commitment_0];
  }
  async _applyOffer_0(context, partialProofData, campaignId_0) {
    const id_0 = campaignId_0;
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(14n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(id_0),
                                                                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Unknown campaign');
    const campaign_0 = _descriptor_12.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                  partialProofData,
                                                                                  [
                                                                                   { dup: { n: 0 } },
                                                                                   { idx: { cached: false,
                                                                                            pushPath: false,
                                                                                            path: [
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(2n),
                                                                                                              alignment: _descriptor_8.alignment() } },
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_8.toValue(14n),
                                                                                                              alignment: _descriptor_8.alignment() } }] } },
                                                                                   { idx: { cached: false,
                                                                                            pushPath: false,
                                                                                            path: [
                                                                                                   { tag: 'value',
                                                                                                     value: { value: _descriptor_0.toValue(id_0),
                                                                                                              alignment: _descriptor_0.alignment() } }] } },
                                                                                   { popeq: { cached: false,
                                                                                              result: undefined } }]).value);
    const secret_0 = this._getCustomerSecret_0(context, partialProofData);
    const __compact_pattern_tmp2_0 = await this._ownedPurchase_0(context,
                                                                 partialProofData,
                                                                 secret_0);
    const receipt_0 = __compact_pattern_tmp2_0[0];
    const _commitment_0 = __compact_pattern_tmp2_0[1];
    __compactRuntime.assert(this._receiptMeets_0(receipt_0,
                                                 campaign_0.store,
                                                 campaign_0.condition),
                            'Purchase does not meet the offer');
    const coupon_0 = this._couponId_0(id_0, this._couponKey_0(secret_0, id_0));
    __compactRuntime.assert(!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(coupon_0),
                                                                                                                                               alignment: _descriptor_1.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Already applied to this campaign');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(1n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(coupon_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(0n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_0.toValue(id_0),
                                                                  alignment: _descriptor_0.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tmp_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 3 } }]);
    return [];
  }
  async _redeemCoupon_0(context, partialProofData, campaignId_0, key_0) {
    const id_0 = campaignId_0;
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(2n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(14n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(id_0),
                                                                                                                                              alignment: _descriptor_0.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Unknown campaign');
    const sk_0 = this._local_secret_key_0(context, partialProofData);
    __compactRuntime.assert(this._equal_8(this._storePublicKey_0(sk_0),
                                          _descriptor_12.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                                     partialProofData,
                                                                                                     [
                                                                                                      { dup: { n: 0 } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_8.toValue(2n),
                                                                                                                                 alignment: _descriptor_8.alignment() } },
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_8.toValue(14n),
                                                                                                                                 alignment: _descriptor_8.alignment() } }] } },
                                                                                                      { idx: { cached: false,
                                                                                                               pushPath: false,
                                                                                                               path: [
                                                                                                                      { tag: 'value',
                                                                                                                        value: { value: _descriptor_0.toValue(id_0),
                                                                                                                                 alignment: _descriptor_0.alignment() } }] } },
                                                                                                      { popeq: { cached: false,
                                                                                                                 result: undefined } }]).value).store),
                            "Not the campaign's store");
    const coupon_0 = this._couponId_0(id_0, key_0);
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(3n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(1n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(coupon_0),
                                                                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Unknown coupon');
    __compactRuntime.assert(!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(coupon_0),
                                                                                                                                               alignment: _descriptor_1.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Coupon already redeemed');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(2n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(coupon_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    return [];
  }
  async _postReview_0(context, partialProofData, store_0, stars_0) {
    const s_0 = store_0;
    const n_0 = stars_0;
    __compactRuntime.assert(n_0 >= 1n && n_0 <= 5n,
                            'Stars must be between 1 and 5');
    __compactRuntime.assert(_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                      partialProofData,
                                                                                      [
                                                                                       { dup: { n: 0 } },
                                                                                       { idx: { cached: false,
                                                                                                pushPath: false,
                                                                                                path: [
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(3n),
                                                                                                                  alignment: _descriptor_8.alignment() } },
                                                                                                       { tag: 'value',
                                                                                                         value: { value: _descriptor_8.toValue(4n),
                                                                                                                  alignment: _descriptor_8.alignment() } }] } },
                                                                                       { push: { storage: false,
                                                                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(s_0),
                                                                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                                                                       'member',
                                                                                       { popeq: { cached: true,
                                                                                                  result: undefined } }]).value),
                            'Unknown store');
    const secret_0 = this._getCustomerSecret_0(context, partialProofData);
    const __compact_pattern_tmp1_0 = await this._ownedPurchase_0(context,
                                                                 partialProofData,
                                                                 secret_0);
    const receipt_0 = __compact_pattern_tmp1_0[0];
    const commitment_0 = __compact_pattern_tmp1_0[1];
    __compactRuntime.assert(this._equal_9(receipt_0.store, s_0),
                            'No verified purchase at this store');
    const nul_0 = this._persistentHash_2([new Uint8Array([97, 101, 103, 105, 115, 58, 114, 101, 118, 105, 101, 119, 58, 110, 117, 108, 58, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
                                          secret_0,
                                          commitment_0]);
    __compactRuntime.assert(!_descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                                       partialProofData,
                                                                                       [
                                                                                        { dup: { n: 0 } },
                                                                                        { idx: { cached: false,
                                                                                                 pushPath: false,
                                                                                                 path: [
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                                        { tag: 'value',
                                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                                        { push: { storage: false,
                                                                                                  value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(nul_0),
                                                                                                                                               alignment: _descriptor_1.alignment() }).encode() } },
                                                                                        'member',
                                                                                        { popeq: { cached: true,
                                                                                                   result: undefined } }]).value),
                            'Purchase already reviewed');
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } }] } },
                                       { push: { storage: false,
                                                 value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(nul_0),
                                                                                              alignment: _descriptor_1.alignment() }).encode() } },
                                       { push: { storage: true,
                                                 value: __compactRuntime.StateValue.newNull().encode() } },
                                       { ins: { cached: false, n: 1 } },
                                       { ins: { cached: true, n: 2 } }]);
    const tmp_0 = 1n;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(4n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_1.toValue(s_0),
                                                                  alignment: _descriptor_1.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tmp_0),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 3 } }]);
    const tmp_1 = n_0;
    __compactRuntime.queryLedgerState(context,
                                      partialProofData,
                                      [
                                       { idx: { cached: false,
                                                pushPath: true,
                                                path: [
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(3n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_8.toValue(5n),
                                                                  alignment: _descriptor_8.alignment() } },
                                                       { tag: 'value',
                                                         value: { value: _descriptor_1.toValue(s_0),
                                                                  alignment: _descriptor_1.alignment() } }] } },
                                       { addi: { immediate: parseInt(__compactRuntime.valueToBigInt(
                                                              { value: _descriptor_13.toValue(tmp_1),
                                                                alignment: _descriptor_13.alignment() }
                                                                .value
                                                            )) } },
                                       { ins: { cached: true, n: 3 } }]);
    return [];
  }
  _folder_0(f, x, a0) {
    for (let i = 0; i < 10; i++) { x = f(x, a0[i]); }
    return x;
  }
  _folder_1(f, x, a0) {
    for (let i = 0; i < 20; i++) { x = f(x, a0[i]); }
    return x;
  }
  _equal_0(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_1(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_2(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_3(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_4(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_5(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  async _folder_2(context, partialProofData, f, x, a0) {
    for (let i = 0; i < 8; i++) { x = await f(context, partialProofData, x, a0[i]); }
    return x;
  }
  _equal_6(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_7(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_8(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
  _equal_9(x0, y0) {
    if (!x0.every((x, i) => y0[i] === x)) { return false; }
    return true;
  }
}
export function ledger(stateOrChargedState) {
  const state = stateOrChargedState instanceof __compactRuntime.StateValue ? stateOrChargedState : stateOrChargedState.state;
  const chargedState = stateOrChargedState instanceof __compactRuntime.StateValue ? new __compactRuntime.ChargedState(stateOrChargedState) : stateOrChargedState;
  const context = {
    callContext: { currentQueryContext: new __compactRuntime.QueryContext(chargedState, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() },
    costModel: __compactRuntime.CostModel.initialCostModel()
  };
  const partialProofData = {
    input: { value: [], alignment: [] },
    output: undefined,
    publicTranscript: [],
    privateTranscriptOutputs: []
  };
  return {
    get signalsElectronics() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsFashion() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsFood() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsSports() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsHome() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsOther() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(5n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsMobile() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(6n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsTablet() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(7n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsComputer() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(8n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsCamera() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsAudio() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsGaming() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsShoes() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsTops() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsBottoms() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(5n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsAccessories() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(6n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsOuterwear() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(7n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsGroceries() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(8n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsRestaurant() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(9n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsCafes() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(10n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsFastfood() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(11n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsLocalshops() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(12n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsEquipment() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(13n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsClothing() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(14n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsFootwear() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsSupplements() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsFurniture() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsAppliances() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsDecor() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get signalsTools() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(5n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get totalSignals() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(6n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get campaignCount() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(7n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get isSeeded() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(8n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get admin() {
      return _descriptor_1.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(9n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: false,
                                                                                   result: undefined } }]).value);
    },
    registeredStores: {
      isFull(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isFull: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(10n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(1024n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'lt',
                                                                          'neg',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      checkRoot(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`checkRoot: expected 1 argument, received ${args_0.length}`);
        }
        const rt_0 = args_0[0];
        if (!(typeof(rt_0) === 'object' && typeof(rt_0.field) === 'bigint' && rt_0.field >= 0 && rt_0.field <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('checkRoot',
                                     'argument 1',
                                     'aegis.compact line 161 char 1',
                                     'struct MerkleTreeDigest<field: Field>',
                                     rt_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(10n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(rt_0),
                                                                                                                                 alignment: _descriptor_15.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      root(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`root: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[10];
        return ((result) => result             ? __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(result)             : undefined)(self_0.asArray()[0].asBoundedMerkleTree().rehash().root()?.value);
      },
      firstFree(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`first_free: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[10];
        return __compactRuntime.CompactTypeField.fromValue(self_0.asArray()[1].asCell().value);
      },
      pathForLeaf(...args_0) {
        if (args_0.length !== 2) {
          throw new __compactRuntime.CompactError(`path_for_leaf: expected 2 arguments, received ${args_0.length}`);
        }
        const index_0 = args_0[0];
        const leaf_0 = args_0[1];
        if (!(typeof(index_0) === 'bigint' && index_0 >= 0 && index_0 <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 161 char 1',
                                     'Field',
                                     index_0)
        }
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 2',
                                     'aegis.compact line 161 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[10];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(10, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().pathForLeaf(    index_0,    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      findPathForLeaf(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`find_path_for_leaf: expected 1 argument, received ${args_0.length}`);
        }
        const leaf_0 = args_0[0];
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('find_path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 161 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[10];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(10, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().findPathForLeaf(    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      history(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`history: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[10];
        return self_0.asArray()[2].asMap().keys().map(  (elem) => __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    sealedReceipts: {
      isFull(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isFull: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(11n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(1048576n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'lt',
                                                                          'neg',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      checkRoot(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`checkRoot: expected 1 argument, received ${args_0.length}`);
        }
        const rt_0 = args_0[0];
        if (!(typeof(rt_0) === 'object' && typeof(rt_0.field) === 'bigint' && rt_0.field >= 0 && rt_0.field <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('checkRoot',
                                     'argument 1',
                                     'aegis.compact line 169 char 1',
                                     'struct MerkleTreeDigest<field: Field>',
                                     rt_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(11n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(rt_0),
                                                                                                                                 alignment: _descriptor_15.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      root(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`root: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[11];
        return ((result) => result             ? __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(result)             : undefined)(self_0.asArray()[0].asBoundedMerkleTree().rehash().root()?.value);
      },
      firstFree(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`first_free: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[11];
        return __compactRuntime.CompactTypeField.fromValue(self_0.asArray()[1].asCell().value);
      },
      pathForLeaf(...args_0) {
        if (args_0.length !== 2) {
          throw new __compactRuntime.CompactError(`path_for_leaf: expected 2 arguments, received ${args_0.length}`);
        }
        const index_0 = args_0[0];
        const leaf_0 = args_0[1];
        if (!(typeof(index_0) === 'bigint' && index_0 >= 0 && index_0 <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 169 char 1',
                                     'Field',
                                     index_0)
        }
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 2',
                                     'aegis.compact line 169 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[11];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(20, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().pathForLeaf(    index_0,    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      findPathForLeaf(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`find_path_for_leaf: expected 1 argument, received ${args_0.length}`);
        }
        const leaf_0 = args_0[0];
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('find_path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 169 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[11];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(20, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().findPathForLeaf(    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      history(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`history: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[11];
        return self_0.asArray()[2].asMap().keys().map(  (elem) => __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    usedReceipts: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(12n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(12n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 171 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(12n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[12];
        return self_0.asMap().keys().map((elem) => _descriptor_1.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    credits: {
      isFull(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isFull: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(13n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(1048576n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'lt',
                                                                          'neg',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      checkRoot(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`checkRoot: expected 1 argument, received ${args_0.length}`);
        }
        const rt_0 = args_0[0];
        if (!(typeof(rt_0) === 'object' && typeof(rt_0.field) === 'bigint' && rt_0.field >= 0 && rt_0.field <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('checkRoot',
                                     'argument 1',
                                     'aegis.compact line 175 char 1',
                                     'struct MerkleTreeDigest<field: Field>',
                                     rt_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(13n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_15.toValue(rt_0),
                                                                                                                                 alignment: _descriptor_15.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      root(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`root: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[13];
        return ((result) => result             ? __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(result)             : undefined)(self_0.asArray()[0].asBoundedMerkleTree().rehash().root()?.value);
      },
      firstFree(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`first_free: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[13];
        return __compactRuntime.CompactTypeField.fromValue(self_0.asArray()[1].asCell().value);
      },
      pathForLeaf(...args_0) {
        if (args_0.length !== 2) {
          throw new __compactRuntime.CompactError(`path_for_leaf: expected 2 arguments, received ${args_0.length}`);
        }
        const index_0 = args_0[0];
        const leaf_0 = args_0[1];
        if (!(typeof(index_0) === 'bigint' && index_0 >= 0 && index_0 <= __compactRuntime.MAX_FIELD)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 175 char 1',
                                     'Field',
                                     index_0)
        }
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('path_for_leaf',
                                     'argument 2',
                                     'aegis.compact line 175 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[13];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(20, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().pathForLeaf(    index_0,    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      findPathForLeaf(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`find_path_for_leaf: expected 1 argument, received ${args_0.length}`);
        }
        const leaf_0 = args_0[0];
        if (!(leaf_0.buffer instanceof ArrayBuffer && leaf_0.BYTES_PER_ELEMENT === 1 && leaf_0.length === 32)) {
          __compactRuntime.typeError('find_path_for_leaf',
                                     'argument 1',
                                     'aegis.compact line 175 char 1',
                                     'Bytes<32>',
                                     leaf_0)
        }
        const self_0 = state.asArray()[2].asArray()[13];
        return ((result) => result             ? new __compactRuntime.CompactTypeMerkleTreePath(20, _descriptor_1).fromValue(result)             : undefined)(  self_0.asArray()[0].asBoundedMerkleTree().rehash().findPathForLeaf(    {      value: _descriptor_1.toValue(leaf_0),      alignment: _descriptor_1.alignment()    }  )?.value);
      },
      history(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`history: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[13];
        return self_0.asArray()[2].asMap().keys().map(  (elem) => __compactRuntime.CompactTypeMerkleTreeDigest.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    campaigns: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 178 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'aegis.compact line 178 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        return _descriptor_12.fromValue(__compactRuntime.queryLedgerState(context,
                                                                          partialProofData,
                                                                          [
                                                                           { dup: { n: 0 } },
                                                                           { idx: { cached: false,
                                                                                    pushPath: false,
                                                                                    path: [
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(2n),
                                                                                                      alignment: _descriptor_8.alignment() } },
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_8.toValue(14n),
                                                                                                      alignment: _descriptor_8.alignment() } }] } },
                                                                           { idx: { cached: false,
                                                                                    pushPath: false,
                                                                                    path: [
                                                                                           { tag: 'value',
                                                                                             value: { value: _descriptor_0.toValue(key_0),
                                                                                                      alignment: _descriptor_0.alignment() } }] } },
                                                                           { popeq: { cached: false,
                                                                                      result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[2].asArray()[14];
        return self_0.asMap().keys().map(  (key) => {    const value = self_0.asMap().get(key).asCell();    return [      _descriptor_0.fromValue(key.value),      _descriptor_12.fromValue(value.value)    ];  })[Symbol.iterator]();
      }
    },
    applications: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(0n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(0n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 179 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(0n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'aegis.compact line 179 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        if (state.asArray()[3].asArray()[0].asMap().get({ value: _descriptor_0.toValue(key_0),
                                                          alignment: _descriptor_0.alignment() }) === undefined) {
          throw new __compactRuntime.CompactError(`Map value undefined for ${key_0}`);
        }
        return {
          read(...args_1) {
            if (args_1.length !== 0) {
              throw new __compactRuntime.CompactError(`read: expected 0 arguments, received ${args_1.length}`);
            }
            return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                             partialProofData,
                                                                             [
                                                                              { dup: { n: 0 } },
                                                                              { idx: { cached: false,
                                                                                       pushPath: false,
                                                                                       path: [
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(3n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(0n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_0.toValue(key_0),
                                                                                                         alignment: _descriptor_0.alignment() } }] } },
                                                                              { popeq: { cached: true,
                                                                                         result: undefined } }]).value);
          }
        }
      }
    },
    coupons: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 182 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(1n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3].asArray()[1];
        return self_0.asMap().keys().map((elem) => _descriptor_1.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    redeemedCoupons: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 183 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(2n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3].asArray()[2];
        return self_0.asMap().keys().map((elem) => _descriptor_1.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    reviewed: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const elem_0 = args_0[0];
        if (!(elem_0.buffer instanceof ArrayBuffer && elem_0.BYTES_PER_ELEMENT === 1 && elem_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 186 char 1',
                                     'Bytes<32>',
                                     elem_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(elem_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      [Symbol.iterator](...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`iter: expected 0 arguments, received ${args_0.length}`);
        }
        const self_0 = state.asArray()[3].asArray()[3];
        return self_0.asMap().keys().map((elem) => _descriptor_1.fromValue(elem.value))[Symbol.iterator]();
      }
    },
    storeReviews: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 187 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(key_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'aegis.compact line 187 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        if (state.asArray()[3].asArray()[4].asMap().get({ value: _descriptor_1.toValue(key_0),
                                                          alignment: _descriptor_1.alignment() }) === undefined) {
          throw new __compactRuntime.CompactError(`Map value undefined for ${key_0}`);
        }
        return {
          read(...args_1) {
            if (args_1.length !== 0) {
              throw new __compactRuntime.CompactError(`read: expected 0 arguments, received ${args_1.length}`);
            }
            return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                             partialProofData,
                                                                             [
                                                                              { dup: { n: 0 } },
                                                                              { idx: { cached: false,
                                                                                       pushPath: false,
                                                                                       path: [
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(3n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(4n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_1.toValue(key_0),
                                                                                                         alignment: _descriptor_1.alignment() } }] } },
                                                                              { popeq: { cached: true,
                                                                                         result: undefined } }]).value);
          }
        }
      }
    },
    storeStars: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(5n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(5n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 188 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(3n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(5n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_1.toValue(key_0),
                                                                                                                                 alignment: _descriptor_1.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'aegis.compact line 188 char 1',
                                     'Bytes<32>',
                                     key_0)
        }
        if (state.asArray()[3].asArray()[5].asMap().get({ value: _descriptor_1.toValue(key_0),
                                                          alignment: _descriptor_1.alignment() }) === undefined) {
          throw new __compactRuntime.CompactError(`Map value undefined for ${key_0}`);
        }
        return {
          read(...args_1) {
            if (args_1.length !== 0) {
              throw new __compactRuntime.CompactError(`read: expected 0 arguments, received ${args_1.length}`);
            }
            return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                             partialProofData,
                                                                             [
                                                                              { dup: { n: 0 } },
                                                                              { idx: { cached: false,
                                                                                       pushPath: false,
                                                                                       path: [
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(3n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(5n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_1.toValue(key_0),
                                                                                                         alignment: _descriptor_1.alignment() } }] } },
                                                                              { popeq: { cached: true,
                                                                                         result: undefined } }]).value);
          }
        }
      }
    },
    get ticketsUnder20() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(6n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get tickets20to50() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(7n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get tickets50to100() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(8n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get tickets100to300() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(9n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get ticketsOver300() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(10n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysSunday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(11n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysMonday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(12n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysTuesday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(13n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysWednesday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(14n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysThursday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(0n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysFriday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(1n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get buysSaturday() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(2n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age18to24() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(3n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age25to34() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age35to44() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(5n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age45to54() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(6n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age55to64() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(7n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get age65plus() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(8n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get avgUnder20() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(9n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get avg20to50() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(10n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get avg50to100() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(11n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get avg100to300() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(12n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    get avgOver300() {
      return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                       partialProofData,
                                                                       [
                                                                        { dup: { n: 0 } },
                                                                        { idx: { cached: false,
                                                                                 pushPath: false,
                                                                                 path: [
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(4n),
                                                                                                   alignment: _descriptor_8.alignment() } },
                                                                                        { tag: 'value',
                                                                                          value: { value: _descriptor_8.toValue(13n),
                                                                                                   alignment: _descriptor_8.alignment() } }] } },
                                                                        { popeq: { cached: true,
                                                                                   result: undefined } }]).value);
    },
    unitsByDay: {
      isEmpty(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`isEmpty: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(0n),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'eq',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      size(...args_0) {
        if (args_0.length !== 0) {
          throw new __compactRuntime.CompactError(`size: expected 0 arguments, received ${args_0.length}`);
        }
        return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          'size',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      member(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`member: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('member',
                                     'argument 1',
                                     'aegis.compact line 228 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        return _descriptor_2.fromValue(__compactRuntime.queryLedgerState(context,
                                                                         partialProofData,
                                                                         [
                                                                          { dup: { n: 0 } },
                                                                          { idx: { cached: false,
                                                                                   pushPath: false,
                                                                                   path: [
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(4n),
                                                                                                     alignment: _descriptor_8.alignment() } },
                                                                                          { tag: 'value',
                                                                                            value: { value: _descriptor_8.toValue(14n),
                                                                                                     alignment: _descriptor_8.alignment() } }] } },
                                                                          { push: { storage: false,
                                                                                    value: __compactRuntime.StateValue.newCell({ value: _descriptor_0.toValue(key_0),
                                                                                                                                 alignment: _descriptor_0.alignment() }).encode() } },
                                                                          'member',
                                                                          { popeq: { cached: true,
                                                                                     result: undefined } }]).value);
      },
      lookup(...args_0) {
        if (args_0.length !== 1) {
          throw new __compactRuntime.CompactError(`lookup: expected 1 argument, received ${args_0.length}`);
        }
        const key_0 = args_0[0];
        if (!(typeof(key_0) === 'bigint' && key_0 >= 0n && key_0 <= 18446744073709551615n)) {
          __compactRuntime.typeError('lookup',
                                     'argument 1',
                                     'aegis.compact line 228 char 1',
                                     'Uint<0..18446744073709551616>',
                                     key_0)
        }
        if (state.asArray()[4].asArray()[14].asMap().get({ value: _descriptor_0.toValue(key_0),
                                                           alignment: _descriptor_0.alignment() }) === undefined) {
          throw new __compactRuntime.CompactError(`Map value undefined for ${key_0}`);
        }
        return {
          read(...args_1) {
            if (args_1.length !== 0) {
              throw new __compactRuntime.CompactError(`read: expected 0 arguments, received ${args_1.length}`);
            }
            return _descriptor_0.fromValue(__compactRuntime.queryLedgerState(context,
                                                                             partialProofData,
                                                                             [
                                                                              { dup: { n: 0 } },
                                                                              { idx: { cached: false,
                                                                                       pushPath: false,
                                                                                       path: [
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(4n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_8.toValue(14n),
                                                                                                         alignment: _descriptor_8.alignment() } },
                                                                                              { tag: 'value',
                                                                                                value: { value: _descriptor_0.toValue(key_0),
                                                                                                         alignment: _descriptor_0.alignment() } }] } },
                                                                              { popeq: { cached: true,
                                                                                         result: undefined } }]).value);
          }
        }
      }
    }
  };
}
const _emptyContext = {
  callContext: { currentQueryContext: new __compactRuntime.QueryContext(new __compactRuntime.ContractState().data, __compactRuntime.dummyContractAddress()), currentGasCost: __compactRuntime.emptyRunningCost() }
};
const _dummyContract = new Contract({
  getPurchaseDay: (...args) => undefined,
  getPurchaseWeek: (...args) => undefined,
  getSealPath: (...args) => undefined,
  local_secret_key: (...args) => undefined,
  getStorePath: (...args) => undefined,
  getReceipt: (...args) => undefined,
  getCustomerKey: (...args) => undefined,
  getCreditRand: (...args) => undefined,
  getCustomerSecret: (...args) => undefined,
  getCreditPath: (...args) => undefined
});
export const pureCircuits = {
  storePublicKey: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`storePublicKey: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const sk_0 = args_0[0];
    if (!(sk_0.buffer instanceof ArrayBuffer && sk_0.BYTES_PER_ELEMENT === 1 && sk_0.length === 32)) {
      __compactRuntime.typeError('storePublicKey',
                                 'argument 1',
                                 'aegis.compact line 250 char 1',
                                 'Bytes<32>',
                                 sk_0)
    }
    return _dummyContract._storePublicKey_0(sk_0);
  },
  customerPublicKey: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`customerPublicKey: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const secret_0 = args_0[0];
    if (!(secret_0.buffer instanceof ArrayBuffer && secret_0.BYTES_PER_ELEMENT === 1 && secret_0.length === 32)) {
      __compactRuntime.typeError('customerPublicKey',
                                 'argument 1',
                                 'aegis.compact line 256 char 1',
                                 'Bytes<32>',
                                 secret_0)
    }
    return _dummyContract._customerPublicKey_0(secret_0);
  },
  receiptCommitment: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`receiptCommitment: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const r_0 = args_0[0];
    if (!(typeof(r_0) === 'object' && r_0.store.buffer instanceof ArrayBuffer && r_0.store.BYTES_PER_ELEMENT === 1 && r_0.store.length === 32 && Array.isArray(r_0.lines) && r_0.lines.length === 8 && r_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(r_0.lineCount) === 'bigint' && r_0.lineCount >= 0n && r_0.lineCount <= 255n && typeof(r_0.timestamp) === 'bigint' && r_0.timestamp >= 0n && r_0.timestamp <= 18446744073709551615n && r_0.nonce.buffer instanceof ArrayBuffer && r_0.nonce.BYTES_PER_ELEMENT === 1 && r_0.nonce.length === 32)) {
      __compactRuntime.typeError('receiptCommitment',
                                 'argument 1',
                                 'aegis.compact line 266 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 r_0)
    }
    return _dummyContract._receiptCommitment_0(r_0);
  },
  creditCommitment: (...args_0) => {
    if (args_0.length !== 3) {
      throw new __compactRuntime.CompactError(`creditCommitment: expected 3 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const receipt_0 = args_0[0];
    const owner_0 = args_0[1];
    const rand_0 = args_0[2];
    if (!(receipt_0.buffer instanceof ArrayBuffer && receipt_0.BYTES_PER_ELEMENT === 1 && receipt_0.length === 32)) {
      __compactRuntime.typeError('creditCommitment',
                                 'argument 1',
                                 'aegis.compact line 270 char 1',
                                 'Bytes<32>',
                                 receipt_0)
    }
    if (!(owner_0.buffer instanceof ArrayBuffer && owner_0.BYTES_PER_ELEMENT === 1 && owner_0.length === 32)) {
      __compactRuntime.typeError('creditCommitment',
                                 'argument 2',
                                 'aegis.compact line 270 char 1',
                                 'Bytes<32>',
                                 owner_0)
    }
    if (!(rand_0.buffer instanceof ArrayBuffer && rand_0.BYTES_PER_ELEMENT === 1 && rand_0.length === 32)) {
      __compactRuntime.typeError('creditCommitment',
                                 'argument 3',
                                 'aegis.compact line 270 char 1',
                                 'Bytes<32>',
                                 rand_0)
    }
    return _dummyContract._creditCommitment_0(receipt_0, owner_0, rand_0);
  },
  creditRand: (...args_0) => {
    if (args_0.length !== 2) {
      throw new __compactRuntime.CompactError(`creditRand: expected 2 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const secret_0 = args_0[0];
    const receipt_0 = args_0[1];
    if (!(secret_0.buffer instanceof ArrayBuffer && secret_0.BYTES_PER_ELEMENT === 1 && secret_0.length === 32)) {
      __compactRuntime.typeError('creditRand',
                                 'argument 1',
                                 'aegis.compact line 277 char 1',
                                 'Bytes<32>',
                                 secret_0)
    }
    if (!(receipt_0.buffer instanceof ArrayBuffer && receipt_0.BYTES_PER_ELEMENT === 1 && receipt_0.length === 32)) {
      __compactRuntime.typeError('creditRand',
                                 'argument 2',
                                 'aegis.compact line 277 char 1',
                                 'Bytes<32>',
                                 receipt_0)
    }
    return _dummyContract._creditRand_0(secret_0, receipt_0);
  },
  couponKey: (...args_0) => {
    if (args_0.length !== 2) {
      throw new __compactRuntime.CompactError(`couponKey: expected 2 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const secret_0 = args_0[0];
    const campaignId_0 = args_0[1];
    if (!(secret_0.buffer instanceof ArrayBuffer && secret_0.BYTES_PER_ELEMENT === 1 && secret_0.length === 32)) {
      __compactRuntime.typeError('couponKey',
                                 'argument 1',
                                 'aegis.compact line 285 char 1',
                                 'Bytes<32>',
                                 secret_0)
    }
    if (!(typeof(campaignId_0) === 'bigint' && campaignId_0 >= 0n && campaignId_0 <= 18446744073709551615n)) {
      __compactRuntime.typeError('couponKey',
                                 'argument 2',
                                 'aegis.compact line 285 char 1',
                                 'Uint<0..18446744073709551616>',
                                 campaignId_0)
    }
    return _dummyContract._couponKey_0(secret_0, campaignId_0);
  },
  couponId: (...args_0) => {
    if (args_0.length !== 2) {
      throw new __compactRuntime.CompactError(`couponId: expected 2 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const campaignId_0 = args_0[0];
    const key_0 = args_0[1];
    if (!(typeof(campaignId_0) === 'bigint' && campaignId_0 >= 0n && campaignId_0 <= 18446744073709551615n)) {
      __compactRuntime.typeError('couponId',
                                 'argument 1',
                                 'aegis.compact line 293 char 1',
                                 'Uint<0..18446744073709551616>',
                                 campaignId_0)
    }
    if (!(key_0.buffer instanceof ArrayBuffer && key_0.BYTES_PER_ELEMENT === 1 && key_0.length === 32)) {
      __compactRuntime.typeError('couponId',
                                 'argument 2',
                                 'aegis.compact line 293 char 1',
                                 'Bytes<32>',
                                 key_0)
    }
    return _dummyContract._couponId_0(campaignId_0, key_0);
  },
  meets: (...args_0) => {
    if (args_0.length !== 5) {
      throw new __compactRuntime.CompactError(`meets: expected 5 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const line_0 = args_0[0];
    const purchaseStore_0 = args_0[1];
    const timestamp_0 = args_0[2];
    const campaignStore_0 = args_0[3];
    const c_0 = args_0[4];
    if (!(typeof(line_0) === 'object' && typeof(line_0.subcategory) === 'number' && line_0.subcategory >= 0 && line_0.subcategory <= 24 && typeof(line_0.color) === 'number' && line_0.color >= 0 && line_0.color <= 13 && typeof(line_0.sizeScale) === 'number' && line_0.sizeScale >= 0 && line_0.sizeScale <= 2 && typeof(line_0.size) === 'bigint' && line_0.size >= 0n && line_0.size <= 255n && typeof(line_0.qty) === 'bigint' && line_0.qty >= 0n && line_0.qty <= 65535n && typeof(line_0.amount) === 'bigint' && line_0.amount >= 0n && line_0.amount <= 18446744073709551615n)) {
      __compactRuntime.typeError('meets',
                                 'argument 1',
                                 'aegis.compact line 302 char 1',
                                 'struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>',
                                 line_0)
    }
    if (!(purchaseStore_0.buffer instanceof ArrayBuffer && purchaseStore_0.BYTES_PER_ELEMENT === 1 && purchaseStore_0.length === 32)) {
      __compactRuntime.typeError('meets',
                                 'argument 2',
                                 'aegis.compact line 302 char 1',
                                 'Bytes<32>',
                                 purchaseStore_0)
    }
    if (!(typeof(timestamp_0) === 'bigint' && timestamp_0 >= 0n && timestamp_0 <= 18446744073709551615n)) {
      __compactRuntime.typeError('meets',
                                 'argument 3',
                                 'aegis.compact line 302 char 1',
                                 'Uint<0..18446744073709551616>',
                                 timestamp_0)
    }
    if (!(campaignStore_0.buffer instanceof ArrayBuffer && campaignStore_0.BYTES_PER_ELEMENT === 1 && campaignStore_0.length === 32)) {
      __compactRuntime.typeError('meets',
                                 'argument 4',
                                 'aegis.compact line 302 char 1',
                                 'Bytes<32>',
                                 campaignStore_0)
    }
    if (!(typeof(c_0) === 'object' && typeof(c_0.subcategory) === 'object' && typeof(c_0.subcategory.is_some) === 'boolean' && typeof(c_0.subcategory.value) === 'number' && c_0.subcategory.value >= 0 && c_0.subcategory.value <= 24 && typeof(c_0.color) === 'object' && typeof(c_0.color.is_some) === 'boolean' && typeof(c_0.color.value) === 'number' && c_0.color.value >= 0 && c_0.color.value <= 13 && typeof(c_0.sizeScale) === 'number' && c_0.sizeScale >= 0 && c_0.sizeScale <= 2 && typeof(c_0.sizeMin) === 'bigint' && c_0.sizeMin >= 0n && c_0.sizeMin <= 255n && typeof(c_0.sizeMax) === 'bigint' && c_0.sizeMax >= 0n && c_0.sizeMax <= 255n && typeof(c_0.minAmount) === 'bigint' && c_0.minAmount >= 0n && c_0.minAmount <= 18446744073709551615n && typeof(c_0.purchasedAfter) === 'bigint' && c_0.purchasedAfter >= 0n && c_0.purchasedAfter <= 18446744073709551615n && typeof(c_0.store) === 'number' && c_0.store >= 0 && c_0.store <= 2)) {
      __compactRuntime.typeError('meets',
                                 'argument 5',
                                 'aegis.compact line 302 char 1',
                                 'struct Condition<subcategory: struct Maybe<is_some: Boolean, value: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>>, color: struct Maybe<is_some: Boolean, value: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>>, sizeScale: Enum<SizeScale, none, shoe, apparel>, sizeMin: Uint<0..256>, sizeMax: Uint<0..256>, minAmount: Uint<0..18446744073709551616>, purchasedAfter: Uint<0..18446744073709551616>, store: Enum<StoreRule, any, same, other>>',
                                 c_0)
    }
    return _dummyContract._meets_0(line_0,
                                   purchaseStore_0,
                                   timestamp_0,
                                   campaignStore_0,
                                   c_0);
  },
  receiptMeets: (...args_0) => {
    if (args_0.length !== 3) {
      throw new __compactRuntime.CompactError(`receiptMeets: expected 3 arguments (as invoked from Typescript), received ${args_0.length}`);
    }
    const r_0 = args_0[0];
    const campaignStore_0 = args_0[1];
    const c_0 = args_0[2];
    if (!(typeof(r_0) === 'object' && r_0.store.buffer instanceof ArrayBuffer && r_0.store.BYTES_PER_ELEMENT === 1 && r_0.store.length === 32 && Array.isArray(r_0.lines) && r_0.lines.length === 8 && r_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(r_0.lineCount) === 'bigint' && r_0.lineCount >= 0n && r_0.lineCount <= 255n && typeof(r_0.timestamp) === 'bigint' && r_0.timestamp >= 0n && r_0.timestamp <= 18446744073709551615n && r_0.nonce.buffer instanceof ArrayBuffer && r_0.nonce.BYTES_PER_ELEMENT === 1 && r_0.nonce.length === 32)) {
      __compactRuntime.typeError('receiptMeets',
                                 'argument 1',
                                 'aegis.compact line 319 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 r_0)
    }
    if (!(campaignStore_0.buffer instanceof ArrayBuffer && campaignStore_0.BYTES_PER_ELEMENT === 1 && campaignStore_0.length === 32)) {
      __compactRuntime.typeError('receiptMeets',
                                 'argument 2',
                                 'aegis.compact line 319 char 1',
                                 'Bytes<32>',
                                 campaignStore_0)
    }
    if (!(typeof(c_0) === 'object' && typeof(c_0.subcategory) === 'object' && typeof(c_0.subcategory.is_some) === 'boolean' && typeof(c_0.subcategory.value) === 'number' && c_0.subcategory.value >= 0 && c_0.subcategory.value <= 24 && typeof(c_0.color) === 'object' && typeof(c_0.color.is_some) === 'boolean' && typeof(c_0.color.value) === 'number' && c_0.color.value >= 0 && c_0.color.value <= 13 && typeof(c_0.sizeScale) === 'number' && c_0.sizeScale >= 0 && c_0.sizeScale <= 2 && typeof(c_0.sizeMin) === 'bigint' && c_0.sizeMin >= 0n && c_0.sizeMin <= 255n && typeof(c_0.sizeMax) === 'bigint' && c_0.sizeMax >= 0n && c_0.sizeMax <= 255n && typeof(c_0.minAmount) === 'bigint' && c_0.minAmount >= 0n && c_0.minAmount <= 18446744073709551615n && typeof(c_0.purchasedAfter) === 'bigint' && c_0.purchasedAfter >= 0n && c_0.purchasedAfter <= 18446744073709551615n && typeof(c_0.store) === 'number' && c_0.store >= 0 && c_0.store <= 2)) {
      __compactRuntime.typeError('receiptMeets',
                                 'argument 3',
                                 'aegis.compact line 319 char 1',
                                 'struct Condition<subcategory: struct Maybe<is_some: Boolean, value: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>>, color: struct Maybe<is_some: Boolean, value: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>>, sizeScale: Enum<SizeScale, none, shoe, apparel>, sizeMin: Uint<0..256>, sizeMax: Uint<0..256>, minAmount: Uint<0..18446744073709551616>, purchasedAfter: Uint<0..18446744073709551616>, store: Enum<StoreRule, any, same, other>>',
                                 c_0)
    }
    return _dummyContract._receiptMeets_0(r_0, campaignStore_0, c_0);
  },
  receiptNullifier: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`receiptNullifier: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const r_0 = args_0[0];
    if (!(typeof(r_0) === 'object' && r_0.store.buffer instanceof ArrayBuffer && r_0.store.BYTES_PER_ELEMENT === 1 && r_0.store.length === 32 && Array.isArray(r_0.lines) && r_0.lines.length === 8 && r_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(r_0.lineCount) === 'bigint' && r_0.lineCount >= 0n && r_0.lineCount <= 255n && typeof(r_0.timestamp) === 'bigint' && r_0.timestamp >= 0n && r_0.timestamp <= 18446744073709551615n && r_0.nonce.buffer instanceof ArrayBuffer && r_0.nonce.BYTES_PER_ELEMENT === 1 && r_0.nonce.length === 32)) {
      __compactRuntime.typeError('receiptNullifier',
                                 'argument 1',
                                 'aegis.compact line 437 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 r_0)
    }
    return _dummyContract._receiptNullifier_0(r_0);
  },
  ticketTotal: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`ticketTotal: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const r_0 = args_0[0];
    if (!(typeof(r_0) === 'object' && r_0.store.buffer instanceof ArrayBuffer && r_0.store.BYTES_PER_ELEMENT === 1 && r_0.store.length === 32 && Array.isArray(r_0.lines) && r_0.lines.length === 8 && r_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(r_0.lineCount) === 'bigint' && r_0.lineCount >= 0n && r_0.lineCount <= 255n && typeof(r_0.timestamp) === 'bigint' && r_0.timestamp >= 0n && r_0.timestamp <= 18446744073709551615n && r_0.nonce.buffer instanceof ArrayBuffer && r_0.nonce.BYTES_PER_ELEMENT === 1 && r_0.nonce.length === 32)) {
      __compactRuntime.typeError('ticketTotal',
                                 'argument 1',
                                 'aegis.compact line 453 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 r_0)
    }
    return _dummyContract._ticketTotal_0(r_0);
  },
  amountBand: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`amountBand: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const total_0 = args_0[0];
    if (!(typeof(total_0) === 'bigint' && total_0 >= 0n && total_0 <= 340282366920938463463374607431768211455n)) {
      __compactRuntime.typeError('amountBand',
                                 'argument 1',
                                 'aegis.compact line 461 char 1',
                                 'Uint<0..340282366920938463463374607431768211456>',
                                 total_0)
    }
    return _dummyContract._amountBand_0(total_0);
  },
  ticketBucket: (...args_0) => {
    if (args_0.length !== 1) {
      throw new __compactRuntime.CompactError(`ticketBucket: expected 1 argument (as invoked from Typescript), received ${args_0.length}`);
    }
    const r_0 = args_0[0];
    if (!(typeof(r_0) === 'object' && r_0.store.buffer instanceof ArrayBuffer && r_0.store.BYTES_PER_ELEMENT === 1 && r_0.store.length === 32 && Array.isArray(r_0.lines) && r_0.lines.length === 8 && r_0.lines.every((t) => typeof(t) === 'object' && typeof(t.subcategory) === 'number' && t.subcategory >= 0 && t.subcategory <= 24 && typeof(t.color) === 'number' && t.color >= 0 && t.color <= 13 && typeof(t.sizeScale) === 'number' && t.sizeScale >= 0 && t.sizeScale <= 2 && typeof(t.size) === 'bigint' && t.size >= 0n && t.size <= 255n && typeof(t.qty) === 'bigint' && t.qty >= 0n && t.qty <= 65535n && typeof(t.amount) === 'bigint' && t.amount >= 0n && t.amount <= 18446744073709551615n) && typeof(r_0.lineCount) === 'bigint' && r_0.lineCount >= 0n && r_0.lineCount <= 255n && typeof(r_0.timestamp) === 'bigint' && r_0.timestamp >= 0n && r_0.timestamp <= 18446744073709551615n && r_0.nonce.buffer instanceof ArrayBuffer && r_0.nonce.BYTES_PER_ELEMENT === 1 && r_0.nonce.length === 32)) {
      __compactRuntime.typeError('ticketBucket',
                                 'argument 1',
                                 'aegis.compact line 466 char 1',
                                 'struct Receipt<store: Bytes<32>, lines: Vector<8, struct ReceiptLine<subcategory: Enum<Subcategory, mobile, tablet, computer, camera, audio, gaming, shoes, tops, bottoms, accessories, outerwear, groceries, restaurant, cafes, fastfood, localshops, equipment, clothing, footwear, supplements, furniture, appliances, decor, tools, other>, color: Enum<Color, none, black, white, grey, blue, red, green, yellow, orange, pink, purple, brown, beige, multicolor>, sizeScale: Enum<SizeScale, none, shoe, apparel>, size: Uint<0..256>, qty: Uint<0..65536>, amount: Uint<0..18446744073709551616>>>, lineCount: Uint<0..256>, timestamp: Uint<0..18446744073709551616>, nonce: Bytes<32>>',
                                 r_0)
    }
    return _dummyContract._ticketBucket_0(r_0);
  }
};
export const expectedVk = {
  'applyOffer': '1d586481a8ccea76f6e299bca8fcb679fa01ea7d1eb0dc90c470253e361da530',
  'attestReceipt': '05b73616aed4330f6a1ebc0b0385ad8dcc17a344d3da130af8b57a7c7d531934',
  'createCampaign': 'f06efa37d3543688e4383f40301325de20be0e675f18de7bdf083e37d53e2f9d',
  'postReview': '1b0529751da49e682d5255170a3bb9a5cc1534479c2622f73f507d8a3441aff1',
  'redeemCoupon': '2841e9be66d8d255c601dd4994788a256e8143998542b7cbc506d954aafaa73c',
  'registerStore': '5547c9492cb837646f405fb0a438219f5d9dcd8994bdfaf450a7b5b4317ab923',
  'seed': 'b89fddec05998b2802798a800bf575a5761db55cb024513dd542ee29fc6d9d77',
  'submitPurchase': '3c3c52758aee399842c947e051d209a714ad65297b171b26c3cd442befbe5af0',
};

export const circuitSignatures = {
  'storePublicKey': {pure: true, provable: false, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'customerPublicKey': {pure: true, provable: false, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'receiptCommitment': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'Receipt', elements: [{name: 'store', type: {tag: 'Bytes', length: 32}}, {name: 'lines', type: {tag: 'Vector', length: 8, type: {tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}}}, {name: 'lineCount', type: {tag: 'Uint', maxval: '255'}}, {name: 'timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'nonce', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Bytes', length: 32}},
  'creditCommitment': {pure: true, provable: false, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'creditRand': {pure: true, provable: false, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'couponKey': {pure: true, provable: false, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Bytes', length: 32}},
  'couponId': {pure: true, provable: false, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Bytes', length: 32}},
  'meets': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}, {tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Bytes', length: 32}, {tag: 'Struct', name: 'Condition', elements: [{name: 'subcategory', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}]}}, {name: 'color', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}]}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'sizeMin', type: {tag: 'Uint', maxval: '255'}}, {name: 'sizeMax', type: {tag: 'Uint', maxval: '255'}}, {name: 'minAmount', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'purchasedAfter', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'store', type: {tag: 'Enum', name: 'StoreRule', elements: ['any', 'same', 'other']}}]}], resultType: {tag: 'Boolean'}},
  'receiptMeets': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'Receipt', elements: [{name: 'store', type: {tag: 'Bytes', length: 32}}, {name: 'lines', type: {tag: 'Vector', length: 8, type: {tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}}}, {name: 'lineCount', type: {tag: 'Uint', maxval: '255'}}, {name: 'timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'nonce', type: {tag: 'Bytes', length: 32}}]}, {tag: 'Bytes', length: 32}, {tag: 'Struct', name: 'Condition', elements: [{name: 'subcategory', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}]}}, {name: 'color', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}]}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'sizeMin', type: {tag: 'Uint', maxval: '255'}}, {name: 'sizeMax', type: {tag: 'Uint', maxval: '255'}}, {name: 'minAmount', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'purchasedAfter', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'store', type: {tag: 'Enum', name: 'StoreRule', elements: ['any', 'same', 'other']}}]}], resultType: {tag: 'Boolean'}},
  'registerStore': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'attestReceipt': {pure: false, provable: true, argumentTypes: [], resultType: {tag: 'Tuple', types: []}},
  'receiptNullifier': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'Receipt', elements: [{name: 'store', type: {tag: 'Bytes', length: 32}}, {name: 'lines', type: {tag: 'Vector', length: 8, type: {tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}}}, {name: 'lineCount', type: {tag: 'Uint', maxval: '255'}}, {name: 'timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'nonce', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Bytes', length: 32}},
  'ticketTotal': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'Receipt', elements: [{name: 'store', type: {tag: 'Bytes', length: 32}}, {name: 'lines', type: {tag: 'Vector', length: 8, type: {tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}}}, {name: 'lineCount', type: {tag: 'Uint', maxval: '255'}}, {name: 'timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'nonce', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Uint', maxval: '340282366920938463463374607431768211455'}},
  'amountBand': {pure: true, provable: false, argumentTypes: [{tag: 'Uint', maxval: '340282366920938463463374607431768211455'}], resultType: {tag: 'Uint', maxval: '255'}},
  'ticketBucket': {pure: true, provable: false, argumentTypes: [{tag: 'Struct', name: 'Receipt', elements: [{name: 'store', type: {tag: 'Bytes', length: 32}}, {name: 'lines', type: {tag: 'Vector', length: 8, type: {tag: 'Struct', name: 'ReceiptLine', elements: [{name: 'subcategory', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}, {name: 'color', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'size', type: {tag: 'Uint', maxval: '255'}}, {name: 'qty', type: {tag: 'Uint', maxval: '65535'}}, {name: 'amount', type: {tag: 'Uint', maxval: '18446744073709551615'}}]}}}, {name: 'lineCount', type: {tag: 'Uint', maxval: '255'}}, {name: 'timestamp', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'nonce', type: {tag: 'Bytes', length: 32}}]}], resultType: {tag: 'Uint', maxval: '255'}},
  'submitPurchase': {pure: false, provable: true, argumentTypes: [{tag: 'Boolean'}, {tag: 'Boolean'}, {tag: 'Uint', maxval: '255'}, {tag: 'Uint', maxval: '255'}], resultType: {tag: 'Tuple', types: []}},
  'seed': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}, {tag: 'Uint', maxval: '65535'}], resultType: {tag: 'Tuple', types: []}},
  'createCampaign': {pure: false, provable: true, argumentTypes: [{tag: 'Struct', name: 'Condition', elements: [{name: 'subcategory', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}]}}, {name: 'color', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}]}}, {name: 'sizeScale', type: {tag: 'Enum', name: 'SizeScale', elements: ['none', 'shoe', 'apparel']}}, {name: 'sizeMin', type: {tag: 'Uint', maxval: '255'}}, {name: 'sizeMax', type: {tag: 'Uint', maxval: '255'}}, {name: 'minAmount', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'purchasedAfter', type: {tag: 'Uint', maxval: '18446744073709551615'}}, {name: 'store', type: {tag: 'Enum', name: 'StoreRule', elements: ['any', 'same', 'other']}}]}, {tag: 'Struct', name: 'Reward', elements: [{name: 'subcategory', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Subcategory', elements: ['mobile', 'tablet', 'computer', 'camera', 'audio', 'gaming', 'shoes', 'tops', 'bottoms', 'accessories', 'outerwear', 'groceries', 'restaurant', 'cafes', 'fastfood', 'localshops', 'equipment', 'clothing', 'footwear', 'supplements', 'furniture', 'appliances', 'decor', 'tools', 'other']}}]}}, {name: 'color', type: {tag: 'Struct', name: 'Maybe', elements: [{name: 'is_some', type: {tag: 'Boolean'}}, {name: 'value', type: {tag: 'Enum', name: 'Color', elements: ['none', 'black', 'white', 'grey', 'blue', 'red', 'green', 'yellow', 'orange', 'pink', 'purple', 'brown', 'beige', 'multicolor']}}]}}]}, {tag: 'Uint', maxval: '255'}, {tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Uint', maxval: '18446744073709551615'}},
  'applyOffer': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}], resultType: {tag: 'Tuple', types: []}},
  'redeemCoupon': {pure: false, provable: true, argumentTypes: [{tag: 'Uint', maxval: '18446744073709551615'}, {tag: 'Bytes', length: 32}], resultType: {tag: 'Tuple', types: []}},
  'postReview': {pure: false, provable: true, argumentTypes: [{tag: 'Bytes', length: 32}, {tag: 'Uint', maxval: '255'}], resultType: {tag: 'Tuple', types: []}},
};

export const declaredInterfaces = {};

//# sourceMappingURL=index.js.map
