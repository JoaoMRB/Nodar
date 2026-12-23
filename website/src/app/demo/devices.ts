/**
 * Rede fictícia da demo, a mesma de `Nodar.exe --demo` (src/Nodar.App/Services/DemoData.cs).
 * Os aparelhos, IPs e MACs são inventados. As CVEs são reais para estas versões.
 * Os nomes e as descrições estão em i18n, com a chave de cada aparelho.
 */
export const DEVICE_IDS = [
  'phone',
  'ps5',
  'nas',
  'homelab',
  'router',
  'laptop',
  'tv',
  'printer',
] as const;
export type DeviceId = (typeof DEVICE_IDS)[number];

/** new: ainda por responder; unknown: "não reconheço"; mine: "é meu". */
export type Trust = 'new' | 'unknown' | 'mine';

export interface Service {
  port: number;
  name: string;
  /** Sem versão quando o serviço não a anuncia. */
  version?: string;
}

export interface Vulnerability {
  id: string;
  score: number;
  exploited?: boolean;
}

export interface Device {
  id: DeviceId;
  model: string;
  ip: string;
  mac: string;
  host: string;
  os?: string;
  trust: Trust;
  services: Service[];
  /** Total de falhas conhecidas; `top` são só as mais graves. */
  vulnerabilities: number;
  exploited: number;
  top: Vulnerability[];
  /** Pacote de distribuição: as correções podem não mudar a versão. */
  distro?: boolean;
}

export const DEVICES: readonly Device[] = [
  {
    id: 'phone',
    model: 'Motorola',
    ip: '192.168.50.88',
    mac: 'C4:A0:52:66:77:88',
    host: 'moto-g84-Rui',
    os: 'Android',
    trust: 'new',
    services: [],
    vulnerabilities: 0,
    exploited: 0,
    top: [],
  },
  {
    id: 'ps5',
    model: 'Sony PlayStation 5',
    ip: '192.168.50.95',
    mac: '7C:BB:8A:99:00:11',
    host: 'PS5',
    trust: 'unknown',
    services: [],
    vulnerabilities: 0,
    exploited: 0,
    top: [],
  },
  {
    id: 'nas',
    model: 'Synology',
    ip: '192.168.50.52',
    mac: '00:11:32:AB:CD:EF',
    host: 'nas',
    os: 'Linux',
    trust: 'mine',
    services: [
      { port: 21, name: 'FTP', version: 'ProFTPD 1.3.5' },
      { port: 443, name: 'HTTPS', version: 'nginx 1.20.1' },
    ],
    vulnerabilities: 23,
    exploited: 2,
    top: [
      { id: 'CVE-2015-3306', score: 10, exploited: true },
      { id: 'CVE-2022-41741', score: 7.8 },
      { id: 'CVE-2023-44487', score: 7.5, exploited: true },
    ],
  },
  {
    id: 'homelab',
    model: 'Raspberry Pi',
    ip: '192.168.50.40',
    mac: 'DC:A6:32:7B:00:12',
    host: 'homelab',
    os: 'Linux',
    trust: 'mine',
    services: [
      { port: 22, name: 'SSH', version: 'OpenSSH 8.9p1' },
      { port: 80, name: 'HTTP', version: 'nginx 1.18.0' },
      { port: 6379, name: 'Redis', version: 'Redis 6.0.16' },
    ],
    vulnerabilities: 61,
    exploited: 1,
    distro: true,
    top: [
      { id: 'CVE-2025-49844', score: 9.9 },
      { id: 'CVE-2023-38408', score: 9.8 },
      { id: 'CVE-2023-44487', score: 7.5, exploited: true },
    ],
  },
  {
    id: 'router',
    model: 'Netgear Nighthawk RAX50',
    ip: '192.168.50.1',
    mac: 'DC:EF:09:00:00:01',
    host: 'router',
    os: 'Linux',
    trust: 'mine',
    services: [
      { port: 53, name: 'DNS', version: 'dnsmasq 2.78' },
      { port: 80, name: 'HTTP', version: 'lighttpd 1.4.45' },
      { port: 443, name: 'HTTPS' },
      { port: 49152, name: 'UPnP', version: 'MiniUPnPd 1.9' },
    ],
    vulnerabilities: 23,
    exploited: 0,
    top: [
      { id: 'CVE-2019-11072', score: 9.8 },
      { id: 'CVE-2017-8798', score: 9.8 },
      { id: 'CVE-2020-25681', score: 8.1 },
    ],
  },
  {
    id: 'laptop',
    model: 'ThinkPad X1 Carbon',
    ip: '192.168.50.23',
    mac: '48:C3:5A:10:4A:01',
    host: 'PORTATIL-ANA',
    os: 'Windows 11',
    trust: 'mine',
    services: [],
    vulnerabilities: 0,
    exploited: 0,
    top: [],
  },
  {
    id: 'tv',
    model: 'LG OLED',
    ip: '192.168.50.61',
    mac: '84:CC:11:00:11:22',
    host: 'LGwebOSTV-sala',
    os: 'webOS',
    trust: 'mine',
    services: [{ port: 8008, name: 'HTTP' }],
    vulnerabilities: 0,
    exploited: 0,
    top: [],
  },
  {
    id: 'printer',
    model: 'Brother HL-L2350DW',
    ip: '192.168.50.77',
    mac: '00:80:77:33:44:55',
    host: 'BRN-escritorio',
    trust: 'mine',
    services: [{ port: 80, name: 'HTTP' }],
    vulnerabilities: 0,
    exploited: 0,
    top: [],
  },
];
