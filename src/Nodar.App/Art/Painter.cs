using System.Numerics;
using System.Runtime.InteropServices;
using SkiaSharp;
using static System.MathF;

namespace Nodar.App.Art;

/// <summary>
/// Os desenhos feitos pelo processador: as impressões digitais, sempre, e o chão da rede quando não há placa gráfica
/// (máquina virtual, ambiente de trabalho remoto). O Skia que vem com o Avalonia fecha a app se tentar correr um
/// shader próprio no processador, por isso o chão está aqui outra vez, com as mesmas contas de <see cref="Shaders"/>.
/// </summary>
internal static class Painter
{
    private static readonly Vector3 Phase = new(0, 0.17f, 0.40f);

    private static Vector3 Spectrum(float x) =>
        new(0.5f + 0.5f * Cos(6.2832f * (x + Phase.X)), 0.5f + 0.5f * Cos(6.2832f * (x + Phase.Y)), 0.5f + 0.5f * Cos(6.2832f * (x + Phase.Z)));

    private static float Clamp01(float x) => Math.Clamp(x, 0, 1);

    private static float Smooth(float a, float b, float x)
    {
        var t = Clamp01((x - a) / (b - a));
        return t * t * (3 - 2 * t);
    }

    private static uint Pack(Vector3 color, float alpha)
    {
        static uint Byte(float v) => (uint)(Clamp01(v) * 255 + 0.5f);
        return Byte(alpha) << 24 | Byte(color.X) << 16 | Byte(color.Y) << 8 | Byte(color.Z);
    }

    private static SKImage Image(int width, int height, uint[] pixels) => SKImage.FromPixelCopy(
        new SKImageInfo(width, height, SKColorType.Bgra8888, SKAlphaType.Premul), MemoryMarshal.AsBytes(pixels.AsSpan()).ToArray());

