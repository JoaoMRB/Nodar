using System.Windows.Input;
using Avalonia;
using Avalonia.Automation;
using Avalonia.Controls;
using Avalonia.Media;
using Nodar.App.ViewModels;

namespace Nodar.App.Art;

/// <summary>
/// A rede vista de cima: o router ao centro, a emitir ondas, e os aparelhos ligados à volta. A cores, os que o
/// utilizador ainda não reconheceu. Carregar num aparelho escolhe-o.
/// </summary>
public sealed class NetworkView : Panel
{
    public static readonly StyledProperty<IReadOnlyList<DeviceItemViewModel>?> DevicesProperty =
        AvaloniaProperty.Register<NetworkView, IReadOnlyList<DeviceItemViewModel>?>(nameof(Devices));
    public static readonly StyledProperty<DeviceItemViewModel?> SelectedProperty =
        AvaloniaProperty.Register<NetworkView, DeviceItemViewModel?>(nameof(Selected));
    public static readonly StyledProperty<ICommand?> SelectCommandProperty =
        AvaloniaProperty.Register<NetworkView, ICommand?>(nameof(SelectCommand));
    public static readonly StyledProperty<bool> IsScanningProperty =
        AvaloniaProperty.Register<NetworkView, bool>(nameof(IsScanning));

    private readonly FloorView _floor = new();
    private readonly Dictionary<string, Spot> _spots = [];

    public NetworkView()
    {
        ClipToBounds = true;
        Children.Add(_floor);
        ActualThemeVariantChanged += (_, _) => Refresh();
        EffectiveViewportChanged += (_, _) => _floor.Continue();
    }

    public IReadOnlyList<DeviceItemViewModel>? Devices { get => GetValue(DevicesProperty); set => SetValue(DevicesProperty, value); }
    public DeviceItemViewModel? Selected { get => GetValue(SelectedProperty); set => SetValue(SelectedProperty, value); }
    public ICommand? SelectCommand { get => GetValue(SelectCommandProperty); set => SetValue(SelectCommandProperty, value); }
    public bool IsScanning { get => GetValue(IsScanningProperty); set => SetValue(IsScanningProperty, value); }

    /// <summary>Quantos aparelhos cabem à volta do router. Os outros continuam na lista.</summary>
    public const int Capacity = 26;

