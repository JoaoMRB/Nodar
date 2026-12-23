using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Nodar.Core.Models;
using Nodar.Core.Services;
using static Nodar.Core.Localization.Loc;

namespace Nodar.App.ViewModels;

/// <summary>Vista de Segurança: vulnerabilidades potenciais de todos os dispositivos online.</summary>
public sealed partial class SecurityViewModel : ObservableObject
{
    private ScanResult? _result;

    public ObservableCollection<VulnerabilityItemViewModel> AllVulnerabilities { get; } = [];

    [ObservableProperty] private int _criticalCount;
    [ObservableProperty] private int _highCount;
    [ObservableProperty] private int _mediumLowCount;
    [ObservableProperty] private bool _hasVulnerabilityData;

    /// <summary>Algum serviço foi mesmo verificado (a verificação estava ligada no último scan).</summary>
    public bool IsChecked => _result?.Devices.SelectMany(d => d.Services)
        .Any(s => s.VulnerabilityCheck != VulnerabilityCheckStatus.NotRequested) == true;

    public bool ShowNotChecked => _result != null && !IsChecked;
    public bool ShowAllClear => IsChecked && AllVulnerabilities.Count == 0;

    /// <summary>"12 críticas, 20 altas, 8 médias e baixas"</summary>
    public string SeverityLine => F("security.severities", CriticalCount, HighCount, MediumLowCount);

    // ================================================================ O que resolver primeiro

    public ObservableCollection<SecurityIssueViewModel> Issues { get; } = [];
    public ObservableCollection<DeviceFlawsViewModel> ByDevice { get; } = [];

    public string Headline => _result == null ? T("security.waiting")
        : Issues.Count > 0 ? Plural("security.issues", Issues.Count)
        : IsChecked ? T("security.allClear") : T("security.off");
    public string Intro => _result == null ? T("security.waiting.hint")
        : Issues.Count > 0 ? T("security.issues.hint")
        : !IsChecked ? T("security.off.hint")
        : AllVulnerabilities.Count == 0 ? T("security.allClear.hint") : T("security.nothingUrgent.hint");

    /// <summary>Escolhe, por ordem de urgência, o que o utilizador deve resolver: um assunto por aparelho e por motivo.</summary>
    public void UpdateIssues(IReadOnlyList<DeviceItemViewModel> devices, ExposureViewModel exposure)
    {
        Issues.Clear();
        ByDevice.Clear();
        var online = devices.Where(d => d.IsOnline).ToList();

        static VulnerabilityItemViewModel? Worst(DeviceItemViewModel d, bool exploited) => d.Vulnerabilities
            .Where(v => v.IsKnownExploited == exploited && (exploited || v.Severity == "Critical"))
            .OrderByDescending(v => v.ScoreValue).FirstOrDefault();

        void AddFlaw(DeviceItemViewModel d, VulnerabilityItemViewModel v)
        {
            var fix = F("issue.flaw.fix", v.Model.Product);
            Issues.Add(new SecurityIssueViewModel(d,
                F(v.IsKnownExploited ? "issue.exploited" : "issue.critical", d.DisplayName, v.Model.Product),
                v.ScoreValue < 0 ? F("issue.flaw.noScore", v.Where, v.Cve) : F("issue.flaw.text", v.Where, v.Cve, v.Score),
                v.IsKnownExploited ? T("issue.exploited.alert") : "",
                v.MayBeBackported ? fix + " " + T("details.backport") : fix));
        }

        var exploited = online.Select(d => (Device: d, Flaw: Worst(d, true))).Where(x => x.Flaw != null)
            .OrderByDescending(x => x.Flaw!.ScoreValue).ToList();
        foreach (var (device, flaw) in exploited)
            AddFlaw(device, flaw!);

        foreach (var port in exposure.PortMappings.Where(p => p.IsSensitive))
            if (online.FirstOrDefault(d => d.IpAddress == port.DeviceIp) is { } device)
                Issues.Add(new SecurityIssueViewModel(device, F("issue.port", device.DisplayName, port.Service),
                    F("issue.port.text", port.External, char.ToLower(port.Scope[0]) + port.Scope[1..]), "", T("issue.port.fix")));

        foreach (var device in online.Where(d => exploited.All(x => x.Device != d)))
            if (Worst(device, false) is { } flaw)
                AddFlaw(device, flaw);

        // O certificado partilhado aparece nos dois aparelhos: basta dizê-lo uma vez.
        var sharedSeen = false;
        foreach (var finding in TlsFindings.Where(f => f.SeverityRank >= 3))
        {
            if (finding.IsShared && sharedSeen)
                continue;
            sharedSeen |= finding.IsShared;
            if (online.FirstOrDefault(d => d.IpAddress == finding.DeviceIp) is { } device)
                Issues.Add(new SecurityIssueViewModel(device, $"{device.DisplayName}: {finding.Title.ToLower(Instance.Culture)}", finding.Detail, "", ""));
        }

        var most = online.Select(d => d.Vulnerabilities.Count).DefaultIfEmpty(0).Max();
        foreach (var device in online.Where(d => d.HasVulnerabilities).OrderByDescending(d => d.Vulnerabilities.Count))
            ByDevice.Add(new DeviceFlawsViewModel(device, most));
        Refresh();
    }

