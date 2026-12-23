using Avalonia;
using Avalonia.Controls;
using Avalonia.Media.Imaging;
using Avalonia.Platform;
using Avalonia.Styling;
using Avalonia.VisualTree;

namespace Nodar.App.Art;

/// <summary>As imagens dos aparelhos (Assets/Devices, geradas por tools/DeviceRenders). Cada uma é lida uma só vez.</summary>
internal static class DeviceArt
{
    /// <summary>Os aparelhos que têm imagem.</summary>
    public static readonly string[] Kinds =
        ["router", "laptop", "tv", "phone", "tablet", "printer", "nas", "board", "ps5", "console", "handheld", "camera", "bulb", "cube", "orb"];

    private static readonly Dictionary<(string, int), Bitmap> Cache = [];

    public static string Theme(StyledElement element) => element.ActualThemeVariant == ThemeVariant.Dark ? "dark" : "light";

    public static Bitmap Load(string name, int width = 0)
    {
        if (Cache.TryGetValue((name, width), out var bitmap))
            return bitmap;
        using var stream = AssetLoader.Open(new Uri($"avares://Nodar/Assets/Devices/{name}.webp"));
        bitmap = width > 0 ? Bitmap.DecodeToWidth(stream, width, BitmapInterpolationMode.HighQuality) : new Bitmap(stream);
        return Cache[(name, width)] = bitmap;
    }
}

/// <summary>Retrato de um aparelho: prateado se o conheces, a cores se não, com as luzes a vermelho se está em risco.</summary>
public sealed class DeviceImage : Image
{
    public static readonly StyledProperty<string?> KindProperty = AvaloniaProperty.Register<DeviceImage, string?>(nameof(Kind));
    public static readonly StyledProperty<bool> IsUnknownProperty = AvaloniaProperty.Register<DeviceImage, bool>(nameof(IsUnknown));
    public static readonly StyledProperty<bool> IsAtRiskProperty = AvaloniaProperty.Register<DeviceImage, bool>(nameof(IsAtRisk));
    public static readonly StyledProperty<bool> IsSmallProperty = AvaloniaProperty.Register<DeviceImage, bool>(nameof(IsSmall));

    public DeviceImage() => ActualThemeVariantChanged += (_, _) => Update();

    protected override Type StyleKeyOverride => typeof(Image);

    public string? Kind { get => GetValue(KindProperty); set => SetValue(KindProperty, value); }
    public bool IsUnknown { get => GetValue(IsUnknownProperty); set => SetValue(IsUnknownProperty, value); }
    public bool IsAtRisk { get => GetValue(IsAtRiskProperty); set => SetValue(IsAtRiskProperty, value); }
    /// <summary>Miniatura das listas: usa uma cópia reduzida, mais nítida nesse tamanho.</summary>
    public bool IsSmall { get => GetValue(IsSmallProperty); set => SetValue(IsSmallProperty, value); }

    protected override void OnPropertyChanged(AvaloniaPropertyChangedEventArgs change)
    {
        base.OnPropertyChanged(change);
        if (change.Property == KindProperty || change.Property == IsUnknownProperty || change.Property == IsAtRiskProperty || change.Property == IsSmallProperty)
            Update();
    }

    protected override void OnAttachedToVisualTree(VisualTreeAttachmentEventArgs e)
    {
        base.OnAttachedToVisualTree(e);
        Update();
    }

    private void Update()
    {
        if (Kind is not { } kind || !this.IsAttachedToVisualTree())
            return;
        var state = IsUnknown ? "color" : IsAtRisk ? "risk" : "plain";
        Source = DeviceArt.Load($"{kind}-{DeviceArt.Theme(this)}-{state}", IsSmall ? 112 : 0);
    }
}
