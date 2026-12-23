using System.Runtime.InteropServices;
using Avalonia;
using Avalonia.Controls;
using Avalonia.Media;
using Avalonia.Styling;
using Avalonia.VisualTree;

namespace Nodar.App.Art;

/// <summary>A câmara com que se vê a rede. As imagens dos aparelhos foram feitas com esta altura e distância.</summary>
internal readonly record struct FloorCamera(Size Size)
{
    private const double Elevation = 0.74, Near = 23.5, TargetY = 0.3, OffsetY = -0.055;
    public static readonly double Tan = Math.Tan(13 * Math.PI / 180);

    /// <summary>Numa janela estreita a câmara afasta-se, para caberem todos.</summary>
    private double Distance => Math.Max(Near, Near * 1.02 * Size.Height / Size.Width);
    private double EyeY => Math.Sin(Elevation) * Distance;
    private double EyeZ => Math.Cos(Elevation) * Distance;

    /// <summary>Onde aparece um ponto do chão e quantos píxeis mede ali uma unidade.</summary>
    public (Point At, double Unit) Project(double x, double z)
    {
        var length = Math.Sqrt((TargetY - EyeY) * (TargetY - EyeY) + EyeZ * EyeZ);
        double fy = (TargetY - EyeY) / length, fz = -EyeZ / length;
        double dy = -EyeY, dz = z - EyeZ;
        var depth = dy * fy + dz * fz;
        var up = dy * -fz + dz * fy;
        var unit = Size.Height / 2 / (Tan * depth);
        return (new Point(Size.Width / 2 + x * unit, Size.Height / 2 - up * unit + OffsetY * Size.Height), unit);
    }

    public Dictionary<string, float[]> Uniforms() => new()
    {
        ["R"] = [(float)Size.Width, (float)Size.Height],
        ["C"] = [(float)EyeY, (float)EyeZ, (float)TargetY, (float)Tan],
        ["V"] = [0, (float)OffsetY, 0, 0]
    };
}

/// <summary>Um aparelho pousado no chão: a força da sua ondulação e quanto espalha de cor.</summary>
internal readonly record struct FloorSource(string Key, double X, double Z, double Strength, double Color);

/// <summary>O chão de metal líquido, com as ondas do Wi-Fi a sair do router.</summary>
internal sealed class FloorView : Control
{
    private const int MaxSources = 8; // o que o shader aceita
    private static readonly TimeSpan FrameTime = TimeSpan.FromMilliseconds(30);

    private readonly Dictionary<string, FloorSource> _shown = [];
    private IReadOnlyList<FloorSource> _target = [];
    private double _time = 8, _wave = -1;
    private TimeSpan _last;
    private bool _queued;
    private Window? _window;

    public FloorView()
    {
        IsHitTestVisible = false;
        ActualThemeVariantChanged += (_, _) => InvalidateVisual();
    }

    /// <summary>A análise está a decorrer: do router saem ondas grandes, umas atrás das outras.</summary>
    public bool IsScanning { get; set; }

    /// <param name="sources">O router primeiro. Depois os que mais interessa mostrar.</param>
    public void Show(IReadOnlyList<FloorSource> sources)
    {
        _target = sources.Take(MaxSources).ToList();
        if (!CanAnimate)
        {
            _shown.Clear();
            foreach (var s in _target)
                _shown[s.Key] = s;
        }
        InvalidateVisual();
        Continue();
    }

    public void Ping()
    {
        if (!CanAnimate)
            return;
        _wave = 0;
        Continue();
    }

    // ---------------------------------------------------------------- Animação

    /// <summary>Só há movimento com a janela à frente, com placa gráfica e se o Windows tiver as animações ligadas.</summary>
    private bool CanAnimate => _window is { IsActive: true, IsVisible: true } && _window.WindowState != WindowState.Minimized
                               && IsEffectivelyVisible && !FloorOperation.IsSoftware && AnimationsEnabled();

    protected override void OnAttachedToVisualTree(VisualTreeAttachmentEventArgs e)
    {
        base.OnAttachedToVisualTree(e);
        _window = e.Root as Window;
        if (_window != null)
            _window.Activated += OnActivated;
        Continue();
    }

