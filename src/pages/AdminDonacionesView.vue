<script setup>
import { onMounted } from 'vue';
import BaseAlert from '../components/ui/BaseAlert.vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';
import BaseInput from '../components/ui/BaseInput.vue';
import BasePaginacion from '../components/ui/BasePaginacion.vue';
import BaseStatus from '../components/ui/BaseStatus.vue';
import LoadingContext from '../components/ui/LoadingContext.vue';
import { textosEstadoDonacion, variantesEstadoDonacion } from '../constants/estadosDonacion.js';
import useModeracion from '../composables/useModeracion.js';
import usePaginacion from '../composables/usePaginacion.js';
import { formatearFecha } from '../lib/fechas.js';

const { cargando, error, busqueda, filtroEstado, donacionesFiltradas, cargarDonaciones } = useModeracion();

const donacionesPorPagina = 6;

const { pagina, total, visibles } = usePaginacion(donacionesFiltradas, () => {
    return `${busqueda.value}|${filtroEstado.value}`;
}, donacionesPorPagina);

const filtros = [
    { valor: 'en_revision', etiqueta: 'En revisión' },
    { valor: 'receta_pendiente', etiqueta: 'Receta pendiente' },
    { valor: 'publicadas', etiqueta: 'Publicadas' },
    { valor: 'rechazadas', etiqueta: 'Rechazadas' },
    { valor: 'todas', etiqueta: 'Todas' },
];

onMounted(cargarDonaciones);
</script>

<template>
    <section class="flex flex-col gap-4">
        <header class="flex flex-col gap-1">
            <BaseH1 class="text-balance">Donaciones</BaseH1>
            <p class="text-pretty text-muted">Revisá las donaciones que no coinciden con el vademécum, validá las recetas y moderá las publicadas.</p>
        </header>

        <BaseInput
            id="busqueda-donaciones"
            v-model="busqueda"
            type="search"
            label="Buscar donaciones"
            placeholder="Nombre comercial o principio activo"
        />

        <div class="flex flex-wrap gap-2" aria-label="Filtrar donaciones por estado">
            <BaseButton
                v-for="filtro in filtros"
                :key="filtro.valor"
                size="sm"
                :variant="filtroEstado === filtro.valor ? 'outline' : 'neutral'"
                :aria-pressed="filtroEstado === filtro.valor"
                @click="filtroEstado = filtro.valor"
            >
                {{ filtro.etiqueta }}
            </BaseButton>
        </div>

        <LoadingContext :loading="cargando" mensaje="Cargando donaciones...">
            <div v-if="error !== ''" class="flex flex-col items-start gap-3">
                <BaseAlert variant="error" :message="error" />
                <BaseButton variant="outline" @click="cargarDonaciones">Reintentar</BaseButton>
            </div>
            <BaseAlert v-else-if="total === 0" variant="info" message="No hay donaciones para mostrar." />
            <template v-else>
                <p class="text-muted">{{ total }} donaciones</p>
                <ul class="flex list-none flex-col gap-3 md:grid md:grid-cols-2">
                    <li
                        v-for="donacion in visibles"
                        :key="donacion.id"
                        class="flex min-w-0 flex-col gap-3 rounded-lg border border-line bg-surface p-4 shadow-sm"
                    >
                        <div class="min-w-0">
                            <h2 class="text-balance break-words text-lg text-primary">{{ donacion.nombre_comercial }}</h2>
                            <p class="mt-1 break-words text-sm text-muted">
                                {{ donacion.principio_activo }} · {{ donacion.concentracion }} · {{ donacion.forma_farmaceutica }}
                            </p>
                            <p class="text-sm text-muted">Cantidad: {{ donacion.cantidad_disponible }}</p>
                            <p class="text-sm text-icon">Vence: {{ formatearFecha(donacion.fecha_vencimiento) }}</p>
                        </div>
                        <BaseStatus :variant="variantesEstadoDonacion[donacion.estado_visible] ?? 'neutral'">
                            {{ textosEstadoDonacion[donacion.estado_visible] ?? donacion.estado_visible }}
                        </BaseStatus>
                        <RouterLink
                            :to="{ name: 'admin-donacion-detalle', params: { id: donacion.id } }"
                            custom
                            v-slot="{ navigate }"
                        >
                            <BaseButton variant="outline" class="w-full sm:w-auto sm:self-start" @click="navigate">
                                Revisar
                            </BaseButton>
                        </RouterLink>
                    </li>
                </ul>
                <BasePaginacion v-model:pagina="pagina" :total="total" :por-pagina="donacionesPorPagina" />
            </template>
        </LoadingContext>
    </section>
</template>
