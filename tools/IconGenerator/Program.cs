// Gera src/Nodar.App/Assets/nodar.ico e os PNG do logótipo.
// Uso: dotnet run --project tools/IconGenerator -- src/Nodar.App/Assets
//
// O ícone: o router ao centro, a rede à volta e uma gota de cor, que é o aparelho que acabou de entrar.
// Prateado é o que é teu; cor é o que não conheces (a mesma regra do site).

using System.Drawing;
using System.Drawing.Imaging;
using System.Numerics;

var outDir = args[0];
Directory.CreateDirectory(outDir);
int[] sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256];
var pngs = new List<(int Size, byte[] Data)>();

foreach (var size in sizes)
{
    using var bmp = Render(size);
    using var ms = new MemoryStream();
    bmp.Save(ms, ImageFormat.Png);
    if (size is 256 or 128 or 64)
        File.WriteAllBytes(Path.Combine(outDir, $"nodar-{size}.png"), ms.ToArray());

    // Formato mais compatível: PNG só no 256; restantes em DIB 32 bits (BGRA, de baixo para cima + máscara AND).
    pngs.Add((size, size >= 256 ? ms.ToArray() : ToDib(bmp)));
}

// Cada píxel é a média de várias amostras. Até 48 px o metal vira ruído, por isso há um desenho plano e mais grosso.
static Bitmap Render(int size)
{
    var flat = size <= 48;
    var tile = flat ? 1f : 0.94f;
    var n = size >= 128 ? 6 : 12;
    var metal = new Metal(size);
    var pixels = new Color[size * size];

    Parallel.For(0, size, y =>
    {
        for (var x = 0; x < size; x++)
        {
            var sum = Vector3.Zero;
            var inside = 0;
            for (var j = 0; j < n; j++)
                for (var i = 0; i < n; i++)
                {
                    var u = (x + (i + 0.5f) / n) / size * 2 - 1;
                    var v = 1 - (y + (j + 0.5f) / n) / size * 2;
                    // Contorno contínuo (superelipse), sem o canto "colado" de um retângulo arredondado.
                    if (MathF.Pow(MathF.Abs(u) / tile, 5) + MathF.Pow(MathF.Abs(v) / tile, 5) > 1) continue;
                    inside++;
                    sum += flat ? Flat.Shade(u, v, size) : metal.Shade(u, v);
                }
            if (inside == 0) continue;
            var c = Vector3.Clamp(sum / inside, Vector3.Zero, Vector3.One) * 255;
            pixels[y * size + x] = Color.FromArgb(
                (int)MathF.Round(255f * inside / (n * n)), (int)MathF.Round(c.X), (int)MathF.Round(c.Y), (int)MathF.Round(c.Z));
        }
    });

    var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
    for (var i = 0; i < pixels.Length; i++) bmp.SetPixel(i % size, i / size, pixels[i]);
    return bmp;
}

static byte[] ToDib(Bitmap bmp)
{
    int w = bmp.Width, h = bmp.Height;
    var maskStride = ((w + 31) / 32) * 4;
    using var ms = new MemoryStream();
    using var bw = new BinaryWriter(ms);
    bw.Write(40); bw.Write(w); bw.Write(h * 2);               // BITMAPINFOHEADER (altura = XOR + AND)
    bw.Write((short)1); bw.Write((short)32); bw.Write(0);
    bw.Write(w * h * 4 + maskStride * h); bw.Write(0); bw.Write(0); bw.Write(0); bw.Write(0);
    for (var y = h - 1; y >= 0; y--)
        for (var x = 0; x < w; x++)
        {
            var c = bmp.GetPixel(x, y);
            bw.Write(c.B); bw.Write(c.G); bw.Write(c.R); bw.Write(c.A);
        }
    for (var y = h - 1; y >= 0; y--)
    {
        var row = new byte[maskStride];
        for (var x = 0; x < w; x++)
            if (bmp.GetPixel(x, y).A == 0)
                row[x / 8] |= (byte)(0x80 >> (x % 8));
        bw.Write(row);
    }
    return ms.ToArray();
}

// ICO com imagens PNG (suportado desde o Windows Vista).
using (var ico = new BinaryWriter(File.Create(Path.Combine(outDir, "nodar.ico"))))
{
    ico.Write((short)0); ico.Write((short)1); ico.Write((short)pngs.Count);
    var offset = 6 + 16 * pngs.Count;
    foreach (var (size, data) in pngs)
    {
        ico.Write((byte)(size >= 256 ? 0 : size)); ico.Write((byte)(size >= 256 ? 0 : size));
        ico.Write((byte)0); ico.Write((byte)0); ico.Write((short)1); ico.Write((short)32);
        ico.Write(data.Length); ico.Write(offset);
        offset += data.Length;
    }
    foreach (var (_, data) in pngs) ico.Write(data);
}
Console.WriteLine($"ícone com {pngs.Count} tamanhos em {outDir}");

/// <summary>Desenho plano para tamanhos pequenos, numa grelha de 16 unidades.</summary>
static class Flat
{
    static readonly Vector3 Blue = new(0x63 / 255f, 0xD6 / 255f, 1f);
    static readonly Vector3 Violet = new(0xB0 / 255f, 0x7C / 255f, 1f);
    static readonly Vector3 Amber = new(1f, 0xB8 / 255f, 0x4D / 255f);

