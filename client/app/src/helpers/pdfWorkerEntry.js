// pdfvuer imports 'pdfjs-dist/build/pdf.worker.entry', a webpack-only entry
// (it has no ES exports). Registering the worker on window is all pdf.js needs
// to run it on the main thread, so do that here and let Vite alias to this file.
import * as worker from 'pdfjs-dist/build/pdf.worker.js'

const pdfjsWorker = worker.default || worker
window.pdfjsWorker = pdfjsWorker

export default pdfjsWorker
