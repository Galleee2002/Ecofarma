<script setup>
import { useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import BaseButton from '../components/ui/BaseButton.vue';
import BaseH1 from '../components/ui/BaseH1.vue';

const router = useRouter();

function volver() {
    if (window.history.length > 1) {
        router.back();
        return;
    }
    router.push({ name: 'recibir' });
}

// Se desplaza sin cambiar la URL para que "Volver" siga saliendo de la página.
function irASeccion(id) {
    const reducido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id).scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
}
</script>

<template>
    <main class="fondo-trama min-h-[calc(100dvh-5rem)]">
        <div class="pagina-media gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-8">
            <button type="button" class="boton-volver-circular cursor-pointer" aria-label="Volver" @click="volver">
                <ChevronLeft :size="22" aria-hidden="true" />
            </button>
            <article class="flex flex-col gap-8 rounded-md bg-surface p-4 shadow-md sm:p-8">
                <header class="flex flex-col gap-2">
                    <BaseH1 class="text-balance text-xl sm:text-3xl">
                        Declaración Jurada de ecofarma
                    </BaseH1>
                    <p class="text-sm text-muted">
                        Declaraciones del receptor y del donante.
                    </p>
                </header>

                <nav class="grid grid-cols-1 gap-2 min-[360px]:grid-cols-2" aria-label="Declaraciones">
                    <BaseButton type="button" variant="outline" @click="irASeccion('receptor')">
                        Soy receptor
                    </BaseButton>
                    <BaseButton type="button" variant="outline" @click="irASeccion('donante')">
                        Soy donante
                    </BaseButton>
                </nav>

                <section id="receptor" class="flex scroll-mt-4 flex-col gap-4">
                    <h2 class="font-heading text-lg font-bold text-foreground sm:text-xl">
                        Declaración Jurada del Receptor
                    </h2>
                    <p class="text-foreground">
                        Mediante la aceptación de la presente Declaración Jurada, manifiesto que la información
                        proporcionada para solicitar el medicamento es verdadera y que conozco las condiciones aplicables
                        a su recepción mediante ecofarma.
                    </p>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">1. Destinatario del medicamento</h3>
                        <p class="text-foreground">Al solicitar el medicamento deberé indicar:</p>
                        <ul class="list-disc space-y-1 pl-5 text-foreground">
                            <li>el motivo de la solicitud; y</li>
                            <li>si el medicamento será utilizado por mí o por otra persona.</li>
                        </ul>
                        <p class="text-foreground">
                            Cuando solicite el medicamento para un tercero, la solicitud quedará registrada con mis datos
                            como solicitante y deberé indicar el nombre de la persona que será destinataria y consumirá
                            el medicamento.
                        </p>
                        <p class="text-foreground">
                            Entiendo que ecofarma no verifica la identidad del destinatario.
                        </p>
                        <p class="text-foreground">
                            Declaro que los datos proporcionados sobre mí y, cuando corresponda, sobre el destinatario del
                            medicamento son verdaderos y corresponden a las personas involucradas en la operación.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">2. Indicación médica o receta</h3>
                        <p class="text-foreground">
                            Si el medicamento se encuentra sujeto a prescripción conforme a la normativa aplicable,
                            declaro que la persona que utilizará el medicamento posee una indicación médica o receta válida
                            correspondiente a dicho medicamento.
                        </p>
                        <p class="text-foreground">
                            Cuando el medicamento requiera receta según el vademécum de ecofarma, deberé adjuntar a la
                            solicitud una foto de la receta. Cuando sea de venta libre, este requisito no será exigible.
                        </p>
                        <p class="text-foreground">
                            Comprendo que un administrador de ecofarma revisará la foto de la receta antes de habilitar
                            la entrega y podrá rechazarla, en cuyo caso la solicitud se cancelará. Esta revisión se limita
                            a la imagen adjunta y no garantiza la autenticidad ni la vigencia de la receta.
                        </p>
                        <p class="text-foreground">
                            Comprendo que solicitar un medicamento mediante ecofarma no constituye una prescripción,
                            recomendación médica ni indicación de tratamiento por parte de la plataforma.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">3. Verificación al recibir el medicamento</h3>
                        <p class="text-foreground">
                            Antes de aceptar definitivamente la unidad entregada, me comprometo a comprobar que:
                        </p>
                        <ul class="list-disc space-y-1 pl-5 text-foreground">
                            <li>corresponde al medicamento solicitado;</li>
                            <li>los datos principales coinciden con los registrados en ecofarma;</li>
                            <li>el lote y vencimiento coinciden con los informados;</li>
                            <li>el medicamento no está vencido;</li>
                            <li>conserva una identificación legible;</li>
                            <li>no presenta signos evidentes de adulteración, manipulación o deterioro;</li>
                            <li>
                                y, cuando el envase exterior haya sido abierto, los blísters u otros envases primarios
                                permanecen cerrados e íntegros.
                            </li>
                        </ul>
                        <p class="text-foreground">
                            Si detecto alguna inconsistencia, me comprometo a no aceptar el medicamento, no entregar mi
                            código de retiro y cancelar la solicitud desde la plataforma.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">4. Alcance de la validación de ecofarma</h3>
                        <p class="text-foreground">
                            Reconozco que ecofarma puede verificar la información digital disponible sobre el medicamento
                            y contrastarla con sus fuentes de información.
                        </p>
                        <p class="text-foreground">
                            Comprendo que ecofarma no realiza una inspección física de la unidad que recibiré ni certifica
                            su calidad física, integridad o condiciones reales de conservación.
                        </p>
                        <p class="text-foreground">
                            La inclusión de un medicamento en el vademécum de ecofarma determina su elegibilidad inicial
                            dentro de la plataforma, pero la operación permanece sujeta a las restricciones legales,
                            sanitarias y operativas aplicables.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">5. Entrega</h3>
                        <p class="text-foreground">
                            Comprendo que la entrega física se realiza directamente entre particulares y que ecofarma
                            actúa únicamente como plataforma intermediaria.
                        </p>
                        <p class="text-foreground">
                            ecofarma no recibe, almacena, transporta, manipula ni custodia físicamente el medicamento
                            durante la entrega.
                        </p>
                        <p class="text-foreground">
                            La entrega se coordina con el donante a través del chat de la solicitud.
                        </p>
                        <p class="text-foreground">
                            Para confirmar la recepción, entregaré al donante el código de retiro de 6 dígitos que figura
                            en “Mis solicitudes” únicamente en el momento de la entrega y después de haber revisado el
                            medicamento. El donante cargará ese código en la plataforma y la solicitud quedará registrada
                            como entregada.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">6. Rechazo y cancelación</h3>
                        <p class="text-foreground">
                            Si el medicamento ofrecido no coincide con lo publicado o presenta alguna irregularidad, podré
                            rechazarlo y cancelar la solicitud desde el chat.
                        </p>
                        <p class="text-foreground">
                            Comprendo que tanto el donante como yo podemos cancelar una solicitud mientras la entrega no
                            haya sido confirmada. Al cancelarse, el medicamento vuelve a quedar disponible en el catálogo
                            mientras se encuentre vigente.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">7. Registro de la declaración y de la operación</h3>
                        <p class="text-foreground">
                            Acepto que ecofarma conserve vinculados a esta operación: usuario donante, usuario receptor,
                            nombre del destinatario cuando sea un tercero, motivo de la solicitud, receta cuando se
                            adjunte, medicamento, lote, fecha de vencimiento, fotografías, fecha y hora de la aceptación
                            de esta Declaración Jurada, mensajes del chat, estado de la solicitud y fecha de la entrega.
                        </p>
                        <p class="text-foreground">
                            Entiendo que, si el donante elimina una publicación que volvió a estar disponible, también se
                            eliminan sus solicitudes canceladas y los chats asociados.
                        </p>
                        <p class="text-foreground">
                            Declaro que he leído y comprendido la presente Declaración Jurada del Receptor y ratifico
                            la veracidad de la información proporcionada.
                        </p>
                    </div>
                </section>

                <section id="donante" class="flex scroll-mt-4 flex-col gap-4 border-t border-line pt-8">
                    <h2 class="font-heading text-lg font-bold text-foreground sm:text-xl">
                        Declaración Jurada del Donante
                    </h2>
                    <p class="text-foreground">
                        Mediante la aceptación de la presente Declaración Jurada, manifiesto que la información
                        proporcionada respecto del medicamento ofrecido en donación es verdadera, completa y corresponde a
                        la unidad que será entregada. La acepto al registrarme y se aplica a cada medicamento que publique.
                    </p>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">1. Sobre el medicamento</h3>
                        <p class="text-foreground">Declaro que:</p>
                        <ul class="list-disc space-y-1 pl-5 text-foreground">
                            <li>El medicamento fue obtenido legítimamente y se encuentra legítimamente en mi poder.</li>
                            <li>El medicamento corresponde al producto informado y registrado en ecofarma.</li>
                            <li>
                                Los datos cargados en la plataforma, incluyendo medicamento, presentación, lote y fecha de
                                vencimiento, corresponden exactamente a la unidad que será entregada.
                            </li>
                            <li>
                                Las fotografías cargadas corresponden a la unidad concreta que será entregada, reflejando
                                su estado actual.
                            </li>
                            <li>
                                El medicamento no se encuentra vencido y continuará vigente al momento de realizarse la
                                entrega.
                            </li>
                            <li>
                                El medicamento conserva su envase original, posee identificación legible y no presenta
                                signos de adulteración, manipulación, modificación o deterioro que puedan afectar su
                                identificación o seguridad.
                            </li>
                            <li>
                                En caso de que el envase exterior haya sido abierto, las unidades o envases primarios que
                                contienen el medicamento —por ejemplo, blísters— permanecen cerrados, íntegros y sin signos
                                de manipulación.
                            </li>
                            <li>
                                El medicamento fue conservado respetando las condiciones de almacenamiento indicadas para
                                el producto y, según mi conocimiento, no estuvo expuesto a circunstancias que pudieran
                                alterar sus condiciones.
                            </li>
                        </ul>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">2. Obligación de informar cambios</h3>
                        <p class="text-foreground">
                            Me comprometo a no entregar el medicamento si, después de su publicación y antes de la
                            entrega:
                        </p>
                        <ul class="list-disc space-y-1 pl-5 text-foreground">
                            <li>vence;</li>
                            <li>pierde su identificación;</li>
                            <li>se abre o manipula su envase primario;</li>
                            <li>sufre daños;</li>
                            <li>se altera su estado;</li>
                            <li>o deja de coincidir con la información o fotografías registradas en ecofarma.</li>
                        </ul>
                        <p class="text-foreground">
                            En cualquiera de estos casos deberé cancelar la solicitud activa, si la hubiera, informando la
                            situación al receptor por el chat, y eliminar la publicación desde “Mis donaciones”.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">3. Solicitudes realizadas para terceros</h3>
                        <p class="text-foreground">
                            Entiendo que un usuario de ecofarma puede solicitar el medicamento para otra persona.
                        </p>
                        <p class="text-foreground">
                            En esos casos, el solicitante indica el nombre del destinatario al hacer la solicitud.
                            ecofarma solo revisa previamente la foto de la receta, cuando el medicamento la requiere, y no
                            verifica la identidad del destinatario.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">4. Alcance de la validación de ecofarma</h3>
                        <p class="text-foreground">
                            Reconozco que ecofarma puede verificar la información digital disponible sobre el medicamento
                            y contrastarla con sus fuentes de información.
                        </p>
                        <p class="text-foreground">
                            Comprendo que esta validación no constituye una inspección física del medicamento ni una
                            certificación de la calidad, conservación o integridad de la unidad concreta que se encuentra
                            en mi poder.
                        </p>
                        <p class="text-foreground">
                            La responsabilidad de proporcionar información verdadera sobre dicha unidad recae sobre mí
                            como donante.
                        </p>
                        <p class="text-foreground">
                            La inclusión de un medicamento en el vademécum de ecofarma determina su elegibilidad inicial
                            dentro de la plataforma, pero su participación permanece sujeta a las restricciones legales,
                            sanitarias y operativas que correspondan. ecofarma podrá impedir, suspender o revisar una
                            operación cuando resulte necesario.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">5. Entrega</h3>
                        <p class="text-foreground">
                            Comprendo que la entrega física del medicamento se realiza directamente entre particulares.
                        </p>
                        <p class="text-foreground">
                            ecofarma funciona como plataforma intermediaria y no recibe, almacena, transporta, manipula ni
                            custodia físicamente el medicamento durante la entrega.
                        </p>
                        <p class="text-foreground">
                            Me comprometo a entregar exactamente la unidad registrada en la plataforma.
                        </p>
                        <p class="text-foreground">
                            Coordinaré la entrega a través del chat de la solicitud y, en el momento de entregar el
                            medicamento, pediré al receptor su código de retiro de 6 dígitos y lo cargaré en la
                            plataforma para confirmar la entrega.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">6. Rechazo, cancelación e inconsistencias</h3>
                        <p class="text-foreground">
                            Comprendo que el receptor podrá rechazar el medicamento y cancelar la solicitud cuando la
                            unidad ofrecida:
                        </p>
                        <ul class="list-disc space-y-1 pl-5 text-foreground">
                            <li>no coincida con la publicada;</li>
                            <li>presente información inconsistente;</li>
                            <li>se encuentre vencida;</li>
                            <li>presente signos de manipulación o deterioro;</li>
                            <li>o incumpla cualquiera de las condiciones declaradas.</li>
                        </ul>
                        <p class="text-foreground">
                            Al cancelarse la solicitud, el medicamento vuelve a quedar disponible en el catálogo mientras
                            se encuentre vigente. Si la unidad incumple las condiciones declaradas, me comprometo a
                            eliminar la publicación.
                        </p>
                    </div>

                    <div class="flex flex-col gap-3">
                        <h3 class="font-heading text-base font-bold text-foreground sm:text-lg">7. Registro de la declaración</h3>
                        <p class="text-foreground">
                            Acepto que ecofarma conserve la fecha y hora en que acepté esta Declaración Jurada y, vinculados
                            a cada operación: usuario donante, usuario receptor, medicamento, lote, fecha de vencimiento,
                            fotografías, fecha de publicación, mensajes del chat, estado de la solicitud y fecha de la
                            entrega.
                        </p>
                        <p class="text-foreground">
                            Declaro que he leído y comprendido la presente Declaración Jurada del Donante y ratifico
                            la veracidad de la información proporcionada.
                        </p>
                    </div>
                </section>

                <p class="border-t border-line pt-4 text-sm text-muted">
                    <RouterLink :to="{ name: 'terminos' }" class="inline-flex min-h-11 items-center font-semibold text-primary">
                        Ver Términos y Condiciones
                    </RouterLink>
                </p>
            </article>
        </div>
    </main>
</template>