    protected override void OnDetachedFromVisualTree(VisualTreeAttachmentEventArgs e)
    {
        base.OnDetachedFromVisualTree(e);
        if (_window != null)
            _window.Activated -= OnActivated;
        _window = null;
    }

    private void OnActivated(object? sender, EventArgs e) => Continue();

    /// <summary>Retoma a animação, se estiver parada (também quando a página volta a ser mostrada).</summary>
    public void Continue()
    {
        if (_queued || _window == null || !CanAnimate)
            return;
        _queued = true;
        _window.RequestAnimationFrame(OnFrame);
    }

    private void OnFrame(TimeSpan now)
    {
        _queued = false;
        if (!CanAnimate)
        {
            Settle();
            return;
        }
        var elapsed = now - _last;
        if (elapsed >= FrameTime || elapsed < TimeSpan.Zero)
        {
            _last = now;
            Step(Math.Clamp(elapsed.TotalSeconds, 0.001, 0.4));
            InvalidateVisual();
        }
        Continue();
    }

    private void Step(double seconds)
    {
        var dt = Math.Min(0.05, seconds);
        _time += dt;
        if (_wave >= 0)
        {
            _wave += dt * 6.5;
            if (_wave > 16)
                _wave = IsScanning ? 0 : -1;
        }
        else if (IsScanning)
        {
            _wave = 0;
        }

        double Ease(double from, double to, double k) => from + (to - from) * (1 - Math.Pow(1 - k, seconds * 60));
        foreach (var key in _shown.Keys.Except(_target.Select(t => t.Key)).ToList())
        {
            var s = _shown[key];
            s = s with { Strength = Ease(s.Strength, 0, 0.09), Color = Ease(s.Color, 0, 0.09) };
            if (s.Strength < 0.01) _shown.Remove(key);
            else _shown[key] = s;
        }
        foreach (var t in _target)
            _shown[t.Key] = _shown.TryGetValue(t.Key, out var s)
                ? t with { Strength = Ease(s.Strength, t.Strength, 0.09), Color = Ease(s.Color, t.Color, 0.05) }
                : t with { Strength = 0, Color = 0 };
    }

    /// <summary>A animação parou: fica o estado final, para nada ficar a meio.</summary>
    private void Settle()
    {
        _wave = -1;
        _shown.Clear();
        foreach (var s in _target)
            _shown[s.Key] = s;
        InvalidateVisual();
    }

    // ---------------------------------------------------------------- Desenho

    public override void Render(DrawingContext context)
    {
        if (Bounds.Width < 2 || Bounds.Height < 2)
            return;
        var dark = ActualThemeVariant == ThemeVariant.Dark;
        var background = dark ? Color.Parse("#08090A") : Color.Parse("#D3D6D9");
        context.FillRectangle(new SolidColorBrush(background), new Rect(Bounds.Size)); // se o desenho não estiver disponível

        var sources = new float[MaxSources * 4];
        var ordered = _target.Select(t => _shown.GetValueOrDefault(t.Key, t with { Strength = 0, Color = 0 }))
            .Concat(_shown.Values.Where(s => _target.All(t => t.Key != s.Key)))
            .Take(MaxSources).ToList();
        for (var i = 0; i < ordered.Count; i++)
        {
            sources[i * 4] = (float)ordered[i].X;
            sources[i * 4 + 1] = (float)ordered[i].Z;
            sources[i * 4 + 2] = (float)ordered[i].Strength;
            sources[i * 4 + 3] = (float)ordered[i].Color;
        }

        var uniforms = new FloorCamera(Bounds.Size).Uniforms();
        uniforms["T"] = [(float)_time];
        uniforms["D"] = [dark ? 1 : 0];
        uniforms["W"] = [(float)_wave];
        uniforms["B"] = [background.R / 255f, background.G / 255f, background.B / 255f];
        uniforms["S"] = sources;
        context.Custom(new FloorOperation(new Rect(Bounds.Size), uniforms));
    }

    private const uint SPI_GETCLIENTAREAANIMATION = 0x1042;
    [DllImport("user32.dll")] private static extern bool SystemParametersInfo(uint action, uint param, out int value, uint flags);
    private static bool AnimationsEnabled() => !SystemParametersInfo(SPI_GETCLIENTAREAANIMATION, 0, out var on, 0) || on != 0;
}
