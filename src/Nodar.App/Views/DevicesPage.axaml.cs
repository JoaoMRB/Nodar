using Avalonia.Controls;
using Avalonia.Interactivity;

namespace Nodar.App.Views;

/// <summary>A lista dos aparelhos, a rede desenhada e os detalhes do escolhido.</summary>
public partial class DevicesPage : UserControl
{
    public DevicesPage() => InitializeComponent();

    private void OnTypeChosen(object? sender, RoutedEventArgs e) => TypeButton.Flyout?.Hide();
}
