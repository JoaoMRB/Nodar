using Avalonia.Headless.XUnit;
using Nodar.App.Services;
using Nodar.App.ViewModels;
using Nodar.App.Views;
using Nodar.Core.Models;
using Nodar.Core.Localization;

namespace Nodar.App.Tests;

/// <summary>A imagem de cada aparelho, a ordem da lista e os assuntos a resolver.</summary>
public class NetworkViewModelTests
{
    [Theory]
    [InlineData("Computador", "Dell", "", "laptop")]
    [InlineData("Apple", "Apple", "iPhone 15", "phone")]
    [InlineData("Apple", "Apple", "iPad Air", "tablet")]
    [InlineData("Apple", "Apple", "MacBook Pro", "laptop")]
    [InlineData("Telemóvel", "Samsung", "Galaxy Tab S9", "tablet")]
    [InlineData("Servidor", "Raspberry Pi", "", "board")]
    [InlineData("Servidor", "Synology", "", "nas")]
    [InlineData("Consola", "Sony", "", "ps5")]
    [InlineData("Consola", "Nintendo", "", "handheld")]
    [InlineData("Consola", "Microsoft", "Xbox", "console")]
    [InlineData("Câmara", "Reolink", "", "camera")]
    [InlineData("Smart Home", "Philips", "", "bulb")]
    [InlineData("Dispositivo", "Desconhecido", "", "orb")]
    public void Each_device_gets_the_picture_that_looks_like_it(string type, string vendor, string model, string kind) =>
        Assert.Equal(kind, Visuals.KindOf(new DeviceInfo { DeviceType = type, Vendor = vendor, Model = model }, isGateway: false));

    [Fact]
    public void The_router_and_this_pc_are_always_recognisable()
    {
        Assert.Equal("router", Visuals.KindOf(new DeviceInfo { DeviceType = "Dispositivo" }, isGateway: true));
        Assert.Equal("laptop", Visuals.KindOf(new DeviceInfo { DeviceType = "Dispositivo", IsLocalDevice = true }, isGateway: false));
    }

    private static DeviceItemViewModel Item(string ip, string name, params VulnerabilityInfo[] flaws) => new(
        new DeviceInfo { IpAddress = ip, MacAddress = "AA:BB:CC:00:00:" + ip.Split('.')[3], Hostname = name, DeviceType = "Servidor", Vulnerabilities = [.. flaws] },
        null, ip, isGateway: false, isOnline: true, isWatched: false);

    [AvaloniaFact]
    public void Issues_start_with_what_was_already_used_in_attacks_and_leave_the_minor_ones_out()
    {
        var devices = new[]
        {
            Item("192.168.1.20", "nas", new VulnerabilityInfo { CVE = "CVE-1", Severity = "Critical", CvssScore = 9.8, Product = "nginx" }),
            Item("192.168.1.21", "servidor", new VulnerabilityInfo { CVE = "CVE-2", Severity = "High", CvssScore = 7.5, Product = "Redis", IsKnownExploited = true }),
            Item("192.168.1.22", "tv", new VulnerabilityInfo { CVE = "CVE-3", Severity = "Medium", CvssScore = 5, Product = "dnsmasq" })
        };
        var vm = new SecurityViewModel();
        vm.Update(new ScanResult { Devices = [.. devices.Select(d => d.Device)] }, devices);
        vm.UpdateIssues(devices, new MainViewModel(new WindowPlatformServices(new MainWindow())).Exposure);

        Assert.Equal(["servidor", "nas"], vm.Issues.Select(i => i.Device.DisplayName));
        Assert.True(vm.Issues[0].HasAlert);
        Assert.False(vm.Issues[1].HasAlert);
        Assert.Equal(Loc.Plural("security.issues", 2), vm.Headline);
        Assert.Equal(3, vm.ByDevice.Count); // as menores continuam a ser contadas
    }

    [Fact]
    public void The_tray_icon_only_has_colour_when_someone_is_unknown()
    {
        static bool HasColour(byte[] png)
        {
            using var bitmap = SkiaSharp.SKBitmap.Decode(png);
            return bitmap.Pixels.Any(p => p.Alpha > 200 && Math.Max(p.Red, Math.Max(p.Green, p.Blue)) - Math.Min(p.Red, Math.Min(p.Green, p.Blue)) > 60);
        }

        foreach (var light in new[] { true, false })
        {
            Assert.False(HasColour(WindowsTray.DrawIcon(16, light, alert: false)));
            Assert.True(HasColour(WindowsTray.DrawIcon(16, light, alert: true)));
        }
    }
}