    protected override void OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)
    {
        base.OnPropertyChanged(change);
        if (change.Property == DevicesProperty)
            Rebuild();
        else if (change.Property == SelectedProperty || change.Property == SelectCommandProperty)
            Refresh();
        else if (change.Property == IsScanningProperty)
        {
            _floor.IsScanning = IsScanning;
            if (IsScanning)
                _floor.Ping();
        }
    }

    // ---------------------------------------------------------------- Lugares

    /// <summary>Um lugar no chão (x, z) e o tamanho de quem lá fica.</summary>
    internal readonly record struct Place(double X, double Z, double Scale);

    /// <summary>Lugares escolhidos à mão para uma casa pequena; o primeiro, à frente, é o de quem falta reconhecer.</summary>
    private static readonly Place[] Few =
        [new(3.2, 2.4, 1.12), new(-1.6, -4, 1.02), new(-3.8, -2, 1), new(3.9, -2.7, 0.98), new(-3.5, 2.3, 0.95), new(1.7, -4.7, 0.95), new(0.2, 4, 0.95)];

    internal static Place RouterPlace(int others) => new(0, 0, others <= 7 ? 1.1 : others <= 14 ? 0.86 : 0.7);

    internal static IReadOnlyList<Place> Places(int others)
    {
        if (others <= Few.Length)
            return Few;
        return others <= 14
            ? [.. Ring(5, 2.8, 2.7, 0.72, 0.94), .. Ring(9, 4.7, 4.5, 0.72, 0.18)]
            : [.. Ring(6, 2.3, 2.1, 0.54, 0), .. Ring(9, 3.6, 3.35, 0.54, 0.1), .. Ring(11, 5.0, 4.8, 0.54, 0.35)];

        static IEnumerable<Place> Ring(int count, double rx, double rz, double scale, double start) =>
            Enumerable.Range(0, count).Select(i =>
            {
                var a = start + i * 2 * Math.PI / count;
                return new Place(Math.Cos(a) * rx, Math.Sin(a) * rz - 0.3, scale);
            });
    }

    private int _size = -1;

    private void Rebuild()
    {
        var devices = Devices ?? [];
        var router = devices.FirstOrDefault(d => d.IsGateway);
        // Os que faltam reconhecer primeiro: ficam com os melhores lugares e nunca de fora.
        var others = devices.Where(d => d != router).OrderByDescending(d => d.IsUnknown).Take(Capacity).ToList();
        var places = Places(others.Count);

        foreach (var key in _spots.Keys.Except(devices.Select(d => d.Key)).ToList())
            Remove(key);
        // Quem já lá estava fica onde estava, a não ser que a disposição tenha mudado.
        var keep = _size == places.Count;
        _size = places.Count;
        var used = new HashSet<int>();
        foreach (var device in others)
            if (keep && _spots.TryGetValue(device.Key, out var spot) && spot.Index >= 0 && spot.Index < places.Count)
                used.Add(spot.Index);
            else if (_spots.TryGetValue(device.Key, out spot))
                spot.Index = -1;

        if (router != null)
            Put(router, -1, RouterPlace(others.Count));
        foreach (var device in others)
        {
            var index = _spots.TryGetValue(device.Key, out var spot) && spot.Index >= 0
                ? spot.Index
                : Enumerable.Range(0, places.Count).First(i => !used.Contains(i));
            used.Add(index);
            Put(device, index, places[index]);
        }
        foreach (var (key, _) in _spots.Where(s => s.Value.Device != router && !others.Contains(s.Value.Device)).ToList())
            Remove(key);
        Refresh();
        InvalidateArrange();
    }

    private void Put(DeviceItemViewModel device, int index, Place place)
    {
        if (!_spots.TryGetValue(device.Key, out var spot))
        {
            _spots[device.Key] = spot = new Spot();
            Children.Add(spot);
            Children.Add(spot.Label);
        }
        spot.Index = index;
        spot.Place = place;
        spot.Device = device;
        spot.ZIndex = 100 + (int)(place.Z * 10); // os da frente tapam os de trás
    }

    private void Remove(string key)
    {
        Children.Remove(_spots[key].Label);
        Children.Remove(_spots[key]);
        _spots.Remove(key);
    }

    /// <summary>Atualiza cores, nomes e seleção, sem mexer nos lugares.</summary>
    private void Refresh()
    {
        var crowded = _spots.Count > 9;
        foreach (var spot in _spots.Values)
            spot.Update(spot.Device.Key == Selected?.Key, crowded, SelectCommand);

        FloorSource Source(Spot s) =>
            new(s.Device.Key, s.Place.X, s.Place.Z, s.Place.Scale * (s.Device.Key == Selected?.Key ? 1.8 : 1), s.Device.IsUnknown ? 0.5 : 0);
        var center = _spots.Values.Where(s => s.Device.IsGateway).Select(Source).DefaultIfEmpty(new FloorSource("", 0, 0, 1, 0)).First();
        _floor.Show([center, .. _spots.Values.Where(s => !s.Device.IsGateway)
            .OrderByDescending(s => s.Device.IsUnknown).ThenByDescending(s => s.Device.Key == Selected?.Key).Select(Source)]);
    }

    // ---------------------------------------------------------------- Disposição

    private const double Span = 4.6, Ground = 0.62; // o enquadramento das imagens (tools/DeviceRenders/render.ts)

    protected override Size MeasureOverride(Size availableSize)
    {
        foreach (var child in Children)
            child.Measure(Size.Infinity);
        return default;
    }

    protected override Size ArrangeOverride(Size finalSize)
    {
        _floor.Arrange(new Rect(finalSize));
        if (finalSize.Width < 2 || finalSize.Height < 2)
            return finalSize;
        var camera = new FloorCamera(finalSize);
        foreach (var spot in _spots.Values)
        {
            var (x, z, scale) = spot.Place;
            var (at, unit) = camera.Project(x, z);
            var side = Span * unit * scale;
            var label = camera.Project(x, z + 0.85 * scale).At.Y - at.Y + 2;
            spot.SetSize(side, Ground * side, label);
            spot.Measure(Size.Infinity);
            spot.Arrange(new Rect(at.X - spot.DesiredSize.Width / 2, at.Y - spot.Top, spot.DesiredSize.Width, spot.DesiredSize.Height));
            spot.Label.Measure(Size.Infinity);
            spot.Label.Arrange(new Rect(new Point(at.X - spot.Label.DesiredSize.Width / 2, at.Y + label), spot.Label.DesiredSize));
        }
        return finalSize;
    }

    /// <summary>Um aparelho na rede: a imagem e o nome por baixo.</summary>
    private sealed class Spot : Button
    {
        private readonly Image _plain = new(), _color = new();
        private readonly TextBlock _text = new();
        private readonly Canvas _canvas = new();

        public Spot()
        {
            Classes.Add("spot");
            ClipToBounds = false;
            // O nome é posto na rede e não dentro do botão, para nenhum aparelho o tapar.
            Label = new Border { Classes = { "label" }, Child = _text, ZIndex = 1000, IsHitTestVisible = false };
            _text.MaxWidth = 170;
            _color.Classes.Add("tint");
            _plain.Classes.Add("tint");
            _canvas.Children.AddRange([_plain, _color]);
            Content = _canvas;
        }

        protected override Type StyleKeyOverride => typeof(Button);

        public Border Label { get; }
        public int Index { get; set; } = -1;
        public Place Place { get; set; }
        public DeviceItemViewModel Device { get; set; } = null!;

        /// <summary>Distância do topo do botão ao ponto do chão onde o aparelho pousa.</summary>
        public double Top { get; private set; }

        public void Update(bool selected, bool crowded, ICommand? select)
        {
            Command = select;
            CommandParameter = Device;
            Label.Classes.Set("selected", selected);
            _quiet = crowded && !selected && !Device.IsUnknown; // com muita gente, só os nomes que interessam
            ShowLabel();
            _text.Text = Device.DisplayName;
            AutomationProperties.SetName(this, Device.DisplayName);

            var side = Place.X < 0.6 ? "left" : "right";
            var theme = DeviceArt.Theme(this);
            _plain.Source = DeviceArt.Load($"{Device.Kind}-{theme}-plain-{side}");
            if (Device.IsUnknown)
                _color.Source = DeviceArt.Load($"{Device.Kind}-{theme}-color-{side}");
            _color.Opacity = Device.IsUnknown ? 1 : 0;
        }

        private bool _quiet;

        private void ShowLabel()
        {
            Label.Classes.Set("quiet", _quiet && !IsPointerOver && !IsFocused);
            Label.ZIndex = IsPointerOver ? 1001 : 1000;
        }

        protected override void OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)
        {
            base.OnPropertyChanged(change);
            if (change.Property == IsPointerOverProperty || change.Property == IsFocusedProperty)
                ShowLabel();
        }

        /// <summary>O botão ocupa só o aparelho; o reflexo e a margem da imagem ficam de fora da zona que se carrega.</summary>
        public void SetSize(double side, double ground, double label)
        {
            var width = side * 0.5;
            Top = side * 0.5;
            foreach (var image in new[] { _plain, _color })
            {
                image.Width = image.Height = side;
                Canvas.SetLeft(image, (width - side) / 2);
                Canvas.SetTop(image, Top - ground);
            }
            _canvas.Width = width;
            _canvas.Height = Top + label + 24;
        }
    }
}
