import { ref } from 'vue';

export default function useFotosDni() {
    const fotoFrente = ref(null);
    const fotoDorso = ref(null);
    const enviandoDni = ref(false);

    function elegirFrente(archivos) {
        fotoFrente.value = archivos[0] || null;
    }

    function elegirDorso(archivos) {
        fotoDorso.value = archivos[0] || null;
    }

    function quitarFrente() {
        fotoFrente.value = null;
    }

    function quitarDorso() {
        fotoDorso.value = null;
    }

    function reiniciarFotos() {
        fotoFrente.value = null;
        fotoDorso.value = null;
    }

    return { fotoFrente, fotoDorso, enviandoDni, elegirFrente, elegirDorso, quitarFrente, quitarDorso, reiniciarFotos };
}
