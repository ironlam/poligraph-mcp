/**
 * Méthodes HTTP servies par le point d'accès MCP.
 *
 * Le serveur est sans état (pas d'identifiant de session) et n'envoie jamais
 * de message de sa propre initiative. Il n'a donc rien à diffuser sur un flux
 * SSE ouvert par GET, ni de session à fermer par DELETE.
 *
 * La spécification MCP (Streamable HTTP, 2025-11-25) autorise le serveur à
 * répondre 405 Method Not Allowed à ces deux méthodes, et le SDK client
 * officiel traite ce 405 comme un cas normal. Répondre tout de suite évite
 * qu'une fonction reste ouverte jusqu'à son délai maximal pour un flux vide.
 */
export const MCP_ALLOWED_METHODS = "POST, OPTIONS";

const MCP_TRANSPORT_METHODS = new Set(["POST"]);

export function isMcpTransportMethod(method: string | undefined): boolean {
  return MCP_TRANSPORT_METHODS.has((method ?? "").toUpperCase());
}

export const METHOD_NOT_ALLOWED_BODY = Object.freeze({
  jsonrpc: "2.0",
  error: Object.freeze({ code: -32000, message: "Method not allowed." }),
  id: null,
});