    /// <param name="result">Último scan concluído (<c>null</c> enquanto ainda não houve nenhum).</param>
    /// <param name="devices">Os dispositivos da lista, online e offline.</param>
    public void Update(ScanResult? result, IReadOnlyList<DeviceItemViewModel> devices)
    {
        _result = result;

        AllVulnerabilities.Clear();
        foreach (var v in devices.Where(d => d.IsOnline)
                     .SelectMany(d => d.Vulnerabilities)
                     .OrderByDescending(v => v.IsKnownExploited)
                     .ThenByDescending(v => v.SeverityRank)
                     .ThenByDescending(v => v.ScoreValue))
            AllVulnerabilities.Add(v);

        CriticalCount = AllVulnerabilities.Count(v => v.Severity == "Critical");
        HighCount = AllVulnerabilities.Count(v => v.Severity == "High");
        MediumLowCount = AllVulnerabilities.Count - CriticalCount - HighCount;
        HasVulnerabilityData = AllVulnerabilities.Count > 0;
        RenderTls(devices);
        Refresh();
    }

    // ================================================================ Certificados e TLS

    public ObservableCollection<TlsFindingItemViewModel> TlsFindings { get; } = [];

    /// <summary>Algum serviço TLS foi inspecionado no último scan.</summary>
    [ObservableProperty] private bool _showTls;
    [ObservableProperty] private bool _hasTlsFindings;
    [ObservableProperty] private string _tlsHeadline = "";
    [ObservableProperty] private string _tlsDetail = "";

    private void RenderTls(IReadOnlyList<DeviceItemViewModel> devices)
    {
        var online = devices.Where(d => d.IsOnline).ToList();
        var names = online.GroupBy(d => d.IpAddress).ToDictionary(g => g.Key, g => g.First().DisplayName);
        var now = DateTime.Now;
        var inspected = 0;
        var findings = new List<TlsFindingItemViewModel>();
        foreach (var device in online)
            foreach (var service in device.Device.Services.Where(s => s.Tls != null))
            {
                inspected++;
                findings.AddRange(TlsAnalyzer.Analyze(service.Tls!, service.Port, now)
                    .Select(f => new TlsFindingItemViewModel(f, device.DisplayName, device.IpAddress, names)));
            }

        TlsFindings.Clear();
        foreach (var finding in findings.OrderByDescending(f => f.SeverityRank).ThenBy(f => f.Where, StringComparer.Ordinal))
            TlsFindings.Add(finding);

        ShowTls = inspected > 0;
        HasTlsFindings = TlsFindings.Count > 0;
        TlsHeadline = HasTlsFindings ? Plural("tls.count", TlsFindings.Count) : T("tls.ok");
        TlsDetail = HasTlsFindings ? T("tls.hint") : Plural("tls.checked", inspected);
    }

    /// <summary>Volta a ler os textos e os estados que dependem do resultado e do idioma.</summary>
    public void Refresh()
    {
        OnPropertyChanged(nameof(IsChecked));
        OnPropertyChanged(nameof(ShowNotChecked));
        OnPropertyChanged(nameof(ShowAllClear));
        OnPropertyChanged(nameof(SeverityLine));
        OnPropertyChanged(nameof(Headline));
        OnPropertyChanged(nameof(Intro));
    }
}

/// <summary>Um assunto a resolver: o que se passa, em que aparelho e o que fazer.</summary>
public sealed record SecurityIssueViewModel(DeviceItemViewModel Device, string Title, string Text, string Alert, string Fix)
{
    public bool HasAlert => Alert.Length > 0;
    public bool HasFix => Fix.Length > 0;
}

/// <summary>Quantas falhas tem um aparelho, em comparação com o que tem mais.</summary>
public sealed class DeviceFlawsViewModel(DeviceItemViewModel device, int most)
{
    private const double FullWidth = 300;
    public DeviceItemViewModel Device => device;
    public int Count => device.Vulnerabilities.Count;
    public double Width => Math.Max(10, FullWidth * Count / Math.Max(1, most));
    public double ExploitedWidth => device.KevCount == 0 ? 0 : Math.Max(10, Width * device.KevCount / Count);
}
