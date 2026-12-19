import { tr } from "./i18n";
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
  const known = info ? `${info.name}: ${tr(info.desc)}` : "";
  const why = info
    ? known
    : r.port >= 49152
      ? tr("Ports from 49152 upward are dynamic. Apps open them temporarily, so a listener here is usually a short-lived or internal service.")
      : r.process
        ? tr("{process} opened this port to accept connections. No well-known service is registered for port {port}.", { process: r.process, port: r.port })
        : tr("No well-known service is registered for port {port}.", { port: r.port });

  if (r.status === "available") {
    return { risk: "none", badge: tr("Free"), title: tr("Port is available"), why: info ? known : tr("Nothing is listening on this port."), actions: [tr("You can start your service on this port.")] };
  }

  if (!isExposed(r)) {
    return { risk: "none", badge: tr("Local only"), title: tr("Reachable only from this PC"), why, actions: [tr("No action needed. Only programs on this computer can connect.")] };
  }

  const reach = r.scope === "all"
    ? tr("Bound to all network interfaces, so other devices can reach it if Windows Firewall and your network allow it.")
    : tr("Bound to a network interface, so other devices can reach it if Windows Firewall and your network allow it.");

  if (info?.sensitive) {
    return {
      risk: "high", badge: tr("Sensitive"), title: tr("Sensitive service may be reachable from the network"),
      why: `${why} ${reach}`,
      actions: [
        tr("If you do not need remote access, bind the service to 127.0.0.1 or stop it."),
        tr("Check Windows Defender Firewall to confirm inbound access to this port is blocked or limited to trusted addresses."),
        tr("Use a VPN or SSH tunnel instead of opening the port directly."),
      ],
    };
  }
  if (r.status === "system") {
    return {
      risk: "info", badge: tr("Network"), title: tr("Windows service listening on the network"),
      why: `${why} ${reach}`,
      actions: [tr("This is normal for many Windows services. Disable the service only if you know it is unused.")],
    };
  }
  if (r.scope === "all") {
    return {
      risk: "warning", badge: tr("Exposed"), title: tr("Listening on all interfaces"),
      why: `${why} ${reach}`,
      actions: [
        tr("Development servers usually only need 127.0.0.1. Change the host option if others should not connect."),
        tr("If you do not recognize this process, check its path and publisher before trusting it."),
        tr("Terminate the process if you no longer need it."),
      ],
    };
  }
  return {
    risk: "info", badge: tr("Network"), title: tr("Listening on a network interface"),
    why: `${why} ${reach}`,
    actions: [tr("Confirm the app should accept connections from your local network.")],
  };
}