    public static Vector3 Shade(float u, float v, int size)
    {
        var p = new Vector2((u + 1) * 8, (1 - v) * 8);
        var drop = Vector2.Distance(p, new(11.1f, 4.9f));
        if (drop < 2.6f)
        {
            var t = Math.Clamp((p.X - 9 + p.Y - 2) / 10, 0, 1);
            return t < 0.5f ? Vector3.Lerp(Blue, Violet, t * 2) : Vector3.Lerp(Violet, Amber, t * 2 - 1);
        }
        if (drop < 3.4f) return Vector3.Zero; // folga entre a gota e o anel

        var r = Vector2.Distance(p, new(7.5f, 8.5f));
        var ring = MathF.Abs(r - 4.6f) < (size < 20 ? 0.8f : 0.875f);
        return ring || (size >= 20 && r < 1.5f) ? Vector3.One : Vector3.Zero;
    }
}

/// <summary>Metal líquido: um anel e duas esferas fundidos, traçados por raios e a refletir um estúdio imaginário.</summary>
sealed class Metal(int size)
{
    // Nos tamanhos médios o desenho engrossa e clareia, para não se perder.
    readonly float _weight = size <= 64 ? 1.14f : size <= 128 ? 1.06f : 1f;
    readonly float _lift = size <= 64 ? 0.55f : size <= 128 ? 0.25f : 0f;
    const float Zoom = 1.16f;

    /// <summary>Distância à superfície e quanto desse ponto pertence à gota (0 a 1).</summary>
    (float Distance, float Drop) Map(Vector3 p)
    {
        var o = p + new Vector3(0.045f, 0.045f, 0);
        var ringOffset = MathF.Abs(new Vector2(o.X, o.Y).Length() - 0.62f);
        var ring = new Vector2(ringOffset, o.Z).Length() - 0.135f * _weight;
        var network = MathF.Min(ring, o.Length() - 0.215f * _weight);
        var drop = (o - new Vector3(0.455f, 0.455f, 0.07f)).Length() - 0.275f * _weight;

        const float k = 0.2f; // quanto a gota se funde com o anel
        var h = MathF.Max(k - MathF.Abs(network - drop), 0) / k;
        return (MathF.Min(network, drop) - h * h * k * 0.25f, Smooth(-0.07f, 0.07f, network - drop));
    }

    public Vector3 Shade(float u, float v)
    {
        var p = new Vector3(u * Zoom, v * Zoom, 2);
        var hit = false;
        var drop = 0f;
        for (var i = 0; i < 90 && p.Z > -1; i++)
        {
            (var d, drop) = Map(p);
            if (d < 0.0006f) { hit = true; break; }
            p.Z -= d * 0.85f;
        }
        if (!hit) return Vector3.Zero;

        const float e = 0.0015f;
        float Slope(Vector3 axis) => Map(p + axis * e).Distance - Map(p - axis * e).Distance;
        var n = Vector3.Normalize(new(Slope(Vector3.UnitX), Slope(Vector3.UnitY), Slope(Vector3.UnitZ)));
        n = Vector3.Normalize(n + 0.10f * new Vector3(
            MathF.Sin(p.Y * 5 + 2 * MathF.Sin(p.X * 3)),
            MathF.Sin(p.X * 4.6f + 1.7f * MathF.Sin(p.Y * 3.4f) + 1), 0));

        var c = Studio(Vector3.Reflect(-Vector3.UnitZ, n));
        var light = Vector3.Dot(c, new(0.3f, 0.5f, 0.2f));
        var film = n.X * 0.42f + n.Y * 0.55f + 0.18f * MathF.Sin(p.X * 7 + p.Y * 5);
        var iridescent = Vector3.Lerp(Vector3.One, Spectrum(film * 0.72f + 0.52f), 0.74f) * (0.80f + light * 0.32f)
                         + new Vector3(0.16f * light * light);
        c = Vector3.Lerp(c, iridescent, drop);

        var rim = Smooth(0, 0.42f, n.Z);
        c = Vector3.Clamp(c * (rim + (1 - rim) * drop * 0.75f), Vector3.Zero, Vector3.One);
        return new(MathF.Pow(c.X, 0.88f), MathF.Pow(c.Y, 0.88f), MathF.Pow(c.Z, 0.88f));
    }

    Vector3 Studio(Vector3 d)
    {
        var w = d.Y + 0.16f * MathF.Sin(d.X * 3.1f + 1.3f) + 0.07f * MathF.Sin(d.X * 7 + d.Z * 4);
        var s = Smooth(0.02f, 0.10f, w) * (1 - 0.58f * Smooth(0.12f, 0.75f, w));
        s += 0.95f * Smooth(0.70f, 0.80f, w) * (1 - Smooth(0.93f, 0.99f, w));
        s += 0.50f * (1 - Smooth(-0.62f, -0.18f, w)) * Smooth(-1, -0.55f, w);
        s += 0.55f * Smooth(0.72f, 0.86f, d.X + 0.2f * d.Y);
        return s * (1 - _lift * 0.35f) * new Vector3(0.97f, 0.985f, 1) + new Vector3(0.03f + _lift * 0.42f);
    }

    static Vector3 Spectrum(float x)
    {
        static float Wave(float a) => 0.5f + 0.5f * MathF.Cos(MathF.Tau * a);
        return new(Wave(x), Wave(x + 0.17f), Wave(x + 0.40f));
    }

    static float Smooth(float a, float b, float x)
    {
        var t = Math.Clamp((x - a) / (b - a), 0, 1);
        return t * t * (3 - 2 * t);
    }
}
