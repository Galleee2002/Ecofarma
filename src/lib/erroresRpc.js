const CODIGO_SIN_PERMISO = '42501';
const CODIGO_REGLA_DE_NEGOCIO = 'P0001';

// Las RPC del panel de administración devuelven sus reglas de negocio con el mensaje ya escrito en español.
export function mensajeDeErrorRpc(error, mensajePorDefecto) {
    if (error.code === CODIGO_SIN_PERMISO) {
        return 'Tu cuenta no tiene permisos de administrador.';
    }
    if (error.code === CODIGO_REGLA_DE_NEGOCIO) {
        return error.message;
    }
    return mensajePorDefecto;
}
