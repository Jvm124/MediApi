// Los días como los usa <input type="date">: AAAA-MM-DD, con la fecha del navegador. Los usan la reserva (ADR 0015)
// y la fecha de nacimiento (ADR 0019).

const dosCifras = (n: number) => String(n).padStart(2, '0');

// Un día como AAAA-MM-DD, con la fecha del navegador. No sirve toISOString(), que da la fecha en UTC: en Lima, desde
// las 7 de la noche ya diría mañana.
export const comoDia = (fecha: Date) =>
    `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;

// Hoy, como AAAA-MM-DD.
export const hoy = () => comoDia(new Date());

// Una fecha que existe, con año de 4 cifras. El calendario deja escribir años como 121231, y en la reserva eso
// terminaba en el mensaje de los 30 minutos. Con «T00:00», new Date() la lee en la hora local; si al volver a
// escribirla no sale igual, esa fecha no existe (como el 30 de febrero).
export const esDiaValido = (dia: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(dia) && comoDia(new Date(`${dia}T00:00`)) === dia;

// Un día AAAA-MM-DD para leer: «12 de marzo de 1990». Se lee en la hora local, a mediodía: new Date('1990-03-12')
// sería la medianoche en UTC, que en Lima todavía es el 11 de marzo.
export const diaParaLeer = (dia: string) =>
    new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })
        .format(new Date(`${dia}T12:00`));
