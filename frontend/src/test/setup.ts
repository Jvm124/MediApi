import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

// Se ejecuta antes de cada archivo de pruebas (setupFiles en vite.config.ts).

// jest-dom (la importación de arriba) agrega a expect() comparaciones para la página, como toBeInTheDocument() o
// toHaveValue().

// Testing Library dibuja cada componente en el documento de jsdom. Al terminar cada prueba se borra lo dibujado,
// para que la siguiente empiece con la página vacía.
afterEach(() => {
    cleanup();
});

// jsdom no trae showModal() ni close() de <dialog>, y sin abrirse, la ventana no se ve. Estas versiones mínimas la
// abren y la cierran, y close() avisa con el evento close, como hace el navegador.
if (typeof HTMLDialogElement.prototype.showModal !== 'function') {
    HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
        this.open = true;
    };
    HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
        if (!this.open) return;
        this.open = false;
        this.dispatchEvent(new Event('close'));
    };
}
