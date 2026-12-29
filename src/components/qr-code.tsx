import QRCode from "qrcode";

type QrCodeProps = {
  value: string;
  /** Testo per chi usa un lettore di schermo. */
  label: string;
  className?: string;
};

/**
 * Codice QR disegnato in SVG con i colori del tema (moduli nel colore del testo, sfondo
 * della card): la libreria calcola solo la matrice.
 */
export function QrCode({ value, label, className }: QrCodeProps) {
  const { modules } = QRCode.create(value, { errorCorrectionLevel: "M" });
  const size = modules.size;
  const margin = 2;
  let path = "";
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (modules.get(row, col)) path += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  const box = size + margin * 2;
  return (
    <svg
      role="img"
      aria-label={label}
      viewBox={`0 0 ${box} ${box}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={box} height={box} className="fill-card" />
      <path d={path} className="fill-foreground" />
    </svg>
  );
}