    /// <param name="scale">Píxeis por unidade de ecrã.</param>
    /// <param name="uniforms">Os valores que o shader do chão recebe.</param>
    public static SKImage Floor(int width, int height, float scale, IReadOnlyDictionary<string, float[]> uniforms)
    {
        float[] size = uniforms["R"], camera = uniforms["C"], shift = uniforms["V"], sources = uniforms["S"];
        float time = uniforms["T"][0], wave = uniforms["W"][0];
        var dark = uniforms["D"][0] > 0.5f;
        var background = new Vector3(uniforms["B"]);
        var count = sources.Length / 4;
        while (count > 1 && sources[(count - 1) * 4 + 2] <= 0)
            count--;

        float Height(float x, float z)
        {
            var h = 0.10f * Sin(x * 0.42f + z * 0.31f + time * 0.25f) + 0.07f * Sin(z * 0.62f - x * 0.33f - time * 0.2f);
            var d = Sqrt((x - sources[0]) * (x - sources[0]) + (z - sources[1]) * (z - sources[1]));
            h += sources[2] * 0.052f * Sin(d * 6.6f - time * 2.6f) * Exp(-d * 0.17f) * Smooth(0.9f, 1.8f, d);
            for (var i = 1; i < count; i++)
            {
                float dx = x - sources[i * 4], dz = z - sources[i * 4 + 1];
                var e = Sqrt(dx * dx + dz * dz);
                if (e < 6) // mais longe já não se nota
                    h += sources[i * 4 + 2] * 0.020f * Sin(e * 10 - time * 2.2f) * Exp(-e * 1.05f) * Smooth(0.3f, 0.8f, e);
            }
            if (wave >= 0)
                h += 0.17f * Exp(-(d - wave) * (d - wave) * 2.6f) * Cos((d - wave) * 4);
            return h;
        }

        var eye = new Vector3(0, camera[0], camera[1]);
        var forward = Vector3.Normalize(new Vector3(0, camera[2], 0) - eye);
        var up = new Vector3(0, -forward.Z, forward.Y);
        Vector2 light = Vector2.Normalize(new Vector2(0.45f, 0.9f)), light2 = Vector2.Normalize(new Vector2(-0.85f, 0.5f));
        var pixels = new uint[width * height];

        Parallel.For(0, height, row =>
        {
            for (var column = 0; column < width; column++)
            {
                float px = (column + 0.5f) / scale, py = (row + 0.5f) / scale;
                float nx = 2 * (px - shift[0] * size[0]) / size[0] - 1, ny = 1 - 2 * (py - shift[1] * size[1]) / size[1];
                var ray = forward + Vector3.UnitX * (nx * camera[3] * size[0] / size[1]) + up * (ny * camera[3]);
                if (ray.Y > -0.01f)
                {
                    pixels[row * width + column] = Pack(background, 1);
                    continue;
                }
                var hit = eye + ray * (-eye.Y / ray.Y);
                const float step = 0.02f;
                var h = Height(hit.X, hit.Z);
                var g = new Vector2(Height(hit.X + step, hit.Z) - h, Height(hit.X, hit.Z + step) - h) / step;
                var r = Sqrt((hit.X - sources[0]) * (hit.X - sources[0]) + (hit.Z - sources[1]) * (hit.Z - sources[1]));
                g *= Smooth(17, 5, r);
                float l = Vector2.Dot(g, light) * 3.4f, l2 = Vector2.Dot(g, light2) * 3;
                l /= 1 + Abs(l) * 0.5f;
                var a = Pow(Clamp01(0.5f + l * 0.6f), 6);
                var slope = g.Length();

                Vector3 metal;
                if (dark)
                    metal = new Vector3(0.010f) + new Vector3(0.80f, 0.84f, 0.90f)
                        * ((Pow(Clamp01(0.5f + l * 0.75f), 4) * 1.9f + Pow(Clamp01(0.5f + l2 * 0.7f), 5) * 0.9f) * Smooth(0, 0.16f, slope));
                else
                    metal = Vector3.Lerp(new Vector3(0.80f, 0.815f, 0.83f) + new Vector3(l * 0.33f + a * 0.28f),
                        new Vector3(0.36f, 0.38f, 0.41f), Clamp01(-l - 0.45f) * 0.9f);

                var c = 0f;
                for (var i = 0; i < count; i++)
                {
                    float dx = hit.X - sources[i * 4], dz = hit.Z - sources[i * 4 + 1];
                    c += sources[i * 4 + 3] * Exp(-(dx * dx + dz * dz) * 0.11f) * 1.5f;
                }
                if (c > 0.002f)
                {
                    var hue = Spectrum(h * 3.6f + l * 0.45f + r * 0.035f + 0.12f);
                    var colored = dark
                        ? hue * (0.05f + 1.2f * Smooth(0.05f, 0.7f, slope)) + new Vector3(a * 0.7f)
                        : Vector3.Lerp(new Vector3(0.95f), hue, 0.80f) + new Vector3(a * 0.3f - 0.12f * Max(-l, 0));
                    metal = Vector3.Lerp(metal, colored, Clamp01(c));
                }
                metal = Vector3.Lerp(metal, background, dark ? 0.28f : 0.2f);
                metal = Vector3.Lerp(metal, background, Smooth(7.5f, 15, r));
                var noise = Sin(column * 12.98f + row * 78.23f) * 43758.5f;
                pixels[row * width + column] = Pack(metal + new Vector3((noise - Floor(noise) - 0.5f) * 0.02f), 1);
            }
        });
        return Image(width, height, pixels);

        static float Floor(float x) => MathF.Floor(x);
    }

    /// <summary>Os números de que sai uma impressão digital (os mesmos do site, <c>figure.ts</c>).</summary>
    public readonly record struct Figure(float K, float A, float B, float C, float D, float P, float Q, float M);

    public static SKImage Fingerprint(int size, Figure f, bool dark, bool colored)
    {
        var pixels = new uint[size * size];
        for (var row = 0; row < size; row++)
        for (var column = 0; column < size; column++)
        {
            float x = ((column + 0.5f) / size * 2 - 1) * 1.03f, y = (1 - (row + 0.5f) / size * 2) * 1.03f;
            float r = Sqrt(x * x + y * y), t = Atan2(y, x), z = Smooth(0.02f, 0.34f, r);
            var v = Cos(f.A * r - f.P) + z * f.B * Cos(f.K * t) * Sin(f.C * r) + z * f.M * Cos(2 * f.K * t + f.Q) * Cos(f.D * r);
            var alpha = Smooth(0.36f, 0.62f, Exp(-v * v * 1.5f)) * Smooth(1, 1 - Max(0.02f, 2.5f / size), r);
            var ink = new Vector3(dark ? 1 : 0.02f);
            if (colored)
            {
                var hue = Spectrum(x * 0.45f + y * 0.4f + 0.1f);
                ink = dark ? hue * 0.75f + new Vector3(0.25f) : hue * 0.8f;
            }
            pixels[row * size + column] = Pack(ink * alpha, alpha);
        }
        return Image(size, size, pixels);
    }
}
