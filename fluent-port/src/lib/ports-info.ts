export interface PortInfo {
  name: string;
  desc: string;
  /** Remote administration, databases, file sharing: worth a second look when reachable from the network. */
  sensitive?: boolean;
  /** Commonly used by local development tools. */
  dev?: boolean;
}

export const PORT_INFO: Record<number, PortInfo> = {
  21: { name: "FTP", desc: "File Transfer Protocol control channel. Sends credentials in clear text.", sensitive: true },
  22: { name: "SSH", desc: "Secure Shell remote login and file transfer." },
  23: { name: "Telnet", desc: "Unencrypted remote terminal. Rarely needed today.", sensitive: true },
  25: { name: "SMTP", desc: "Mail transfer between servers." },
  53: { name: "DNS", desc: "Domain name resolution." },
  67: { name: "DHCP server", desc: "Hands out IP addresses on a network." },
  68: { name: "DHCP client", desc: "Receives an IP address from a DHCP server." },
  80: { name: "HTTP", desc: "Unencrypted web server traffic." },
  88: { name: "Kerberos", desc: "Windows domain authentication." },
  110: { name: "POP3", desc: "Mail retrieval." },
  123: { name: "NTP", desc: "Network time synchronization." },
  135: { name: "RPC Endpoint Mapper", desc: "Windows Remote Procedure Call service locator.", sensitive: true },
  137: { name: "NetBIOS Name", desc: "Legacy Windows name resolution." },
  138: { name: "NetBIOS Datagram", desc: "Legacy Windows network browsing." },
  139: { name: "NetBIOS Session", desc: "Legacy Windows file and printer sharing.", sensitive: true },
  143: { name: "IMAP", desc: "Mail retrieval." },
  161: { name: "SNMP", desc: "Network device monitoring.", sensitive: true },
  389: { name: "LDAP", desc: "Directory service queries.", sensitive: true },
  443: { name: "HTTPS", desc: "Encrypted web server traffic." },
  445: { name: "SMB", desc: "Windows file and printer sharing.", sensitive: true },
  465: { name: "SMTPS", desc: "Mail submission over TLS." },
  587: { name: "SMTP submission", desc: "Mail submission from clients." },
  993: { name: "IMAPS", desc: "IMAP over TLS." },
  995: { name: "POP3S", desc: "POP3 over TLS." },
  1433: { name: "SQL Server", desc: "Microsoft SQL Server database engine.", sensitive: true, dev: true },
  1434: { name: "SQL Browser", desc: "SQL Server instance discovery (UDP).", sensitive: true },
  1521: { name: "Oracle DB", desc: "Oracle database listener.", sensitive: true },
  1900: { name: "SSDP / UPnP", desc: "Local device discovery used by smart TVs, routers and media apps." },
  2375: { name: "Docker API", desc: "Unencrypted Docker daemon API. Grants control over containers.", sensitive: true },
  2376: { name: "Docker API (TLS)", desc: "Docker daemon API secured with TLS.", sensitive: true },
  3306: { name: "MySQL", desc: "MySQL / MariaDB database server.", sensitive: true, dev: true },
  3389: { name: "Remote Desktop", desc: "Windows Remote Desktop Protocol.", sensitive: true },
  5040: { name: "Connected Devices", desc: "Windows Connected Devices Platform." },
  5353: { name: "mDNS", desc: "Multicast DNS used for local device discovery (Bonjour, Chromecast)." },
  5355: { name: "LLMNR", desc: "Link-local name resolution on Windows." },
  5357: { name: "WSDAPI", desc: "Web Services for Devices, used for network printer and device discovery." },
  5432: { name: "PostgreSQL", desc: "PostgreSQL database server.", sensitive: true, dev: true },
  5601: { name: "Kibana", desc: "Kibana dashboard for Elasticsearch.", dev: true },
  5672: { name: "RabbitMQ", desc: "RabbitMQ message broker (AMQP).", dev: true },
  5900: { name: "VNC", desc: "Remote desktop sharing.", sensitive: true },
  5985: { name: "WinRM (HTTP)", desc: "Windows Remote Management.", sensitive: true },
  5986: { name: "WinRM (HTTPS)", desc: "Windows Remote Management over TLS.", sensitive: true },
  6379: { name: "Redis", desc: "Redis in-memory data store.", sensitive: true, dev: true },
  7680: { name: "Delivery Optimization", desc: "Windows Update peer-to-peer delivery." },
  9200: { name: "Elasticsearch", desc: "Elasticsearch REST API.", sensitive: true, dev: true },
  11211: { name: "Memcached", desc: "Memcached cache server.", sensitive: true },
  27017: { name: "MongoDB", desc: "MongoDB database server.", sensitive: true, dev: true },
  // Development servers and tools
  1025: { name: "MailHog SMTP", desc: "Local test mail server (SMTP).", dev: true },
  1420: { name: "Tauri / Vite dev", desc: "Default dev server port for Tauri templates.", dev: true },
  2181: { name: "ZooKeeper", desc: "Apache ZooKeeper coordination service.", dev: true },
  3001: { name: "Dev server", desc: "Common second Node.js / React dev server port.", dev: true },
  3000: { name: "Node / React / Next.js", desc: "Default for Create React App, Next.js, Express and many Node tools.", dev: true },
  3333: { name: "Dev server", desc: "Default for AdonisJS and several local tools.", dev: true },
  4000: { name: "Dev server", desc: "Common for Phoenix, Gatsby and GraphQL servers.", dev: true },
  4173: { name: "Vite preview", desc: "Vite `preview` server for built apps.", dev: true },
  4200: { name: "Angular", desc: "Angular CLI dev server.", dev: true },
  5000: { name: "Flask / .NET", desc: "Default for Flask and some ASP.NET apps.", dev: true },
  5001: { name: "ASP.NET (HTTPS)", desc: "Default HTTPS port for ASP.NET dev servers.", dev: true },
  5173: { name: "Vite", desc: "Vite dev server.", dev: true },
  5174: { name: "Vite (alt)", desc: "Vite picks this port when 5173 is busy.", dev: true },
  5500: { name: "Live Server", desc: "VS Code Live Server extension.", dev: true },
  6006: { name: "Storybook", desc: "Storybook UI component workshop.", dev: true },
  8000: { name: "Django / HTTP server", desc: "Django runserver, PHP built-in server, python -m http.server.", dev: true },
  8025: { name: "MailHog UI", desc: "Local test mail web interface.", dev: true },
  8080: { name: "HTTP alternate", desc: "Very common for local web servers, proxies and Java apps.", dev: true },
  8081: { name: "Metro bundler", desc: "React Native Metro bundler.", dev: true },
  8443: { name: "HTTPS alternate", desc: "Alternate HTTPS port for local servers.", dev: true },
  8787: { name: "Wrangler", desc: "Cloudflare Workers local dev server.", dev: true },
  8888: { name: "Jupyter", desc: "Jupyter Notebook / Lab.", dev: true },
  9000: { name: "Dev server", desc: "Used by PHP-FPM, SonarQube, MinIO and others.", dev: true },
  9092: { name: "Kafka", desc: "Apache Kafka broker.", dev: true },
  9229: { name: "Node inspector", desc: "Node.js debugger. Anyone who can reach it can run code.", sensitive: true, dev: true },
  15672: { name: "RabbitMQ UI", desc: "RabbitMQ management interface.", dev: true },
  19000: { name: "Expo", desc: "Expo development server.", dev: true },
  24678: { name: "Vite HMR", desc: "Vite hot module replacement websocket.", dev: true },
};

export const DEV_PORTS: number[] = Object.entries(PORT_INFO)
  .filter(([, i]) => i.dev)
  .map(([p]) => Number(p))
  .sort((a, b) => a - b);

export function portName(port: number): string {
  return PORT_INFO[port]?.name ?? "";
}
