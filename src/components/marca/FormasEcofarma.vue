<template>
    <!--
        Recorte de la composición original (public/ecofarma_original_exacto_y_vectores.svg).
        Solo esquina superior derecha e inferior izquierda, a la mitad de la escala
        de la composición completa: la altura del contenedor sigue equivaliendo a 989px.
    -->
    <div
        class="pointer-events-none absolute inset-0 overflow-hidden"
        style="container-type: size"
        aria-hidden="true"
    >
        <div class="absolute top-0 right-0 h-[39.8382cqh] w-[52.4772cqh] origin-top-right scale-50 overflow-hidden">
            <img
                src="/ecofarma_original_exacto_y_vectores.svg"
                alt=""
                draggable="false"
                class="absolute top-0 left-[-154.6006cqh] h-[100cqh] w-[207.0779cqh] max-w-none"
            />
        </div>
        <div class="absolute bottom-0 left-0 h-[42.7705cqh] w-[31.5470cqh] origin-bottom-left scale-50 overflow-hidden">
            <img
                src="/ecofarma_original_exacto_y_vectores.svg"
                alt=""
                draggable="false"
                class="absolute top-[-57.2295cqh] left-0 h-[100cqh] w-[207.0779cqh] max-w-none"
            />
        </div>
    </div>
</template>
