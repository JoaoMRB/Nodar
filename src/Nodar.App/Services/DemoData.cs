using Nodar.Core;
using Nodar.Core.Models;
using static Nodar.Core.Localization.Loc;
using Nodar.Core.Services;
using Nodar.Core.Services.Vulnerabilities;

namespace Nodar.App.Services;

/// <summary>
/// Rede fictícia para o modo de demonstração (<c>Nodar.exe --demo</c>): serve para ver a interface com
/// vulnerabilidades e para capturas de ecrã. Os dispositivos são inventados, mas os serviços são verificados
/// contra a NVD real, por isso os CVEs mostrados são verdadeiros para essas versões.
/// </summary>
public static class DemoData
{
    public static bool IsEnabled { get; } =
        Environment.GetCommandLineArgs().Any(a => a.Equals("--demo", StringComparison.OrdinalIgnoreCase));

    public static string DataDirectory { get; } = PrepareDataDirectory();

    /// <summary>Pasta temporária, limpa em cada arranque: a demonstração nunca toca no histórico real.</summary>
    private static string PrepareDataDirectory()
    {
        var dir = Path.Combine(Path.GetTempPath(), "nodar-demo");
        if (IsEnabled)
        {
            try { if (Directory.Exists(dir)) Directory.Delete(dir, recursive: true); }
            catch (Exception ex) when (NodarLog.Swallow(ex, "Limpar a pasta da demonstração")) { } // em uso: reaproveita-se
        }
        return dir;
    }

    public static LocalNetworkInfo Network { get; } = new()
    {
        InterfaceName = "Wi-Fi",
        IpAddress = "192.168.50.23",
        SubnetMask = "255.255.255.0",
        Gateway = "192.168.50.1",
        NetworkRange = "192.168.50.0/24",
        Hostname = "PORTATIL-ANA"
    };

    public static async Task<ScanResult> BuildAsync(IProgress<ScanProgress>? progress, CancellationToken ct)
    {
        progress?.Report(new ScanProgress { Percent = 20, Message = T("demo.progress.preparing") });

        static ServiceInfo Svc(int port, string service, string key = "", string product = "", string version = "", string distro = "") => new()
        {
            Port = port, Service = service, ProductKey = key, Product = product, Version = version,
            IsDistroPackage = distro.Length > 0, DistroName = distro
        };

        // Certificado autoassinado (o do router e o do NAS são o mesmo: um certificado de fábrica partilhado).
        static ServiceInfo WithCert(ServiceInfo service, string name, string protocol, DateTime notAfter, params string[] legacy)
        {
            var tls = new TlsInfo
            {
                Protocol = protocol, Subject = name, Issuer = name, SelfSigned = true,
                NotBefore = notAfter.AddYears(-10), NotAfter = notAfter, Fingerprint = "DEMO-FACTORY-CERTIFICATE",
                KeyAlgorithm = "RSA", KeySize = 2048, SignatureAlgorithm = "sha256RSA"
            };
            tls.LegacyProtocols.AddRange(legacy);
            service.Tls = tls;
            return service;
        }

        var specs = new (DeviceInfo Device, List<ServiceInfo> Services)[]
        {
            (new DeviceInfo { IpAddress = "192.168.50.1", MacAddress = "DC:EF:09:00:00:01", Hostname = "router", FriendlyName = "Router", Model = "Netgear Nighthawk RAX50", Vendor = "Netgear", DeviceType = "Router", OpenPorts = "53, 80, 443, 49152" },
             [Svc(53, "DNS", "dnsmasq", "dnsmasq", "2.78"), Svc(80, "HTTP", "lighttpd", "lighttpd", "1.4.45"),
              WithCert(Svc(443, "HTTPS"), "router.local", "TLS 1.2", new DateTime(2031, 5, 12), "TLS 1.0", "TLS 1.1"),
              Svc(49152, "UPnP", "miniupnpd", "MiniUPnPd", "1.9")]),
            (new DeviceInfo { IpAddress = "192.168.50.23", MacAddress = "48:C3:5A:10:4A:01", Hostname = "PORTATIL-ANA", FriendlyName = T("demo.name.laptop"), Model = "ThinkPad X1 Carbon", Vendor = "Lenovo", DeviceType = "Computador", IsLocalDevice = true, OpenPorts = "" }, []),
            (new DeviceInfo { IpAddress = "192.168.50.40", MacAddress = "DC:A6:32:7B:00:12", Hostname = "homelab", Vendor = "Raspberry Pi", DeviceType = "Servidor", OpenPorts = "22, 80, 6379" },
             [Svc(22, "SSH", "openssh", "OpenSSH", "8.9p1", "Ubuntu"), Svc(80, "HTTP", "nginx", "nginx", "1.18.0", "Ubuntu"), Svc(6379, "Redis", "redis", "Redis", "6.0.16")]),
            (new DeviceInfo { IpAddress = "192.168.50.52", MacAddress = "00:11:32:AB:CD:EF", Hostname = "nas", FriendlyName = "NAS", Vendor = "Synology", DeviceType = "Servidor", OpenPorts = "21, 443" },
             [Svc(21, "FTP", "proftpd", "ProFTPD", "1.3.5"), WithCert(Svc(443, "HTTPS", "nginx", "nginx", "1.20.1"), "router.local", "TLS 1.3", new DateTime(2024, 3, 2))]),
            (new DeviceInfo { IpAddress = "192.168.50.61", MacAddress = "84:CC:11:00:11:22", Hostname = "LGwebOSTV-sala", FriendlyName = T("demo.name.tv"), Model = "LG OLED", Vendor = "LG", DeviceType = "TV", OpenPorts = "8008" }, [Svc(8008, "HTTP")]),
            (new DeviceInfo { IpAddress = "192.168.50.77", MacAddress = "00:80:77:33:44:55", Hostname = "BRN-escritorio", FriendlyName = T("demo.name.printer"), Model = "Brother HL-L2350DW", Vendor = "Brother", DeviceType = "Impressora", OpenPorts = "80" },
             [Svc(80, "HTTP")]),
            (new DeviceInfo { IpAddress = "192.168.50.88", MacAddress = "C4:A0:52:66:77:88", Hostname = "moto-g84-Rui", FriendlyName = "moto g84", Vendor = "Motorola", DeviceType = "Telemóvel", OpenPorts = "" }, []),
            (new DeviceInfo { IpAddress = "192.168.50.95", MacAddress = "7C:BB:8A:99:00:11", Hostname = "PS5", Model = "PlayStation 5", Vendor = "Sony", DeviceType = "Consola", OpenPorts = "" }, []),
        };

        progress?.Report(new ScanProgress { Percent = 50, Message = T("demo.progress.checking") });
        var vulnerabilityService = new VulnerabilityService();
        var devices = new List<DeviceInfo>();
        foreach (var (device, services) in specs)
        {
            ct.ThrowIfCancellationRequested();
            var vulns = services.Count > 0 ? await vulnerabilityService.CheckAsync(services, ct) : [];
            devices.Add(new DeviceInfo
            {
                IpAddress = device.IpAddress, MacAddress = device.MacAddress, Hostname = device.Hostname,
                FriendlyName = device.FriendlyName, Model = device.Model, ModelId = device.ModelId,
                Vendor = device.Vendor, DeviceType = device.DeviceType, IsLocalDevice = device.IsLocalDevice,
                OpenPorts = device.OpenPorts, Services = services, Vulnerabilities = vulns
            });
        }

        TlsAnalyzer.MarkShared(devices);
        progress?.Report(new ScanProgress { Percent = 100, Message = T("scan.progress.done") });
        return new ScanResult
        {
            Network = Network,
            Devices = devices,
            ScanMethod = T("demo.badge"),
            VulnerabilitySourceNote = vulnerabilityService.BuildSourceNote(),
            Upnp = new UpnpReport
            {
                Status = UpnpStatus.Ok,
                ExternalIp = PublicIp,
                Mappings =
                [
                    new PortMapping { Protocol = "TCP", ExternalPort = 22, InternalClient = "192.168.50.40", InternalPort = 22, Description = "SSH" },
                    new PortMapping { Protocol = "TCP", ExternalPort = 32400, InternalClient = "192.168.50.52", InternalPort = 32400, Description = "Plex Media Server" },
                    new PortMapping { Protocol = "UDP", ExternalPort = 3074, InternalClient = "192.168.50.95", InternalPort = 3074, Description = "PlayStation Network" }
                ]
            }
        };
    }

