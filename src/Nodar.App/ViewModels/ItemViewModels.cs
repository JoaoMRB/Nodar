using CommunityToolkit.Mvvm.ComponentModel;
using Nodar.Core.Models;
using Nodar.Core.Monitoring;
using static Nodar.Core.Localization.Loc;

namespace Nodar.App.ViewModels;

public sealed partial class DeviceItemViewModel : ObservableObject
{
    public DeviceItemViewModel(DeviceInfo device, DeviceHistoryEntry? history, string key, bool isGateway, bool isOnline, bool isWatched,
        bool isNew = false, DeviceLabel? label = null, DeviceAttention attention = DeviceAttention.None)
    {
        IsNew = isNew;
        Key = key;
        Label = label;
        Attention = attention;
        Device = device;
        History = history;
        IsGateway = isGateway;
        IsOnline = isOnline;
        _isWatched = isWatched;

        Kind = Visuals.KindOf(device, isGateway);
        Services = device.Services.Select(s => new ServiceItemViewModel(s)).ToList();
        Vulnerabilities = device.Vulnerabilities
            .Select(v => new VulnerabilityItemViewModel(v, DisplayName, device.IpAddress))
            .ToList();
        Events = (history?.Events ?? [])
            .OrderByDescending(e => e.Timestamp)
            .Take(12)
            .Select(e => new HistoryEventViewModel(e, DisplayName, this))
            .ToList();
    }

    /// <summary>Grupo para os filtros (computers, phones, tv…): ver <see cref="DeviceFilters"/>.</summary>
    public string Group => DeviceFilters.GroupOf(Device.DeviceType, IsGateway, Device.IsLocalDevice);

    public DeviceInfo Device { get; }
    public DeviceHistoryEntry? History { get; }
    /// <summary>Identidade no histórico (ver <see cref="DeviceTracker.Key(DeviceInfo)"/>).</summary>
    public string Key { get; }

    // ---------------------------------------------------------------- O que o utilizador decidiu
    // (nome, nota e "é meu / não reconheço": dados pessoais, só neste PC; ver KnownDevices)

    public DeviceLabel? Label { get; }

    /// <summary>Atenção que o dispositivo merece neste momento (suspeito, ou por rever depois de começar a marcar).</summary>
    public DeviceAttention Attention { get; }

    public DeviceTrust Trust => Label?.Trust ?? DeviceTrust.Unreviewed;
    public string CustomName => Label?.Name ?? "";
    public string Note => Label?.Note ?? "";

    /// <summary>"Por rever" ou "Não reconheço" (um dispositivo conhecido não leva etiqueta: seria ruído em cada linha).</summary>
    public string TrustBadge => Attention switch
    {
        DeviceAttention.Suspicious => T("trust.suspicious"),
        DeviceAttention.Unknown => T("trust.unreviewed"),
        _ => ""
    };

    public bool HasTrustBadge => Attention != DeviceAttention.None;

    /// <summary>O utilizador disse que não o reconhece, ou ainda não respondeu: aparece a cores.</summary>
    public bool IsUnknown => HasTrustBadge;
    public bool IsSuspicious => Attention == DeviceAttention.Suspicious;
    public bool IsMine => Trust == DeviceTrust.Known;
    /// <summary>Falta dizer se é seu.</summary>
    public bool IsUnanswered => Trust == DeviceTrust.Unreviewed;
    public string Question => History?.FirstSeenAt is { } first ? F("review.question", Visuals.Moment(first)) : T("review.question.plain");

    /// <summary>Título do grupo, só no primeiro aparelho de cada grupo da lista.</summary>
    [ObservableProperty] private string _groupTitle = "";
    public string ListGroup => !IsOnline ? "offline" : Attention switch
    {
        DeviceAttention.Unknown => "unanswered",
        DeviceAttention.Suspicious => "suspicious",
        _ => "known"
    };

    public string DisplayName =>
        !string.IsNullOrWhiteSpace(CustomName) ? CustomName :
        !string.IsNullOrWhiteSpace(Device.FriendlyName) ? Device.FriendlyName :
        IsGateway && string.IsNullOrWhiteSpace(Device.Hostname) ? T("net.router") :
        !string.IsNullOrWhiteSpace(Device.Hostname) ? TrimDomain(Device.Hostname) :
        !Visuals.IsUnknownVendor(Device.Vendor) ? Visuals.VendorLabel(Device.Vendor) :
        Device.IpAddress;

