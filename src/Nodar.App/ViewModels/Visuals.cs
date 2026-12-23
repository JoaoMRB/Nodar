using Nodar.Core.Models;
using Nodar.Core.Services;
using static Nodar.Core.Localization.Loc;

namespace Nodar.App.ViewModels;

/// <summary>Imagens e textos derivados dos dados (usados pelos ViewModels).</summary>
public static class Visuals
{
    /// <summary>A imagem que melhor representa um aparelho (ver Assets/Devices): pelo tipo, marca e modelo.</summary>
    public static string KindOf(DeviceInfo device, bool isGateway)
    {
        if (isGateway) return "router";
        if (device.IsLocalDevice) return "laptop";

        var about = $" {device.Vendor} {device.Model} {device.ModelId} {device.FriendlyName} {device.Hostname} ".ToLowerInvariant();
        bool Has(params string[] words) => words.Any(about.Contains);
        return device.DeviceType switch
        {
            "Router" => "router",
            "Computador" => "laptop",
            "Apple" when Has("macbook", "imac", "mac mini", "macmini", "mac studio") => "laptop",
            "Apple" when Has("apple tv", "appletv") => "tv",
            "Apple" or "Telemóvel" => Has("ipad", "tablet", "galaxy tab", "galaxy-tab") ? "tablet" : "phone",
            "TV" => "tv",
            "Impressora" => "printer",
            "Servidor" => Has("raspberry", "arduino", "orange pi") ? "board" : "nas",
            "Smart Home" => "bulb",
            "Consola" => Has("nintendo", "switch", "steam deck", "steamdeck") ? "handheld" : Has("sony", "playstation", "ps4", "ps5") ? "ps5" : "console",
            "Câmara" => "camera",
            "Virtual" => "cube",
            _ => "orb"
        };
    }

    public static string SeverityLabel(string severity) => severity switch
    {
        "Critical" or "High" or "Medium" or "Low" or "None" => T("severity." + severity),
        _ => T("severity.Unknown")
    };

    /// <summary>Tipos de aparelho do Core (guardados no histórico em português) → texto no idioma atual.</summary>
    public static string TypeLabel(string type) => Nodar.Core.Localization.Loc.DeviceType(type);

    /// <summary>Fabricantes "sentinela" do Core (desconhecido, endereço privado, router) → texto no idioma atual.</summary>
    public static bool IsUnknownVendor(string? vendor) =>
        string.IsNullOrWhiteSpace(vendor) || vendor is "Desconhecido" or "Router/Gateway";

    public static string VendorLabel(string? vendor) => ExportService.VendorText(vendor);

    /// <summary>Confiança da deteção de SO (valores do Core em português).</summary>
    public static string ConfidenceLabel(string? confidence) => confidence switch
    {
        "Muito Alta" => T("confidence.veryHigh"),
        "Alta" => T("confidence.high"),
        "Média" => T("confidence.medium"),
        "Baixa" => T("confidence.low"),
        _ => (confidence ?? "").ToLowerInvariant()
    };

    public static int SeverityRank(string severity) => severity switch
    {
        "Critical" => 4,
        "High" => 3,
        "Medium" => 2,
        "Low" => 1,
        _ => 0
    };

    /// <summary>"agora" / "now", "há 5 min" / "5 min ago", …, ou a data.</summary>
    public static string Relative(DateTime? when, DateTime? now = null)
    {
        if (when == null)
            return "";
        var delta = (now ?? DateTime.Now) - when.Value;
        if (delta.TotalSeconds < 60) return T("time.now");
        if (delta.TotalMinutes < 60) return F("time.minutesAgo", (int)delta.TotalMinutes);
        if (delta.TotalHours < 24) return F("time.hoursAgo", (int)delta.TotalHours);
        if (delta.TotalDays < 30) return F("time.daysAgo", (int)delta.TotalDays);
        return when.Value.ToString("d", Instance.Culture);
    }

    /// <summary>"Hoje", "Ontem" ou a data por extenso.</summary>
    public static string Day(DateTime when, DateTime? now = null)
    {
        var today = (now ?? DateTime.Now).Date;
        if (when.Date == today) return T("time.today");
        if (when.Date == today.AddDays(-1)) return T("time.yesterday");
        return when.ToString(Instance.Language == "pt" ? "d 'de' MMMM" : "d MMMM", Instance.Culture);
    }

    /// <summary>"hoje às 19:08", "ontem às 9:30" ou a data.</summary>
    public static string Moment(DateTime when, DateTime? now = null)
    {
        var today = (now ?? DateTime.Now).Date;
        var time = when.ToString("HH:mm", Instance.Culture);
        if (when.Date == today) return F("time.todayAt", time);
        if (when.Date == today.AddDays(-1)) return F("time.yesterdayAt", time);
        return when.ToString("d", Instance.Culture);
    }
}
