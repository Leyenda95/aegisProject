// Constantes de la red y del contrato desplegado, sin ningún import pesado.

export const NETWORK_ID = 'preprod';

// Dirección del contrato ya desplegado en preprod (backend/.contract-address-preprod-experimental).
// Dato público (cualquiera puede verlo en el indexador), así que fijarlo aquí
// no revela nada que no se pudiera ver ya; evita depender del backend solo
// para saber qué contrato consultar. Si algún día se despliega uno nuevo,
// hay que actualizar esta constante a mano.
// El contrato anterior (2f117c9e...) solo se lee para el histórico (LEGACY_CONTRACT_ADDRESS).
export const CONTRACT_ADDRESS = '7d198197998da8de9a0d6d58b586f8e99026ccb0fe5492fc36c963cb70194f0b';