    public string IpAddress => Device.IpAddress;
    public string MacAddress => string.IsNullOrWhiteSpace(Device.MacAddress) ? "—" : Device.MacAddress;
    public string Vendor => Visuals.VendorLabel(Device.Vendor);
    public string TypeLabel => IsGateway ? T("type.Router") : Device.IsLocalDevice ? T("type.thisComputer") : Visuals.TypeLabel(Device.DeviceType);
    /// <summary>O modelo, a marca ou, sem isso, o tipo.</summary>
    public string What => !string.IsNullOrWhiteSpace(Device.Model) ? Device.Model : Visuals.IsUnknownVendor(Device.Vendor) ? TypeLabel : Vendor;
    public string Summary => IsOnline ? What : $"{What}, {StatusText.ToLower(Instance.Culture)}";

    /// <summary>A segunda linha na lista: o mais importante que há a dizer do aparelho.</summary>
    public string ListLine => IsAtRisk ? Plural("badge.exploited", KevCount)
        : HasVulnerabilities ? Plural("badge.flaws", Vulnerabilities.Count)
        : !IsOnline ? StatusText
        : IsLocal ? T("net.thisPc")
        : What;
    public string Hostname => string.IsNullOrWhiteSpace(Device.Hostname) ? "—" : Device.Hostname;
    public string Model => string.IsNullOrWhiteSpace(Device.Model) ? "—"
        : !string.IsNullOrWhiteSpace(Device.ModelId) && Device.ModelId != Device.Model ? $"{Device.Model} ({Device.ModelId})"
        : Device.Model;
    public string OperatingSystem => string.IsNullOrWhiteSpace(Device.OperatingSystem)
        ? "—"
        : F("details.osConfidence", Device.OperatingSystem, Visuals.ConfidenceLabel(Device.OSConfidence));

    /// <summary>A imagem que o representa (ver <see cref="Visuals.KindOf"/>).</summary>
    public string Kind { get; }

    public bool IsGateway { get; }
    public bool IsLocal => Device.IsLocalDevice;
    public bool IsOnline { get; }
    public string StatusText => IsOnline ? T("status.online") : F("status.offlineSince", Visuals.Relative(History?.LastLeftAt ?? History?.SeenAt));

    /// <summary>Apareceu pela primeira vez nas últimas 24 h (depois do primeiro scan de sempre).</summary>
    public bool IsNew { get; }
    public string FirstSeen => History?.FirstSeenAt is { } f ? Visuals.Moment(f) : "—";
    public string LastSeen => IsOnline ? T("time.now") : Visuals.Relative(History?.SeenAt);

    [ObservableProperty]
    private bool _isWatched;

    // Portas e serviços
    public IReadOnlyList<ServiceItemViewModel> Services { get; }
    public bool HasServices => Services.Count > 0;

    // Vulnerabilidades
    public IReadOnlyList<VulnerabilityItemViewModel> Vulnerabilities { get; }
    public bool HasVulnerabilities => Vulnerabilities.Count > 0;
    public int KevCount => Vulnerabilities.Count(v => v.IsKnownExploited);
    /// <summary>Tem falhas que já foram usadas em ataques.</summary>
    public bool IsAtRisk => KevCount > 0;
    public string VulnerabilitiesTitle => Plural("badge.flaws", Vulnerabilities.Count);
    /// <summary>As mais graves; as outras estão na página Segurança.</summary>
    public IReadOnlyList<VulnerabilityItemViewModel> TopVulnerabilities =>
        [.. Vulnerabilities.OrderByDescending(v => v.IsKnownExploited).ThenByDescending(v => v.ScoreValue).Take(5)];
    public bool HasMoreVulnerabilities => Vulnerabilities.Count > 5;
    public bool MayBeBackported => Device.Vulnerabilities.Any(v => v.MayBeBackported);

    /// <summary>O que se sabe do aparelho, sem as linhas que ficariam vazias.</summary>
    public IReadOnlyList<DeviceFact> Facts => [.. new[]
    {
        new DeviceFact(T("details.ip"), IpAddress, true),
        new DeviceFact(T("details.mac"), MacAddress, true),
        new DeviceFact(T("details.host"), Hostname),
        new DeviceFact(T("details.type"), TypeLabel),
        new DeviceFact(T("details.vendor"), Vendor),
        new DeviceFact(T("details.model"), Model),
        new DeviceFact(T("details.os"), OperatingSystem),
        new DeviceFact(T("details.firstSeen"), FirstSeen),
        new DeviceFact(T("details.lastSeen"), IsOnline ? "" : LastSeen)
    }.Where(f => f.Value is not ("" or "—"))];

