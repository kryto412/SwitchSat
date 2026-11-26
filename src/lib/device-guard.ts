const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);
const LOOPBACK_IPS = new Set(["127.0.0.1", "::1", "[::1]", "::ffff:127.0.0.1"]);

function stripPort(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith("[")) {
    const end = trimmed.indexOf("]");
    return end !== -1 ? trimmed.slice(0, end + 1) : trimmed;
  }
  const colonIdx = trimmed.indexOf(":");
  return colonIdx !== -1 ? trimmed.slice(0, colonIdx) : trimmed;
}

/**
 * Returns true ONLY when the HTTP request originates directly from this host
 * machine (localhost / 127.0.0.1 / ::1) and NOT through a public tunnel,
 * reverse proxy, or remote device on the network.
 */
export function isLocalDeviceRequest(headers: Headers): boolean {
  if (headers.get("cf-connecting-ip") || headers.get("true-client-ip")) {
    return false;
  }

  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const firstIp = forwardedFor.split(",")[0]?.trim().toLowerCase() ?? "";
    if (!LOOPBACK_IPS.has(firstIp)) {
      return false;
    }
  }

  const realIp = headers.get("x-real-ip")?.trim().toLowerCase();
  if (realIp && !LOOPBACK_IPS.has(realIp)) {
    return false;
  }

  const forwardedHost = headers.get("x-forwarded-host");
  if (forwardedHost && !LOCAL_HOSTS.has(stripPort(forwardedHost))) {
    return false;
  }

  const host = headers.get("host");
  if (!host || !LOCAL_HOSTS.has(stripPort(host))) {
    return false;
  }

  return true;
}