    /// <summary>
    /// Estado inventado para a demonstração: quase todos os dispositivos conhecidos, um com nome e nota, um por rever
    /// (o telemóvel) e um marcado como "não reconheço" (a consola). Tudo fictício, na pasta temporária da demonstração.
    /// </summary>
    public static void SeedKnownDevices(Nodar.Core.Monitoring.KnownDevices store)
    {
        static string Key(string mac) => Nodar.Core.Monitoring.DeviceTracker.KeyFor(mac, null);

        foreach (var mac in new[] { "DC:EF:09:00:00:01", "48:C3:5A:10:4A:01", "DC:A6:32:7B:00:12", "00:11:32:AB:CD:EF", "84:CC:11:00:11:22", "00:80:77:33:44:55" })
            store.SetTrust(Key(mac), DeviceTrust.Known);

        store.SetDetails(Key("DC:A6:32:7B:00:12"), T("demo.review.homelab.name"), T("demo.review.homelab.note"));
        store.SetTrust(Key("7C:BB:8A:99:00:11"), DeviceTrust.Suspicious);
        store.SetDetails(Key("7C:BB:8A:99:00:11"), "", T("demo.review.ps5.note"));
        // O telemóvel (C4:A0:52:66:77:88) fica por rever.
    }

    /// <summary>Endereço público fictício (intervalo reservado para documentação).</summary>
    private const string PublicIp = "203.0.113.7";

    /// <summary>
    /// "O que a internet vê" em demonstração: uma resposta inventada, para a demonstração nunca enviar nada
    /// para fora do computador. As portas incluem uma que o router não abriu por UPnP (7547, gestão do operador).
    /// </summary>
    public static async Task<InternetExposure> LookupInternetAsync(string? ip, CancellationToken ct)
    {
        await Task.Delay(500, ct);
        return new InternetExposure
        {
            Status = InternetCheckStatus.Ok,
            Ip = PublicIp,
            Ports = [22, 7547, 32400],
            Vulns = ["CVE-2016-6210", "CVE-2018-15473"],
            CheckedAt = DateTime.Now
        };
    }
}