    /// <summary>"Visto desde 6/11/2026, desligado há 2 h"</summary>
    public string SeenLine => (FirstSeen == "—" ? "" : F("history.since", FirstSeen) + ", ") + (IsOnline ? T("status.online") : StatusText).ToLower(Instance.Culture);

    public IReadOnlyList<HistoryEventViewModel> Events { get; }
    public bool HasEvents => Events.Count > 0;

    public bool Matches(string filter) =>
        string.IsNullOrWhiteSpace(filter) ||
        new[] { DisplayName, Device.IpAddress, Device.MacAddress, Device.Vendor, Device.Hostname, TypeLabel, Device.OperatingSystem, Device.Model, Device.FriendlyName, Note }
            .Any(s => s?.Contains(filter.Trim(), StringComparison.OrdinalIgnoreCase) == true);

    private static string TrimDomain(string host)
    {
        foreach (var suffix in new[] { ".home", ".lan", ".local", ".localdomain", ".fritz.box" })
            if (host.EndsWith(suffix, StringComparison.OrdinalIgnoreCase))
                return host[..^suffix.Length];
        return host;
    }
}

/// <summary>Uma linha de dados de um aparelho.</summary>
public sealed record DeviceFact(string Label, string Value, bool CanCopy = false);

public sealed class ServiceItemViewModel(ServiceInfo service)
{
    public string Port => service.Port.ToString();
    public string Name => service.Service == "unknown" ? T("vendor.unknown") : service.Service;

    public string Product
    {
        get
        {
            var text = string.Join(" ", new[] { service.Product, service.Version }.Where(s => !string.IsNullOrWhiteSpace(s)));
            if (text.Equals(service.Service, StringComparison.OrdinalIgnoreCase))
                text = "";
            return text.Length == 0 ? T("service.unidentified") : text + (service.IsDistroPackage ? $" ({service.DistroName})" : "");
        }
    }

    public string CheckText => service.VulnerabilityCheck switch
    {
        VulnerabilityCheckStatus.Checked => T("check.checked"),
        VulnerabilityCheckStatus.CheckedWithStaleData => T("check.stale"),
        VulnerabilityCheckStatus.VersionUnknown => T("check.versionUnknown"),
        VulnerabilityCheckStatus.UnsupportedProduct => T("check.unsupported"),
        VulnerabilityCheckStatus.SourceUnavailable => T("check.unavailable"),
        _ => ""
    };

    public bool HasCheck => CheckText.Length > 0;

    /// <summary>"TLS 1.3, autoassinado, válido até 2038" e, se for o caso, os protocolos antigos que aceita.</summary>
    public string TlsText
    {
        get
        {
            if (service.Tls is not { } tls)
                return "";
            var parts = new List<string>
            {
                tls.Protocol,
                tls.SelfSigned ? T("tls.selfSigned") : F("tls.issuedBy", tls.Issuer),
                F("tls.validUntil", tls.NotAfter.ToString("d", Instance.Culture))
            };
            if (tls.LegacyProtocols.Count > 0)
                parts.Add(F("tls.accepts", string.Join(", ", tls.LegacyProtocols)));
            return string.Join(", ", parts.Where(p => p.Length > 0));
        }
    }

    public bool HasTls => service.Tls != null;
}

public sealed class VulnerabilityItemViewModel(VulnerabilityInfo vuln, string deviceName, string deviceIp)
{
    public VulnerabilityInfo Model => vuln;
    public string Cve => vuln.CVE;
    public string Url => vuln.Url;
    public string DeviceName => deviceName;
    public string DeviceIp => deviceIp;
    public string Where => F("vuln.where", vuln.Product, vuln.DetectedVersion, vuln.Port);
    public string WhereWithDevice => $"{deviceName}, {Where}";
    public string Description => vuln.Description;
    public string Severity => vuln.Severity;
    public string SeverityLabel => Visuals.SeverityLabel(vuln.Severity);
    public int SeverityRank => Visuals.SeverityRank(vuln.Severity);
    public string Score => vuln.CvssScore is { } s ? s.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) : "—";
    public double ScoreValue => vuln.CvssScore ?? -1;
    public bool IsKnownExploited => vuln.IsKnownExploited;
    public string KevText => vuln.KnownRansomwareUse ? T("vuln.exploitedRansomware") : T("vuln.exploited");
    public bool MayBeBackported => vuln.MayBeBackported;
}

