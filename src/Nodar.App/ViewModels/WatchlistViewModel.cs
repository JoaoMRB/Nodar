using System.Collections.ObjectModel;
using CommunityToolkit.Mvvm.ComponentModel;
using Nodar.Core.Models;
using Nodar.Core.Monitoring;

namespace Nodar.App.ViewModels;

/// <summary>Vista de Monitorizados: os dispositivos de que o utilizador quer saber quando entram ou saem.</summary>
public sealed partial class WatchlistViewModel(DeviceTracker tracker) : ObservableObject
{
    public ObservableCollection<WatchItemViewModel> Items { get; } = [];

    [ObservableProperty] private bool _hasItems;

    /// <param name="known">Todos os aparelhos já vistos (para o nome e a imagem).</param>
    /// <param name="online">Os dispositivos do último scan (vazio antes do primeiro scan).</param>
    public void Update(IReadOnlyList<DeviceInfo> online, IReadOnlyList<DeviceItemViewModel> known)
    {
        Items.Clear();
        foreach (var w in tracker.Watchlist)
        {
            var key = tracker.Key(w.MacAddress, w.IpAddress);
            var isOnline = online.Any(d => tracker.Key(d) == key);
            Items.Add(new WatchItemViewModel(w, isOnline, tracker.Save, known.FirstOrDefault(d => d.Key == key)));
        }
        HasItems = Items.Count > 0;
    }
}
