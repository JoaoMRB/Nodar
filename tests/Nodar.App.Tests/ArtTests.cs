using Avalonia.Headless.XUnit;
using Avalonia.Platform;
using Nodar.App.Art;
using SkiaSharp;

namespace Nodar.App.Tests;

public class ArtTests
{
    /// <summary>Um erro num shader só se nota em execução: o chão ficaria liso, sem aviso.</summary>
    [Fact]
    public void The_floor_compiles()
    {
        using var effect = SKRuntimeEffect.Create(Shaders.FloorSource, out var errors);
        Assert.True(effect != null, errors);
    }

    /// <summary>Sem placa gráfica o chão é feito pelo processador e tem de mostrar as ondas, não uma cor lisa.</summary>
    [Fact]
    public void The_floor_also_works_without_a_graphics_card()
    {
        var uniforms = new FloorCamera(new Avalonia.Size(160, 120)).Uniforms();
        uniforms["T"] = [8];
        uniforms["D"] = [1];
        uniforms["W"] = [-1];
        uniforms["B"] = [0.03f, 0.035f, 0.04f];
        uniforms["S"] = [0, 0, 1, 0, 3, 2, 1, 0.5f];
        using var image = Painter.Floor(160, 120, 1, uniforms);
        using var bitmap = SKBitmap.FromImage(image);
        Assert.True(bitmap.Pixels.Select(p => p.Green).Distinct().Count() > 40);
    }

    [AvaloniaFact]
    public void Every_kind_of_device_has_its_pictures()
    {
        foreach (var kind in DeviceArt.Kinds)
            foreach (var theme in new[] { "dark", "light" })
                foreach (var picture in new[] { "plain", "color", "risk", "plain-left", "plain-right", "color-left", "color-right" })
                    Assert.True(AssetLoader.Exists(new Uri($"avares://Nodar/Assets/Devices/{kind}-{theme}-{picture}.webp")), $"{kind}-{theme}-{picture}");
    }
}