/// <summary>Um problema de certificado ou de TLS num serviço de um dispositivo.</summary>
public sealed class TlsFindingItemViewModel(TlsFinding finding, string deviceName, string deviceIp, IReadOnlyDictionary<string, string> namesByIp)
{
    public string Title => finding.Kind switch
    {
        TlsFindingKind.Expired => T("tls.expired"),
        TlsFindingKind.NotYetValid => T("tls.notYetValid"),
        TlsFindingKind.ExpiresSoon => T("tls.expiresSoon"),
        TlsFindingKind.LegacyProtocol => T("tls.legacy"),
        TlsFindingKind.WeakKey => T("tls.weakKey"),
        TlsFindingKind.WeakSignature => T("tls.weakSignature"),
        _ => T("tls.shared")
    };

    public string Detail
    {
        get
        {
            var date = finding.When?.ToString("d", Instance.Culture) ?? "";
            return finding.Kind switch
            {
                TlsFindingKind.Expired => F("tls.expired.detail", date),
                TlsFindingKind.NotYetValid => F("tls.notYetValid.detail", date),
                TlsFindingKind.ExpiresSoon => F("tls.expiresSoon.detail", date),
                TlsFindingKind.LegacyProtocol => F("tls.legacy.detail", finding.Arg),
                TlsFindingKind.WeakKey => F("tls.weakKey.detail", finding.Arg, finding.Number),
                TlsFindingKind.WeakSignature => F("tls.weakSignature.detail", finding.Arg),
                _ => F("tls.shared.detail", string.Join(", ", finding.Arg.Split(", ")
                    .Select(ip => namesByIp.TryGetValue(ip, out var name) && name != ip ? $"{name} ({ip})" : ip)))
            };
        }
    }

    public string Where => $"{deviceName}, {deviceIp}:{finding.Port}";
    public string Severity => finding.Severity;
    public string SeverityLabel => Visuals.SeverityLabel(finding.Severity);
    public int SeverityRank => Visuals.SeverityRank(finding.Severity);
    public bool IsShared => finding.Kind == TlsFindingKind.SharedCertificate;
    public string DeviceIp => deviceIp;
}

public sealed class HistoryEventViewModel(DeviceHistoryEvent e, string deviceName, DeviceItemViewModel? device = null)
{
    public DateTime Timestamp => e.Timestamp;
    public string DeviceName => deviceName;
    public bool IsArrival => e.EventType == DeviceHistoryEventType.Seen;
    public string Title => IsArrival ? T("event.joined") : T("event.left");
    public string Action => IsArrival ? T("history.joined") : T("history.left");
    public string When => $"{Visuals.Day(e.Timestamp)}, {Time}";
    public string Time => e.Timestamp.ToString("HH:mm", Instance.Culture);
    public string Kind => device?.Kind ?? "orb";
    public bool IsUnknown => device?.IsUnknown == true;

    /// <summary>"Hoje", "Ontem"…, só no primeiro acontecimento de cada dia.</summary>
    public string DayTitle { get; init; } = "";
}

public sealed partial class WatchItemViewModel : ObservableObject
{
    private readonly Action _save;
    private readonly DeviceItemViewModel? _device;

    public WatchItemViewModel(WatchedDevice watched, bool isOnline, Action save, DeviceItemViewModel? device = null)
    {
        Model = watched;
        IsOnline = isOnline;
        Kind = device?.Kind ?? "orb";
        IsUnknown = device?.IsUnknown == true;
        _device = device;
        _save = save;
        _notifyOnEnter = watched.NotifyOnEnter;
        _notifyOnLeave = watched.NotifyOnLeave;
    }

    public WatchedDevice Model { get; }
    public string Name => _device?.DisplayName ?? Model.Name;
    public string Kind { get; }
    public bool IsUnknown { get; }
    public bool IsOnline { get; }
    public string StatusText => $"{(IsOnline ? T("status.online") : T("status.offline"))}, {F("watch.since", Model.AddedAt.ToString("d", Instance.Culture))}";

    [ObservableProperty] private bool _notifyOnEnter;
    [ObservableProperty] private bool _notifyOnLeave;

    partial void OnNotifyOnEnterChanged(bool value)
    {
        Model.NotifyOnEnter = value;
        _save();
    }

    partial void OnNotifyOnLeaveChanged(bool value)
    {
        Model.NotifyOnLeave = value;
        _save();
    }
}

public enum ToastKind { Info, Success, Warning, Danger }

public sealed class ToastViewModel(string title, string message, ToastKind kind)
{
    public string Title => title;
    public string Message => message;
    public bool HasMessage => !string.IsNullOrWhiteSpace(message);
    public bool IsDanger => kind == ToastKind.Danger;
}
