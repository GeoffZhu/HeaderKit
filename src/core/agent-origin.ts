/**
 * The only authentication the Agent Mode WebSocket server performs (ADR-0006).
 * The browser sets the `Origin` header on the extension's outbound WebSocket
 * handshake and page JavaScript cannot forge it. An extension-scheme origin
 * therefore proves the caller is a browser extension rather than a web page
 * probing localhost — which is all the pairing requires. We deliberately do not
 * pin a specific extension id, so packed, unpacked, and dev builds all pair
 * without extra flags.
 */

const EXTENSION_ORIGIN_SCHEMES = ['chrome-extension://', 'moz-extension://'];

export function isExtensionOrigin(origin: string | undefined | null): boolean {
  if (!origin) return false;
  return EXTENSION_ORIGIN_SCHEMES.some((scheme) => origin.startsWith(scheme));
}
