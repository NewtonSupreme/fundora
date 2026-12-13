import { useEffect, useState } from "react";
import { QrCode } from "./icons";
import { tt } from "../i18n";

export function QrTile({ value, label }: { value: string; label: string }) {
  const [image, setImage] = useState<{ value: string; src: string }>();
  const [failedValue, setFailedValue] = useState("");
  useEffect(() => {
    if (!value) return;
    let active = true;
    void import("qrcode").then(({ default: QRCode }) => QRCode.toDataURL(value, {
      width: 360, margin: 4, errorCorrectionLevel: "M", color: { dark: "#0e1311", light: "#ffffff" },
    })).then((src) => { if (active) setImage({ value, src }); })
      .catch(() => { if (active) setFailedValue(value); });
    return () => { active = false; };
  }, [value]);
  return (
    <div className="mx-auto grid aspect-square w-full max-w-56 place-items-center overflow-hidden rounded-2xl bg-white text-center text-slate ring-1 ring-mist">
      {image?.value === value && value
        ? <img src={image.src} alt={label} width={360} height={360} className="h-full w-full" />
        : <div className="grid justify-items-center gap-2 px-4 text-xs"><QrCode size={34} aria-hidden />
          {value && <span role="status">{failedValue === value ? tt("Usa el enlace o copia la dirección.") : tt("Generando QR…")}</span>}
        </div>}
    </div>
  );
}
