export function coincidePorInicio(campo, texto) {
    if (texto === '') {
        return true;
    }

    const valor = campo === null || campo === undefined ? '' : String(campo);
    const partes = valor.toLowerCase().split(/\s+/).filter(Boolean);
    const terminos = texto.toLowerCase().split(/\s+/).filter(Boolean);

    return terminos.every((termino) => {
        return partes.some((parte) => {
            return parte.startsWith(termino);
        });
    });
}
