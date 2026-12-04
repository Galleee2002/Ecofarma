<script setup>
import { ChevronLeft, MapPin } from '@lucide/vue';
import LugarCard from '../components/layout/LugarCard.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import { lugaresAdheridos } from '../constants/lugaresAdheridos.js';

function crearEnlaceMapa(lugar) {
    const destino = encodeURIComponent(`${lugar.direccion}, Buenos Aires, Argentina`);
    return `https://www.google.com/maps/dir/?api=1&destination=${destino}`;
}
</script>

<template>
    <main class="pagina">
        <RouterLink :to="{ name: 'home' }" class="boton-volver-circular" aria-label="Volver al inicio">
            <ChevronLeft :size="22" aria-hidden="true" />
        </RouterLink>

        <header class="flex flex-col gap-1">
            <BaseH1 class="text-balance">Lugares adheridos</BaseH1>
            <p class="text-muted">Farmacias y clínicas que forman parte de ecofarma.</p>
        </header>

        <section>
            <h2 class="sr-only">Listado de lugares</h2>
            <ul class="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <li v-for="lugar in lugaresAdheridos" :key="lugar.id" class="min-w-0">
                    <LugarCard :lugar="lugar">
                        <a
                            :href="crearEnlaceMapa(lugar)"
                            target="_blank"
                            rel="noopener noreferrer"
                            class="enlace-chat gap-2"
                            :aria-label="`Cómo llegar a ${lugar.nombre} (se abre en otra pestaña)`"
                        >
                            <MapPin :size="18" aria-hidden="true" />
                            Cómo llegar
                        </a>
                    </LugarCard>
                </li>
            </ul>
        </section>
    </main>
</template>
