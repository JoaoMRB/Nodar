// Gera os screenshots do README sem tocar no ecrã: a app é renderizada fora do ecrã (Avalonia headless)
// em modo demonstração (rede fictícia; os CVEs vêm da NVD real). Sem dados do utilizador.
// Uso: dotnet run --project tools/Screenshots -- docs/screenshots --demo [--lang pt|en] [--theme dark|light]

using Avalonia;
using Avalonia.Controls;
using Avalonia.Headless;
using Avalonia.Styling;
using Avalonia.Threading;
using Avalonia.VisualTree;
using Nodar.App;
using Nodar.App.Services;
using Nodar.App.ViewModels;
using Nodar.App.Views;

if (!DemoData.IsEnabled)
{
    // O modo demonstração lê "--demo" da linha de comandos.
    Console.Error.WriteLine("Corre com: dotnet run --project tools/Screenshots -- <pasta> --demo");
    return 1;
}

var langIndex = Array.IndexOf(args, "--lang");
var lang = langIndex >= 0 && langIndex + 1 < args.Length ? args[langIndex + 1] : "pt";
var themeIndex = Array.IndexOf(args, "--theme");
var theme = themeIndex >= 0 && themeIndex + 1 < args.Length ? args[themeIndex + 1] : "dark";
var outDir = Path.GetFullPath(args.First(a => !a.StartsWith("--") && a != lang && a != theme));
Directory.CreateDirectory(outDir);

AppBuilder.Configure<App>()
    .UseSkia()
    .UseHeadless(new AvaloniaHeadlessPlatformOptions { UseHeadlessDrawing = false })
    .SetupWithoutStarting();

var window = new MainWindow { Width = 1440, Height = 900 };
var vm = new MainViewModel(new WindowPlatformServices(window));
// Idioma pedido, aplicado diretamente, como o tema: as definições do utilizador não são gravadas.
Nodar.Core.Localization.Loc.Instance.Apply(lang);
Application.Current!.RequestedThemeVariant = theme == "light" ? ThemeVariant.Light : ThemeVariant.Dark;
window.DataContext = vm;
window.Show();

void Pump(TimeSpan duration)
{
    var until = DateTime.UtcNow + duration;
    while (DateTime.UtcNow < until)
    {
        Dispatcher.UIThread.RunJobs();
        Thread.Sleep(15);
    }
}

void WaitFor(Func<bool> condition, TimeSpan timeout)
{
    var until = DateTime.UtcNow + timeout;
    while (!condition() && DateTime.UtcNow < until)
        Pump(TimeSpan.FromMilliseconds(100));
}

void Save(string name)
{
    Pump(TimeSpan.FromMilliseconds(900)); // animações (painel, entradas) terminam
    var frame = window.CaptureRenderedFrame() ?? throw new InvalidOperationException("Sem frame");
    var path = Path.Combine(outDir, name);
    frame.Save(path);
    Console.WriteLine($"{name}  {frame.PixelSize.Width}×{frame.PixelSize.Height}");
}

// O primeiro scan arranca quando a janela abre (MainWindow.OnOpened).
WaitFor(() => vm.HasScanned, TimeSpan.FromSeconds(5));
if (!vm.HasScanned)
    _ = vm.StartAsync();
WaitFor(() => vm.HasScanned && !vm.IsScanning, TimeSpan.FromMinutes(3));
vm.Notifications.Items.Clear();

// 1. Aparelhos
Save("dispositivos.png");

// 2. Detalhes de um servidor com vulnerabilidades, com o painel deslocado até aos CVEs
vm.SelectedDevice = vm.Devices.First(d => d.IpAddress == "192.168.50.40");
Pump(TimeSpan.FromMilliseconds(600));
var detailsScroll = window.GetVisualDescendants().OfType<ScrollViewer>()
    .FirstOrDefault(s => s.Classes.Contains("details"));
if (detailsScroll != null)
{
    Pump(TimeSpan.FromMilliseconds(300));
    detailsScroll.Offset = new Vector(0, 430);
}
Save("detalhes.png");

// 2b. Revisão de um dispositivo: "é meu / não reconheço", nome e nota (dados inventados da demonstração)
vm.SelectedDevice = vm.Devices.First(d => d.IpAddress == "192.168.50.95");
Pump(TimeSpan.FromMilliseconds(600));
if (detailsScroll != null)
{
    Pump(TimeSpan.FromMilliseconds(300));
    detailsScroll.Offset = new Vector(0, 0);
}
Save("revisao.png");

// 3. Segurança
vm.SelectedDevice = null;
vm.NavigateCommand.Execute(Page.Security);
// "O que a internet vê" só corre a pedido: em demonstração a resposta é inventada, nada sai do computador.
vm.Exposure.CheckInternetCommand.Execute(null);
WaitFor(() => vm.Exposure.HasInternetResult, TimeSpan.FromSeconds(5));
Save("seguranca.png");

// 4. Os outros ecrãs, só com --all: servem para rever o aspeto, não vão para o README
if (args.Contains("--all"))
{
    vm.NavigateCommand.Execute(Page.Devices);
    vm.SelectedDevice = vm.Devices[0];
    Pump(TimeSpan.FromMilliseconds(300));
    detailsScroll!.Offset = new Vector(0, 2000);
    Save("detalhes-fim.png");
    vm.NavigateCommand.Execute(Page.Security);
    Pump(TimeSpan.FromMilliseconds(300));
    window.GetVisualDescendants().OfType<SecurityPage>().First().GetVisualDescendants().OfType<ScrollViewer>().First().Offset = new Vector(0, 760);
    Save("seguranca-2.png");
    foreach (var page in new[] { Page.History, Page.Watchlist, Page.Options })
    {
        vm.NavigateCommand.Execute(page);
        Save($"{page}.png");
        if (page == Page.Watchlist)
        {
            vm.ToggleWatchCommand.Execute(vm.Devices[0]);
            vm.ToggleWatchCommand.Execute(vm.Devices.Last());
            Save("Watchlist-2.png");
        }
    }
    vm.NavigateCommand.Execute(Page.Devices);
    window.Width = 1080;
    window.Height = 660;
    vm.Notifications.Items.Clear();
    Save("pequena.png");
    window.Width = 1440;
    window.Height = 900;
    string[] types = ["Computador", "Telemóvel", "Smart Home", "Câmara", "TV", "Consola", "Impressora", "Dispositivo", "Virtual"];
    var view = window.GetVisualDescendants().OfType<Nodar.App.Art.NetworkView>().First();
    foreach (var many in new[] { 12, 27 })
    {
        view.Devices = [.. Enumerable.Range(0, many).Select(i => new DeviceItemViewModel(
            new Nodar.Core.Models.DeviceInfo { IpAddress = $"10.0.0.{i}", Hostname = $"aparelho {i}", DeviceType = types[i % types.Length] },
            null, $"{i}", isGateway: i == 0, isOnline: true, isWatched: false, attention: i == 5 ? Nodar.Core.Models.DeviceAttention.Unknown : default))];
        Save($"rede-{many}.png");
    }
}

return 0;
