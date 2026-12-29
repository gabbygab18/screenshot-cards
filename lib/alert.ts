// SweetAlert2 pop-ups in the app's colors. Text only: names come from other websites, so they are never used as HTML.
import Swal, { type SweetAlertOptions } from 'sweetalert2';

const show = (o: SweetAlertOptions) => Swal.fire({
  confirmButtonColor: '#0039cc', cancelButtonColor: '#59627a', reverseButtons: true,
  target: document.querySelector<HTMLElement>('dialog[open]') ?? 'body', // otherwise it opens behind the screenshot editor
  ...o,
} as SweetAlertOptions);

export const problem = (text: string, title = 'Something needs your attention') => { show({ icon: 'warning', title, text }); };
export const success = (title: string, text = '') => { show({ icon: 'success', title, text }); };
/** A small message in the corner that goes away by itself. */
export const toast = (title: string) => { show({ toast: true, position: 'top-end', icon: 'success', title, timer: 3000, showConfirmButton: false }); };
export const confirm = async (title: string, text: string, yes: string, danger = true) =>
  (await show({ icon: 'question', title, text, showCancelButton: true, confirmButtonText: yes, focusCancel: true, ...(danger && { confirmButtonColor: '#b42318' }) })).isConfirmed;
