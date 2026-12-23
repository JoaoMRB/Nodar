using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Media.Imaging;
using Avalonia.Styling;
using SkiaSharp;

namespace Nodar.App.Art;

/// <summary>A impressão digital de um aparelho: o mesmo endereço físico dá sempre o mesmo desenho (igual ao do site).</summary>
public sealed class FingerprintView : Control
{
    public static readonly StyledProperty<string> TextProperty = AvaloniaProperty.Register<FingerprintView, string>(nameof(Text), "");
    public static readonly StyledProperty<bool> IsUnknownProperty = AvaloniaProperty.Register<FingerprintView, bool>(nameof(IsUnknown));

    static FingerprintView() => AffectsRender<FingerprintView>(TextProperty, IsUnknownProperty);

    public FingerprintView() => ActualThemeVariantChanged += (_, _) => InvalidateVisual();

    public string Text { get => GetValue(TextProperty); set => SetValue(TextProperty, value); }
    public bool IsUnknown { get => GetValue(IsUnknownProperty); set => SetValue(IsUnknownProperty, value); }

    public override void Render(DrawingContext context)
    {
        var size = (float)Math.Min(Bounds.Width, Bounds.Height);
        if (size < 1 || string.IsNullOrEmpty(Text))
            return;
        var next = Random(Text);
        next();
        double k = 3 + Math.Floor(next() * 7), a = 7 + next() * 9, b = 0.75 + next() * 0.75, c = 4 + next() * 8,
            d = 6 + next() * 10, p = next() * 6.28, q = next() * 6.28, m = 0.35 + next() * 0.6;
        const double flat = 0.62; // menos anéis, para se ler em pequeno

        var figure = new Painter.Figure((float)k, (float)(a * flat), (float)b, (float)(c * flat), (float)(d * flat), (float)p, (float)q, (float)(m * 0.5));
        var pixels = (int)Math.Ceiling(size * (TopLevel.GetTopLevel(this)?.RenderScaling ?? 1));
        using var image = Painter.Fingerprint(pixels, figure, ActualThemeVariant == ThemeVariant.Dark, IsUnknown);
        using var data = image.Encode(SKEncodedImageFormat.Png, 100);
        context.DrawImage(new Bitmap(data.AsStream()), new Rect(0, 0, size, size));
    }

    /// <summary>Sequência determinada pelo texto (a mesma de <c>figure.ts</c>).</summary>
    internal static Func<double> Random(string text)
    {
        var h = 2166136261u;
        foreach (var ch in text)
            h = unchecked((h ^ ch) * 16777619u);
        return () =>
        {
            h = unchecked((h ^ (h >> 15)) * 2246822507u);
            h = unchecked((h ^ (h >> 13)) * 3266489909u);
            h ^= h >> 16;
            return h / 4294967296.0;
        };
    }
}
