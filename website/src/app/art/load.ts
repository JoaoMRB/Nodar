/**
 * O 3D (three.js) só é descarregado depois de a página abrir. A letra tem de estar pronta antes,
 * porque o ecrã do portátil é desenhado com ela.
 */
let loading: Promise<Art> | undefined;

type Art = typeof import('./stage') & typeof import('./portrait');

export function loadArt(): Promise<Art> {
  return (loading ??= Promise.all([
    import('./stage'),
    import('./portrait'),
    document.fonts.load('600 40px "Mona Sans Variable"').catch(() => []),
  ]).then(([stage, portrait]) => ({ ...stage, ...portrait })));
}
