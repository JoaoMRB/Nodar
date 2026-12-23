using Avalonia;
using Avalonia.Media;
using Avalonia.Platform;
using Avalonia.Rendering.SceneGraph;
using Avalonia.Skia;
using Nodar.Core;
using SkiaSharp;

namespace Nodar.App.Art;

/// <summary>
/// O chão da rede, o mesmo do site (<c>website/src/app/art</c>), escrito em SkSL para correr na placa gráfica
/// através do Skia. Sem placa gráfica é feito em <see cref="Painter"/>.
/// </summary>
internal static class Shaders
{
    // Esta versão do Skia não tem step nem smoothstep.
    private const string Spectrum = "float smooth3(float a,float b,float x){float t=clamp((x-a)/(b-a),0.,1.);return t*t*(3.-2.*t);}float3 spectrum(float x){return .5+.5*cos(6.2832*(x+float3(0.,.17,.40)));}";

    /// <summary>
    /// O chão de metal líquido, visto em perspetiva. <c>S</c>: o que mexe no chão (posição x e z, força, cor); o
    /// primeiro é o router, de onde saem as ondas. <c>W</c>: raio da onda da análise, ou negativo.
    /// </summary>
    public const string FloorSource = Spectrum + """
        uniform float2 R; uniform float4 C; uniform float4 V; uniform float T; uniform float D; uniform float W; uniform float3 B; uniform float4 S[8];
        float H(float2 p){
          float h=.10*sin(p.x*.42+p.y*.31+T*.25)+.07*sin(p.y*.62-p.x*.33-T*.2);
          float d=length(p-S[0].xy);
          h+=S[0].z*.052*sin(d*6.6-T*2.6)*exp(-d*.17)*smooth3(.9,1.8,d);
          for(int i=1;i<8;i++){float4 s=S[i];float e=length(p-s.xy);h+=s.z*.020*sin(e*10.-T*2.2)*exp(-e*1.05)*smooth3(.3,.8,e);}
          float q=d-W;
          h+=(W<0.?0.:1.)*.17*exp(-q*q*2.6)*cos(q*4.);
          return h;
        }
        half4 main(float2 at){
          float2 n=float2(2.*(at.x-V.x*R.x)/R.x-1.,1.-2.*(at.y-V.y*R.y)/R.y);
          float3 o=float3(0.,C.x,C.y);
          float3 f=normalize(float3(0.,C.z,0.)-o);
          float3 u=float3(0.,-f.z,f.y);
          float3 dir=f+float3(1.,0.,0.)*n.x*C.w*R.x/R.y+u*n.y*C.w;
          if(dir.y>-.01) return half4(half3(B),1.);
          float2 w=(o+dir*(-o.y/dir.y)).xz;
          float e=.02;float h=H(w);
          float2 g=float2(H(w+float2(e,0.))-h,H(w+float2(0.,e))-h)/e;
          float r=length(w-S[0].xy);g*=smooth3(17.,5.,r);
          float l=dot(g,normalize(float2(.45,.9)))*3.4;float l2=dot(g,normalize(float2(-.85,.5)))*3.;l=l/(1.+abs(l)*.5);
          float a=pow(clamp(.5+l*.6,0.,1.),6.);
          float3 lite=float3(.80,.815,.83)+l*.33+a*.28;lite=mix(lite,float3(.36,.38,.41),clamp(-l-.45,0.,1.)*.9);
          float3 deep=float3(.010)+float3(.80,.84,.90)*(pow(clamp(.5+l*.75,0.,1.),4.)*1.9+pow(clamp(.5+l2*.7,0.,1.),5.)*.9)*smooth3(.0,.16,length(g));
          float c=0.;
          for(int i=0;i<8;i++){float4 s=S[i];float2 q=w-s.xy;c+=s.w*exp(-dot(q,q)*.11)*1.5;}
          float3 sp=spectrum(h*3.6+l*.45+r*.035+.12);
          float3 cl=mix(mix(float3(.95),sp,.80)+a*.3-.12*max(-l,0.),sp*(.05+1.2*smooth3(.05,.7,length(g)))+a*.7,D);
          float3 m=mix(mix(lite,deep,D),cl,clamp(c,0.,1.));
          m=mix(m,B,mix(.2,.28,D));
          m=mix(m,B,smooth3(7.5,15.,r));
          float z=fract(sin(dot(at,float2(12.98,78.23)))*43758.5);
          return half4(half3(clamp(m+(z-.5)*.02,0.,1.)),1.);
        }
        """;

    public static readonly Lazy<SKRuntimeEffect?> Floor = Compile(FloorSource);

    private static Lazy<SKRuntimeEffect?> Compile(string source) => new(() =>
    {
        var effect = SKRuntimeEffect.Create(source, out var errors);
        if (effect == null)
            NodarLog.Swallow(new InvalidOperationException(errors), "Compilar um desenho");
        return effect;
    });
}

/// <summary>O chão, pintado pela placa gráfica ou, sem ela, uma vez pelo processador.</summary>
internal sealed class FloorOperation(Rect bounds, Dictionary<string, float[]> uniforms) : ICustomDrawOperation
{
    private SKImage? _still;

    /// <summary>O Skia está a desenhar sem placa gráfica: não vale a pena animar.</summary>
    public static volatile bool IsSoftware;

    public Rect Bounds => bounds;
    public bool HitTest(Point p) => false;
    public bool Equals(ICustomDrawOperation? other) => ReferenceEquals(this, other);
    public void Dispose() => _still?.Dispose();

    public void Render(ImmediateDrawingContext context)
    {
        if (context.TryGetFeature<ISkiaSharpApiLeaseFeature>() is not { } feature)
            return;
        using var lease = feature.Lease();
        IsSoftware = lease.GrContext == null;
        var area = new SKRect(0, 0, (float)bounds.Width, (float)bounds.Height);

        if (!IsSoftware && Shaders.Floor.Value is { } program)
        {
            var values = new SKRuntimeEffectUniforms(program);
            foreach (var (name, value) in uniforms)
                values[name] = value;
            using var shader = program.ToShader(true, values);
            using var paint = new SKPaint { Shader = shader };
            lease.SkCanvas.DrawRect(area, paint);
            return;
        }

        _still ??= Painter.Floor(Math.Max(1, (int)area.Width), Math.Max(1, (int)area.Height), 1, uniforms);
        using var smooth = new SKPaint { FilterQuality = SKFilterQuality.High };
        lease.SkCanvas.DrawImage(_still, area, smooth);
    }
}
