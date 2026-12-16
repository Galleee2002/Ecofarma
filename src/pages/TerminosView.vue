<script setup>
import { useRouter } from 'vue-router';
import { ChevronLeft } from '@lucide/vue';
import BaseH1 from '../components/ui/BaseH1.vue';

const router = useRouter();

function volver() {
    if (window.history.length > 1) {
        router.back();
        return;
    }
    router.push({ name: 'recibir' });
}
</script>

<template>
    <main class="fondo-trama min-h-[calc(100dvh-5rem)]">
        <div class="pagina-media gap-4 px-3 py-4 sm:gap-6 sm:px-6 sm:py-8">
            <button type="button" class="boton-volver-circular cursor-pointer" aria-label="Volver" @click="volver">
                <ChevronLeft :size="22" aria-hidden="true" />
            </button>
            <article class="flex flex-col gap-6 rounded-md bg-surface p-4 shadow-md sm:p-8">
                <header class="flex flex-col gap-2">
                    <BaseH1 class="text-balance text-xl sm:text-3xl">
                        Términos y Condiciones de Uso de ecofarma
                    </BaseH1>
                    <p class="text-sm text-muted">
                        Definición, alcance, rol de ecofarma y vademécum de medicamentos
                    </p>
                </header>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">1. Objeto y finalidad de ecofarma</h2>
                    <p class="text-foreground">
                        ecofarma es una plataforma digital de carácter altruista y gratuito cuyo propósito es facilitar el
                        contacto entre personas particulares que dispongan de medicamentos que ya no necesiten y personas
                        particulares interesadas en recibirlos mediante donación.
                    </p>
                    <p class="text-foreground">
                        ecofarma funciona como un espacio de intermediación o “vidriera” entre potenciales donantes y
                        receptores, permitiendo publicar y solicitar medicamentos que cumplan con los requisitos
                        establecidos por la plataforma.
                    </p>
                    <p class="text-foreground">La finalidad principal de ecofarma es contribuir a:</p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>reducir el desperdicio de medicamentos;</li>
                        <li>facilitar el acceso a medicamentos a personas que los necesiten;</li>
                        <li>
                            promover la reutilización responsable de medicamentos que se encuentren en condiciones
                            compatibles con los requisitos que sean establecidos;
                        </li>
                        <li>fomentar acciones solidarias y altruistas entre personas;</li>
                        <li>contribuir a reducir el impacto ambiental relacionado con el descarte de medicamentos.</li>
                    </ul>
                    <p class="text-foreground">ecofarma no constituye un espacio destinado a la compraventa de medicamentos.</p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">2. Carácter gratuito de las donaciones</h2>
                    <p class="text-foreground">
                        Todas las operaciones realizadas a través de ecofarma deberán tener carácter exclusivamente
                        gratuito.
                    </p>
                    <p class="text-foreground">
                        Queda prohibida la utilización de ecofarma para vender, revender, comercializar o exigir
                        contraprestaciones económicas a cambio de los medicamentos publicados en la plataforma.
                    </p>
                    <p class="text-foreground">
                        El donante no podrá exigir al receptor el pago del medicamento como condición para realizar la
                        donación.
                    </p>
                    <p class="text-foreground">
                        Los aportes en dinero a ecofarma son voluntarios, se realizan a través de Mercado Pago y no son
                        condición para donar ni para solicitar medicamentos. No modifican el carácter gratuito de las
                        donaciones. En esta versión de demostración funcionan en un entorno de prueba, sin movimiento
                        de dinero real.
                    </p>
                    <p class="text-foreground">
                        La utilización de ecofarma deberá responder exclusivamente a los fines altruistas y solidarios
                        para los cuales fue creada la plataforma.
                    </p>
                    <p class="text-foreground">
                        ecofarma podrá intervenir, suspender o eliminar publicaciones y adoptar medidas respecto de
                        usuarios cuando detecte indicios de utilización de la plataforma con fines comerciales,
                        fraudulentos, maliciosos o contrarios a estas condiciones.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">3. Usuarios de ecofarma</h2>
                    <p class="text-foreground">
                        ecofarma está destinada exclusivamente a personas físicas que actúen a título individual.
                    </p>
                    <p class="text-foreground">
                        Para donar o solicitar medicamentos es necesario registrarse proporcionando nombre, DNI, teléfono,
                        provincia, localidad, calle, correo electrónico y contraseña, y aceptar estos Términos y
                        Condiciones y la Declaración Jurada.
                    </p>
                    <p class="text-foreground">
                        Dentro de la plataforma podrán existir, principalmente, dos tipos de participación:
                    </p>
                    <p class="text-foreground">
                        <strong>Donante.</strong>
                        Persona que declara disponer legítimamente de un medicamento que ya no necesita y manifiesta su
                        voluntad de ofrecerlo gratuitamente mediante ecofarma, sujeto al cumplimiento de los requisitos
                        establecidos por la plataforma.
                    </p>
                    <p class="text-foreground">
                        <strong>Receptor.</strong>
                        Persona que manifiesta interés o necesidad de recibir gratuitamente un medicamento publicado
                        mediante ecofarma y acepta las condiciones y declaraciones que correspondan antes de concretar la
                        operación.
                    </p>
                    <p class="text-foreground">
                        No se admite la participación directa de organizaciones, fundaciones, empresas u otras personas
                        jurídicas como donantes o receptores.
                    </p>
                    <p class="text-foreground">
                        La incorporación futura de otros tipos de usuarios podrá dar lugar a modificaciones de estos
                        Términos y Condiciones.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">4. Rol de ecofarma</h2>
                    <p class="text-foreground">
                        ecofarma actúa como plataforma intermediaria entre donantes y receptores.
                    </p>
                    <p class="text-foreground">
                        Su intervención tiene como finalidad facilitar la publicación, identificación y solicitud de
                        medicamentos y establecer mecanismos de control respecto de los medicamentos que pueden ser
                        publicados mediante el servicio.
                    </p>
                    <p class="text-foreground">ecofarma podrá:</p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>establecer requisitos para la publicación de medicamentos;</li>
                        <li>mantener un vademécum de medicamentos habilitados;</li>
                        <li>revisar medicamentos que no se encuentren incorporados en dicho vademécum;</li>
                        <li>
                            aprobar o rechazar publicaciones conforme a los criterios definidos por la plataforma;
                        </li>
                        <li>rechazar, suspender o eliminar publicaciones;</li>
                        <li>
                            intervenir ante publicaciones o conductas que resulten sospechosas, fraudulentas, maliciosas
                            o contrarias a estos Términos y Condiciones.
                        </li>
                    </ul>
                    <p class="text-foreground">
                        La intervención de ecofarma sobre una publicación no constituye, por sí misma, una garantía
                        respecto de la autenticidad, conservación, calidad, seguridad o estado físico de la unidad
                        concreta del medicamento que se encuentre en poder del donante.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">5. Posesión y manipulación de los medicamentos</h2>
                    <p class="text-foreground">
                        ecofarma no recibe, almacena ni manipula físicamente los medicamentos publicados por los usuarios.
                    </p>
                    <p class="text-foreground">
                        El medicamento permanece en posesión y bajo responsabilidad del donante hasta el momento en que se
                        produzca, en su caso, la entrega correspondiente.
                    </p>
                    <p class="text-foreground">
                        La información proporcionada mediante la plataforma respecto de una unidad determinada es
                        declarada por el usuario que realiza la publicación, sin perjuicio de los controles que ecofarma
                        pueda implementar.
                    </p>
                    <p class="text-foreground">
                        Las condiciones que debe cumplir el medicamento respecto de su estado, conservación, integridad
                        del envase, vencimiento y procedencia se detallan en la Declaración Jurada del Donante.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">6. Vademécum de ecofarma</h2>
                    <p class="text-foreground">
                        ecofarma dispone de un vademécum de medicamentos habilitados, compuesto por información utilizada
                        para identificar los medicamentos que pueden publicarse en la plataforma.
                    </p>
                    <p class="text-foreground">
                        El vademécum permite a ecofarma reconocer determinados datos asociados al medicamento, tales como
                        su nombre comercial, principio activo, concentración, forma farmacéutica y presentación cuando
                        dicha información se encuentre disponible, así como indicar si requiere receta.
                    </p>
                    <p class="text-foreground">
                        La presencia de un medicamento en el vademécum no constituye por sí sola una certificación de que
                        la unidad física ofrecida por un usuario se encuentra en condiciones adecuadas para ser donada.
                    </p>
                    <p class="text-foreground">
                        La admisión de un medicamento dentro del vademécum deberá entenderse únicamente como uno de los
                        requisitos necesarios para permitir su publicación.
                    </p>
                    <p class="text-foreground">
                        El medicamento deberá cumplir, además, con las restantes condiciones, controles y declaraciones
                        que ecofarma establezca.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">7. Medicamentos incluidos en el vademécum</h2>
                    <p class="text-foreground">
                        Para publicar un medicamento el donante deberá informar nombre comercial, principio activo,
                        concentración, forma farmacéutica, cantidad, lote y fecha de vencimiento, y subir entre una y
                        tres fotos del envase (JPG, PNG o WEBP, de hasta 5 MB cada una). La descripción es opcional. No se
                        admiten medicamentos vencidos ni que venzan el mismo día de la publicación.
                    </p>
                    <p class="text-foreground">
                        Cuando el principio activo, la concentración y la forma farmacéutica informados coincidan con un
                        medicamento del vademécum, la publicación quedará disponible en el catálogo sin una revisión manual
                        previa. La información y las fotos de las publicaciones disponibles son visibles para cualquier
                        persona que visite el catálogo.
                    </p>
                    <p class="text-foreground">
                        Esta admisión no libera al donante de proporcionar la información requerida respecto de la unidad
                        que posee ni de aceptar las declaraciones y condiciones correspondientes.
                    </p>
                    <p class="text-foreground">Asimismo, la inclusión del medicamento en el vademécum no implica que ecofarma:</p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>haya inspeccionado físicamente la unidad;</li>
                        <li>pueda conocer de manera directa las condiciones en las que fue almacenada;</li>
                        <li>garantice la integridad de su envase;</li>
                        <li>garantice su autenticidad;</li>
                        <li>garantice sus condiciones de conservación;</li>
                        <li>certifique que la unidad concreta resulte segura para su utilización.</li>
                    </ul>
                    <p class="text-foreground">
                        El donante será responsable por la veracidad de la información y declaraciones que proporcione
                        respecto del medicamento que ofrece.
                    </p>
                    <p class="text-foreground">
                        El receptor deberá aceptar las condiciones y declaraciones correspondientes antes de concretar
                        una solicitud o recepción.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">8. Medicamentos no incluidos en el vademécum</h2>
                    <p class="text-foreground">
                        Cuando un usuario ofrezca un medicamento que no coincida con el vademécum, su publicación no será
                        autorizada automáticamente.
                    </p>
                    <p class="text-foreground">
                        La publicación quedará en estado “En revisión” y, mientras permanezca así, no se mostrará en el
                        catálogo ni podrá ser solicitada.
                    </p>
                    <p class="text-foreground">Como resultado de la revisión, ecofarma podrá:</p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>
                            <strong>Admitir la publicación:</strong>
                            permitiendo que se muestre en el catálogo.
                        </li>
                        <li>
                            <strong>Rechazar la publicación:</strong>
                            impidiendo la donación del medicamento mediante ecofarma. El motivo del rechazo se informará en
                            “Mis donaciones”.
                        </li>
                    </ul>
                    <p class="text-foreground">
                        La admisión manual de una publicación no deberá interpretarse como garantía absoluta sobre la
                        unidad física que posea el usuario.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">9. Alcance de la revisión realizada por ecofarma</h2>
                    <p class="text-foreground">
                        El proceso de revisión de ecofarma busca establecer controles adicionales sobre aquellos
                        medicamentos que no hayan sido previamente reconocidos en el vademécum.
                    </p>
                    <p class="text-foreground">
                        ecofarma podrá comprobar la identidad y características declaradas del medicamento utilizando las
                        fuentes y mecanismos de verificación que sean establecidos para tal finalidad.
                    </p>
                    <p class="text-foreground">
                        Sin embargo, una revisión realizada mediante información digital no equivale a una inspección
                        física del producto.
                    </p>
                    <p class="text-foreground">
                        En consecuencia, la aprobación de una publicación no deberá interpretarse como una garantía de
                        ecofarma respecto de la seguridad, autenticidad, calidad, conservación o aptitud terapéutica de
                        la unidad concreta entregada entre los usuarios.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">10. Facultad de control y moderación de ecofarma</h2>
                    <p class="text-foreground">
                        ecofarma podrá rechazar, suspender o eliminar una publicación aunque el medicamento figure dentro
                        de su vademécum cuando existan motivos razonables para considerar que:
                    </p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>la información proporcionada es falsa, contradictoria o incompleta;</li>
                        <li>el medicamento publicado no coincide con la información declarada;</li>
                        <li>existen indicios de adulteración, fraude o actividad maliciosa;</li>
                        <li>la publicación persigue fines comerciales;</li>
                        <li>el usuario incumple estos Términos y Condiciones;</li>
                        <li>no se cumplen los requisitos establecidos para la publicación;</li>
                        <li>
                            la publicación pudiera resultar incompatible con requisitos sanitarios, jurídicos o de
                            seguridad aplicables.
                        </li>
                    </ul>
                    <p class="text-foreground">
                        La presencia de un medicamento dentro del vademécum no otorga al usuario un derecho automático e
                        irrevocable a mantenerlo publicado.
                    </p>
                    <p class="text-foreground">
                        ecofarma también podrá suspender cuentas. Una cuenta suspendida no puede publicar ni eliminar
                        donaciones, solicitar medicamentos, enviar mensajes, cancelar solicitudes ni confirmar entregas.
                    </p>
                    <p class="text-foreground">
                        ecofarma podrá actuar preventivamente cuando considere necesario revisar una publicación antes de
                        permitir que continúe el proceso de donación.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">11. Actualización del vademécum</h2>
                    <p class="text-foreground">El vademécum de ecofarma tiene carácter dinámico.</p>
                    <p class="text-foreground">
                        ecofarma podrá actualizar, ampliar, corregir, suspender o retirar medicamentos del vademécum
                        cuando resulte necesario debido a:
                    </p>
                    <ul class="list-disc space-y-1 pl-5 text-foreground">
                        <li>actualizaciones de las fuentes de información utilizadas;</li>
                        <li>modificaciones en los criterios de admisión de la plataforma;</li>
                        <li>detección de información incorrecta o desactualizada;</li>
                        <li>cambios sanitarios o regulatorios;</li>
                        <li>razones de seguridad;</li>
                        <li>cualquier otra circunstancia que justifique revisar la admisión de un medicamento.</li>
                    </ul>
                    <p class="text-foreground">
                        El hecho de que un medicamento haya estado incluido previamente no garantiza su permanencia futura
                        dentro del vademécum.
                    </p>
                    <p class="text-foreground">
                        ecofarma procurará utilizar información actualizada para mantener el vademécum, sin perjuicio de
                        las verificaciones adicionales que correspondan antes de autorizar publicaciones.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">12. Responsabilidad sobre la información declarada</h2>
                    <p class="text-foreground">
                        Los usuarios se comprometen a proporcionar información verdadera, completa y actualizada respecto
                        de los medicamentos ofrecidos o solicitados.
                    </p>
                    <p class="text-foreground">
                        El donante será responsable por las declaraciones que efectúe respecto del medicamento que
                        permanece en su poder.
                    </p>
                    <p class="text-foreground">
                        La aceptación de una publicación por parte de ecofarma no sustituye las obligaciones del donante
                        ni implica que ecofarma asuma como propia la información declarada por este.
                    </p>
                    <p class="text-foreground">
                        El receptor deberá evaluar la información disponible, cumplir con las condiciones de uso y aceptar
                        las declaraciones correspondientes antes de recibir un medicamento.
                    </p>
                    <p class="text-foreground">
                        Las obligaciones específicas del donante y del receptor se desarrollan en las respectivas
                        Declaraciones Juradas del Donante y del Receptor, que forman parte de la documentación de
                        ecofarma.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">13. Solicitudes y condiciones de entrega</h2>
                    <p class="text-foreground">
                        Cada publicación admite una sola solicitud activa a la vez: al ser solicitada, queda reservada.
                        Para solicitarla, el receptor deberá indicar el motivo, el nombre del destinatario cuando sea
                        otra persona y adjuntar la foto de la receta cuando el medicamento la requiera. No es posible
                        solicitar una donación propia.
                    </p>
                    <p class="text-foreground">
                        Cuando el medicamento requiera receta, un administrador revisará la foto adjunta antes de
                        habilitar la coordinación de la entrega. Si la rechaza, la solicitud se cancelará y la publicación
                        volverá a estar disponible. Esta revisión no garantiza la autenticidad ni la vigencia de la receta.
                    </p>
                    <p class="text-foreground">
                        ecofarma no realizará directamente el transporte, almacenamiento, custodia ni entrega física de
                        los medicamentos.
                    </p>
                    <p class="text-foreground">
                        La entrega será coordinada y realizada directamente entre el donante y el receptor, quienes
                        acordarán entre sí las condiciones necesarias para concretarla.
                    </p>
                    <p class="text-foreground">
                        ecofarma actuará exclusivamente como plataforma intermediaria, facilitando el contacto y la
                        gestión de la operación, sin intervenir físicamente en la entrega del medicamento.
                    </p>
                    <p class="text-foreground">
                        La coordinación se realiza a través del chat de la solicitud. El receptor dispone de un código de
                        retiro de 6 dígitos que entrega al donante al recibir el medicamento, y el donante lo carga en la
                        plataforma para confirmar la entrega.
                    </p>
                    <p class="text-foreground">
                        Mientras la entrega no haya sido confirmada, el donante o el receptor podrán cancelar la
                        solicitud, y el medicamento volverá a estar disponible mientras se encuentre vigente. El donante
                        podrá eliminar su publicación solo cuando esté disponible; al hacerlo se eliminan también sus
                        solicitudes canceladas y los chats asociados.
                    </p>
                </section>

                <section class="flex flex-col gap-3">
                    <h2 class="font-heading text-lg font-bold text-foreground">14. Aceptación de las condiciones</h2>
                    <p class="text-foreground">
                        La participación en operaciones de donación requiere la aceptación de los presentes Términos y
                        Condiciones y de la Declaración Jurada al momento de registrarse. La Declaración Jurada del
                        Donante así aceptada se aplica a cada medicamento que el usuario publique.
                    </p>
                    <p class="text-foreground">
                        Además, el receptor deberá aceptar los Términos y Condiciones y la Declaración Jurada en cada
                        solicitud que realice.
                    </p>
                    <p class="text-foreground">
                        ecofarma no permite registrarse ni solicitar un medicamento sin haber aceptado los documentos
                        requeridos.
                    </p>
                </section>

                <p class="border-t border-line pt-4 text-sm text-muted">
                    <RouterLink :to="{ name: 'declaracion-jurada' }" class="inline-flex min-h-11 items-center font-semibold text-primary">
                        Ver Declaración Jurada
                    </RouterLink>
                </p>
            </article>
        </div>
    </main>
</template>
