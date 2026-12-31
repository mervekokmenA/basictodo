// Stays on the device: no third-party crash or analytics service.
const clean = (error) => String(error?.message ?? error).replace(/[A-Za-z0-9._-]{40,}/g, '<redacted>').slice(0, 300);
export const recent = [];

export function report(where, error) {
  const line = `${where}: ${clean(error)}`;
  recent.push(line);
  if (recent.length > 20) recent.shift();
  console.warn(line);
}

export function installGlobalHandler(utils = globalThis.ErrorUtils) {
  if (!utils) return;
  const previous = utils.getGlobalHandler();
  utils.setGlobalHandler((error, fatal) => {
    report(fatal ? 'fatal' : 'error', error);
    previous(error, fatal);
  });
}
