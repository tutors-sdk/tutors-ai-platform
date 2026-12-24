export const key = process.env['KEY'];
export const template = `${process.env['KEY']}`;
export const direct = () => fetch('http://example.org');
export const page = globalThis.fetch;
export const vite = import.meta.env;
export const bytes = Buffer.from('x');
export const injected = (options: { fetch: typeof fetch }) => {
  const { fetch } = options;
  return fetch('http://example.org');
};
