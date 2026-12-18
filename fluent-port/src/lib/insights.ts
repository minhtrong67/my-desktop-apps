import { PORT_INFO } from "./ports-info";
import { isExposed, type PortRow } from "./rows";

export type Risk = "none" | "info" | "warning" | "high";

export interface Insight {
  risk: Risk;
  /** Short label for tables. */
  badge: string;
  title: string;
  why: string;
  actions: string[];
}

export function assess(r: PortRow): Insight {
  const info = PORT_INFO[r.port];
  const why = info
    ? `${info.name}: ${info.desc}`
    : r.port >= 49152
      ? "Ports from 49152 upward are dynamic. Apps open them temporarily, so a listener here is usually a short-lived or internal service."
      : r.process
        ? `${r.process} opened this port to accept connections. No well-known service is registered for port ${r.port}.`
        : `No well-known service is registered for port ${r.port}.`;

  if (r.status === "available") {
    return { risk: "none", badge: "Free", title: "Port is available", why: info ? `${info.name}: ${info.desc}` : "Nothing is listening on this port.", actions: ["You can start your service on this port."] };
  }

  const exposed = isExposed(r);
  if (!exposed) {
    return { risk: "none", badge: "Local only", title: "Reachable only from this PC", why, actions: ["No action needed. Only programs on this computer can connect."] };
  }

  const where = r.scope === "all" ? "all network interfaces" : "a network interface";
  const reach = `Bound to ${where}, so other devices can reach it if Windows Firewall and your network allow it.`;

  if (info?.sensitive) {
    return {
      risk: "high", badge: "Sensitive", title: "Sensitive service may be reachable from the network",
      why: `${why} ${reach}`,
      actions: [
        "If you do not need remote access, bind the service to 127.0.0.1 or stop it.",
        "Check Windows Defender Firewall to confirm inbound access to this port is blocked or limited to trusted addresses.",
        "Use a VPN or SSH tunnel instead of opening the port directly.",
      ],
    };
  }
  if (r.status === "system") {
    return {
      risk: "info", badge: "Network", title: "Windows service listening on the network",
      why: `${why} ${reach}`,
      actions: ["This is normal for many Windows services. Disable the service only if you know it is unused."],
    };
  }
  if (r.scope === "all") {
    return {
      risk: "warning", badge: "Exposed", title: "Listening on all interfaces",
      why: `${why} ${reach}`,
      actions: [
        "Development servers usually only need 127.0.0.1. Change the host option if others should not connect.",
        "If you do not recognize this process, check its path and publisher before trusting it.",
        "Terminate the process if you no longer need it.",
      ],
    };
  }
  return {
    risk: "info", badge: "Network", title: "Listening on a network interface",
    why: `${why} ${reach}`,
    actions: ["Confirm the app should accept connections from your local network."],
  };
}
