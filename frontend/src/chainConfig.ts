// Constantes de la red y del contrato desplegado, sin ningún import pesado.

export const NETWORK_ID = 'preprod';

// Dirección del contrato ya desplegado en preprod (backend/.contract-address-preprod).
// Dato público (cualquiera puede verlo en el indexador), así que fijarlo aquí
// no revela nada que no se pudiera ver ya; evita depender del backend solo
// para saber qué contrato consultar. Si algún día se despliega uno nuevo,
// hay que actualizar esta constante a mano.
// Rama experimental: el contrato de las recompensas (el de main es 2f117c9e...).
export const CONTRACT_ADDRESS = 'dd99d81e2edba64e212b9695d7a35b00cec15048302bd1accf5b51089c7b1b9c';
