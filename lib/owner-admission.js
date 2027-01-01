import { isIP } from "node:net";

/** Keep privileged HTTP operations behind the Host's authenticated owner Peer. */
export function allowOwnerRequest(ctx, request, response) {
  let admission;
  try {
    // Optional lookup keeps CLI and non-HTTP activation independent of Connection.
    // Resolve on every request so a disposed or replaced service cannot stay trusted.
    const connection = ownerConnection(ctx);
    if (!connection || typeof connection.admit !== "function") {
      return reject(response, 503, "Host owner authentication is unavailable.");
    }
    admission = connection.admit(request);
    if (typeof admission?.then === "function") {
      // An unsupported asynchronous decision must neither admit nor cause an unhandled rejection.
      Promise.resolve(admission).catch(() => {});
      return reject(response, 503, "Host owner authentication is unavailable.");
    }
    if (!admission || typeof admission !== "object") {
      return reject(response, 503, "Host owner authentication is unavailable.");
    }
    if ("rejection" in admission) {
      const status = admission.rejection;
      return reject(response, status === 401 || status === 403 ? status : 503,
        "Host owner authentication required.");
    }
    if (!admission.peer?.principal || typeof admission.peer.principal.kind !== "string") {
      return reject(response, 503, "Host owner authentication is unavailable.");
    }
    if (admission.peer.principal.kind !== "owner") {
      return reject(response, 403, "Host owner access required.");
    }
  } catch {
    // Neither an unavailable service nor an exception is permission to mutate the Host.
    return reject(response, 503, "Host owner authentication is unavailable.");
  }
  return true;
}

/**
 * Resolve the Connection service on the fiber that will call `admit()`.
 *
 * DSH 0.2.3 resolves a service's own sub-services through the *calling* fiber:
 * `admit()` touches `connection.authentication`, so a bare `ctx.get("connection")`
 * from a sibling plugin throws `cannot get property "connection.authentication"
 * without inject` and every privileged route fails closed with 503. Ask for a
 * scope that injects both names, cache it per context, and keep the bare lookup
 * as the fallback for older releases and non-web profiles.
 * @param ctx - plugin or route context the request is served from.
 * @returns the Connection service, or undefined when the deployment has none.
 */
function ownerConnection(ctx) {
  const scoped = pickConnection(scopeOf(ctx));
  if (scoped !== undefined) return scoped;
  return pickConnection(ctx);
}

/** Read the service through the property (fiber-bound) before the lookup. */
function pickConnection(candidate) {
  if (!candidate) return undefined;
  try {
    if (candidate.connection) return candidate.connection;
  } catch {}
  try {
    if (typeof candidate.get === "function") {
      const found = candidate.get("connection");
      if (found) return found;
    }
  } catch {}
  return undefined;
}

/** One injected scope per context; created on first use and dropped on disposal. */
const ownerScopes = new WeakMap();
function scopeOf(ctx) {
  if (!ctx || typeof ctx.inject !== "function") return undefined;
  const cached = ownerScopes.get(ctx);
  if (cached) return cached.child;
  const state = {};
  ownerScopes.set(ctx, state);
  try {
    ctx.inject(["connection", "connection.authentication"], (child) => {
      state.child = child;
      return () => { if (state.child === child) state.child = undefined; };
    });
  } catch {
    ownerScopes.delete(ctx);
  }
  return state.child;
}

/**
 * Prime the injected scope at mount so the first privileged request already
 * resolves it instead of failing once and succeeding afterwards.
 * @param ctx - the plugin context passed to `apply`.
 */
export function primeOwnerScope(ctx) {
  scopeOf(ctx);
}

function reject(response, status, error) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  response.end(JSON.stringify({ ok: false, error }));
  return false;
}

function headerOf(request, name) {
  const headers = request?.headers;
  if (!headers) return "";
  const value = headers[name] ?? headers[String(name).toLowerCase()];
  if (Array.isArray(value)) return String(value[0] || "");
  return String(value || "");
}

function authorityHostname(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  if (isIP(text) === 6) return text.toLowerCase();
  const bracket = text.startsWith("[");
  const match = bracket
    ? /^\[([^\]]+)\](?::(\d+))?$/.exec(text)
    : /^([a-z0-9._-]+)(?::(\d+))?$/i.exec(text);
  if (!match || (match[2] && Number(match[2]) > 65535)) return "";
  if (bracket && isIP(match[1]) !== 6) return "";
  return match[1].replace(/\.$/, "").toLowerCase();
}

function isLoopbackHostname(hostname) {
  if (!hostname) return false;
  if (hostname === "localhost") return true;
  const mapped = hostname.match(/^::ffff:(.+)$/i);
  if (mapped) return isLoopbackHostname(mapped[1].includes(":") ? hexTailToIpv4(mapped[1]) : mapped[1]);
  if (hostname === "::1" || hostname === "0:0:0:0:0:0:0:1") return true;
  return isIP(hostname) === 4 && hostname.startsWith("127.");
}

function hexTailToIpv4(tail) {
  const match = String(tail).match(/^([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (!match) return "";
  const high = Number.parseInt(match[1], 16);
  const low = Number.parseInt(match[2], 16);
  return [high >> 8, high & 0xff, low >> 8, low & 0xff].join(".");
}

export function trustedHostnames(bindHost, hostEntries = []) {
  const names = new Set();
  const bind = authorityHostname(bindHost);
  if (bind && bind !== "0.0.0.0" && bind !== "::") names.add(bind);
  const entries = [...hostEntries, ...(process.env.PURGE_TRUSTED_HOSTS || "").split(/[;,\s]+/)];
  for (const entry of entries) {
    const name = authorityHostname(entry);
    if (name) names.add(name);
  }
  return names;
}

export function hostTrustedHosts(ctx) {
  try {
    const svc = typeof ctx?.get === "function" ? ctx.get("connection") : ctx?.connection;
    const list = svc && Array.isArray(svc.trustedHosts) ? svc.trustedHosts : null;
    if (!list) return [];
    return list.filter((entry) => typeof entry === "string" && entry.trim() !== "");
  } catch {
    return [];
  }
}

export function allowPluginRequest(request, response, trusted = trustedHostnames(), { desktopForwarding = false } = {}) {
  const host = headerOf(request, "host").trim();
  const hostname = authorityHostname(host);
  if (!host || !(isLoopbackHostname(hostname) || trusted.has(hostname))) {
    return reject(response, 403, "cross-origin blocked");
  }
  const site = headerOf(request, "sec-fetch-site").trim().toLowerCase();
  if (site === "cross-site") {
    return reject(response, 403, "cross-origin blocked");
  }
  const origin = headerOf(request, "origin").trim();
  if (origin === "null") {
    return reject(response, 403, "cross-origin blocked");
  }
  // Only the separately authenticated JSON panel accepts native app origins.
  if (desktopForwarding) {
    const local = isLoopbackHostname(request.socket?.remoteAddress);
    if (!origin && !local) return reject(response, 403, "cross-origin blocked");
    if (/^(?:dsh-app|app):\/\/app$/i.test(origin)) {
      return (local && isLoopbackHostname(hostname)) || reject(response, 403, "cross-origin blocked");
    }
    if (origin && !["http://" + host, "https://" + host].includes(origin))
      return reject(response, 403, "cross-origin blocked");
  }
  if (!origin) return true;
  let originHost = "";
  try {
    originHost = new URL(origin).host;
  } catch {
    return reject(response, 403, "cross-origin blocked");
  }
  if (originHost.toLowerCase() !== host.toLowerCase()) {
    return reject(response, 403, "cross-origin blocked");
  }
  return true;
}
