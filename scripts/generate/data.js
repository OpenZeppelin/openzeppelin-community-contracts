export const TYPES = Object.fromEntries(
  [
    { name: 'Uint', type: 'uint256', size: 256 },
    { name: 'String', type: 'string' },
    { name: 'Bytes', type: 'bytes' },
    { name: 'Bytes32x2', type: 'bytes32[2]', length: 2, base: 'bytes32' },
  ].map(t => [t.name, { ...t, location: t.size ? '' : 'memory' }]),
);

export const SET_TYPES = [{ name: 'Bytes32x2Set', value: TYPES.Bytes32x2 }];

export const MAP_TYPES = [
  { name: 'BytesToUintMap', keySet: { name: 'BytesSet' }, key: TYPES.Bytes, value: TYPES.Uint },
  { name: 'StringToStringMap', keySet: { name: 'StringSet' }, key: TYPES.String, value: TYPES.String },
];
