<script setup>
import { lugaresAdheridos } from '../../constants/lugaresAdheridos.js';
import LugarCard from './LugarCard.vue';
</script>

<template>
    <section class="flex flex-col gap-4" aria-labelledby="lugares-adheridos-titulo">
        <div class="flex items-center justify-between gap-3">
            <h2 id="lugares-adheridos-titulo" class="min-w-0 text-balance text-foreground">
                Lugares adheridos
            </h2>
            <RouterLink
                :to="{ name: 'adheridos' }"
                class="inline-flex min-h-11 shrink-0 items-center font-sans text-sm font-semibold text-icon transition duration-150 ease-out hover:brightness-110 focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background motion-reduce:transition-none"
                aria-label="Ver más lugares adheridos"
            >
                Ver más
            </RouterLink>
        </div>

        <ul class="grid max-w-3xl grid-cols-2 gap-3 sm:gap-4">
            <li v-for="lugar in lugaresAdheridos" :key="lugar.id" class="min-w-0">
                <LugarCard :lugar="lugar" />
            </li>
        </ul>
    </section>
</template>
