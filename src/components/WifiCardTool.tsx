import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  Printer,
  ShieldCheck,
  Wifi,
} from "lucide-react";
import {
  buildWifiPayload,
  triggerFileDownload,
  type WifiEncryption,
} from "../lib/qr-utils";

const CARD_THEMES = [
  { id: "cobalt", label: "Cobalt", bg: "#2563EB" },
  { id: "slate", label: "Slate", bg: "#0F172A" },
  { id: "emerald", label: "Emerald", bg: "#047857" },
  { id: "amber", label: "Amber", bg: "#B45309" },
] as const;

export function WifiCardTool() {
  const [cardTitle, setCardTitle] = useState("Guest Wi-Fi");
  const [ssid, setSsid] = useState("HomeGuest-5G");
  const [password, setPassword] = useState("coffee-books-2026");
  const [encryption, setEncryption] = useState<WifiEncryption>("WPA");
  const [hidden, setHidden] = useState(false);
  const [showPasswordInput, setShowPasswordInput] = useState(false);
  const [printPasswordOnCard, setPrintPasswordOnCard] = useState(true);
  const [themeId, setThemeId] = useState<(typeof CARD_THEMES)[number]["id"]>("cobalt");
  const [svgMarkup, setSvgMarkup] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const activeTheme =
    CARD_THEMES.find((t) => t.id === themeId) ?? CARD_THEMES[0];

  const payload = useMemo(
    () => buildWifiPayload({ ssid, password, encryption, hidden }),
    [ssid, password, encryption, hidden]
  );

  const hasSsid = ssid.trim().length > 0;

  useEffect(() => {
    let cancelled = false;
    if (!hasSsid) {
      setSvgMarkup("");
      return;
    }

    QRCode.toString(payload, {
      type: "svg",
      errorCorrectionLevel: "M",
      margin: 1,
      color: { dark: "#111827", light: "#FFFFFF" },
    })
      .then((svg) => {
        if (!cancelled) setSvgMarkup(svg);
      })
      .catch(() => {
        if (!cancelled) setSvgMarkup("");
      });

    return () => {
      cancelled = true;
    };
  }, [payload, hasSsid]);

  function announce(msg: string) {
    setStatusMessage(msg);
    window.setTimeout(() => setStatusMessage(""), 2500);
  }

  async function handleCopyPayload() {
    if (!hasSsid) return;
    try {
      await navigator.clipboard.writeText(payload);
      announce("Wi-Fi QR string copied.");
    } catch {
      announce("Could not access clipboard.");
    }
  }

  function handleDownloadSvg() {
    if (!svgMarkup) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const safeName = (ssid.trim() || "wifi").replace(/[^a-z0-9-_]+/gi, "-");
    triggerFileDownload(blob, `${safeName}-wifi-qr.svg`);
    announce("Downloaded QR SVG.");
  }

  async function handleDownloadCardPng() {
    if (!hasSsid) return;
    const width = 900;
    const height = 1120;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Card background
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);

    // Top banner
    ctx.fillStyle = activeTheme.bg;
    ctx.fillRect(0, 0, width, 170);

    ctx.fillStyle = "#FFFFFF";
    ctx.font = "700 44px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText(cardTitle.trim() || "Guest Wi-Fi", 56, 92);

    ctx.fillStyle = "rgba(255,255,255,0.85)";
    ctx.font = "500 24px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
    ctx.fillText("Point your phone camera at the code to connect", 56, 134);

    // Render crisp QR code onto an offscreen canvas
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, payload, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: "M",
      color: { dark: "#111827", light: "#FFFFFF" },
    });

    const qrX = (width - 520) / 2;
    const qrY = 230;
    ctx.strokeStyle = "#E5E7EB";
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX - 18, qrY - 18, 556, 556);
    ctx.drawImage(qrCanvas, qrX, qrY);

    // Credentials box
    const boxY = 850;
    ctx.fillStyle = "#F8FAFC";
    ctx.fillRect(56, boxY, width - 112, 185);
    ctx.strokeStyle = "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.strokeRect(56, boxY, width - 112, 185);

    ctx.fillStyle = "#64748B";
    ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("NETWORK", 92, boxY + 52);

    ctx.fillStyle = "#0F172A";
    ctx.font = "700 32px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(ssid.trim(), 92, boxY + 96, width - 184);

    if (encryption !== "nopass" && printPasswordOnCard) {
      ctx.fillStyle = "#64748B";
      ctx.font = "700 20px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText("PASSWORD", 92, boxY + 138);
      ctx.fillStyle = "#0F172A";
      ctx.font = "600 26px ui-monospace, SFMono-Regular, Menlo, monospace";
      ctx.fillText(password || "(none)", 240, boxY + 138, width - 310);
    } else if (encryption === "nopass") {
      ctx.fillStyle = "#64748B";
      ctx.font = "600 22px -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif";
      ctx.fillText("Open network (no password required)", 92, boxY + 144);
    }

    // Subtle footer
    ctx.fillStyle = "#94A3B8";
    ctx.font = "500 20px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText("Generated locally · jwforge.com", 56, height - 34);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const safeName = (ssid.trim() || "wifi").replace(/[^a-z0-9-_]+/gi, "-");
      triggerFileDownload(blob, `${safeName}-wifi-card.png`);
      announce("Downloaded printable PNG card.");
    }, "image/png");
  }

  return (
    <div className="tool-grid">
      {/* Controls Panel */}
      <section className="bento-card no-print" aria-label="Wi-Fi network settings">
        <div className="field-stack">
          <div className="field-group">
            <label htmlFor="wifi-title" className="field-label">
              Card Title
            </label>
            <input
              id="wifi-title"
              type="text"
              className="input"
              value={cardTitle}
              onChange={(e) => setCardTitle(e.target.value)}
              placeholder="Guest Wi-Fi"
            />
          </div>

          <div className="field-group">
            <label htmlFor="wifi-ssid" className="field-label">
              Network Name (SSID)
            </label>
            <input
              id="wifi-ssid"
              type="text"
              className="input"
              value={ssid}
              onChange={(e) => setSsid(e.target.value)}
              placeholder="MyHomeWiFi"
              required
            />
          </div>

          <div className="field-row-2">
            <div className="field-group">
              <label htmlFor="wifi-security" className="field-label">
                Security
              </label>
              <select
                id="wifi-security"
                className="select"
                value={encryption}
                onChange={(e) => setEncryption(e.target.value as WifiEncryption)}
              >
                <option value="WPA">WPA / WPA2 / WPA3</option>
                <option value="WEP">WEP (Legacy)</option>
                <option value="nopass">Open (No password)</option>
              </select>
            </div>

            {encryption !== "nopass" && (
              <div className="field-group">
                <label htmlFor="wifi-password" className="field-label">
                  Password
                </label>
                <div className="input-with-btn">
                  <input
                    id="wifi-password"
                    type={showPasswordInput ? "text" : "password"}
                    className="input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter network password"
                    autoComplete="off"
                  />
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowPasswordInput((prev) => !prev)}
                    aria-label={showPasswordInput ? "Hide password" : "Show password"}
                    aria-pressed={showPasswordInput}
                  >
                    {showPasswordInput ? (
                      <EyeOff size={16} aria-hidden="true" />
                    ) : (
                      <Eye size={16} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            )}
          </div>

          <div className="field-group">
            <span className="field-label">Card Accent</span>
            <div className="swatch-row" role="group" aria-label="Card accent color">
              {CARD_THEMES.map((theme) => (
                <button
                  key={theme.id}
                  type="button"
                  className="swatch-btn"
                  aria-pressed={themeId === theme.id}
                  onClick={() => setThemeId(theme.id)}
                >
                  <span
                    className="swatch-dot"
                    style={{ backgroundColor: theme.bg }}
                    aria-hidden="true"
                  />
                  <span>{theme.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="field-row-2">
            <label className="checkbox-row">
              <input
                type="checkbox"
                checked={hidden}
                onChange={(e) => setHidden(e.target.checked)}
              />
              <span>Hidden SSID</span>
            </label>

            {encryption !== "nopass" && (
              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={printPasswordOnCard}
                  onChange={(e) => setPrintPasswordOnCard(e.target.checked)}
                />
                <span>Show password on card</span>
              </label>
            )}
          </div>

          <div className="status-banner status-banner-ok">
            <ShieldCheck
              size={15}
              style={{ display: "inline", verticalAlign: "-2px", marginInlineEnd: "0.4rem" }}
              aria-hidden="true"
            />
            Your SSID and password stay 100% on this device. Nothing is sent over the network.
          </div>
        </div>
      </section>

      {/* Printable Preview & Actions */}
      <section className="field-stack" aria-label="Printable Wi-Fi card preview">
        <div className="wifi-card-sheet wifi-print-target">
          <div
            className="wifi-card-banner"
            style={{ backgroundColor: activeTheme.bg }}
          >
            <div>
              <div style={{ fontSize: "1.25rem", fontWeight: 700, letterSpacing: "-0.02em" }}>
                {cardTitle.trim() || "Guest Wi-Fi"}
              </div>
              <div style={{ fontSize: "0.8125rem", opacity: 0.9 }}>
                Scan with your phone camera to join
              </div>
            </div>
            <Wifi size={26} aria-hidden="true" />
          </div>

          <div className="wifi-card-body">
            <div className="qr-frame">
              {hasSsid && svgMarkup ? (
                <div
                  role="img"
                  aria-label={`Wi-Fi QR code for network ${ssid.trim()}`}
                  style={{ inlineSize: "100%", blockSize: "100%" }}
                  dangerouslySetInnerHTML={{ __html: svgMarkup }}
                />
              ) : (
                <p className="field-hint">Enter a network name to generate a QR code.</p>
              )}
            </div>

            <div className="wifi-creds">
              <div className="cred-box">
                <div className="cred-label">Network</div>
                <div className="cred-value">{ssid.trim() || "—"}</div>
              </div>
              <div className="cred-box">
                <div className="cred-label">Password</div>
                <div className="cred-value">
                  {encryption === "nopass"
                    ? "Open network"
                    : printPasswordOnCard
                    ? password || "—"
                    : "Scan QR to join"}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="bento-card no-print" style={{ padding: "1rem" }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => window.print()}
              disabled={!hasSsid}
            >
              <Printer size={16} aria-hidden="true" />
              <span>Print Card</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleDownloadCardPng}
              disabled={!hasSsid}
            >
              <Download size={16} aria-hidden="true" />
              <span>Save Card PNG</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleDownloadSvg}
              disabled={!hasSsid}
            >
              <Download size={16} aria-hidden="true" />
              <span>QR SVG</span>
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={handleCopyPayload}
              disabled={!hasSsid}
            >
              {statusMessage.includes("copied") ? (
                <Check size={16} aria-hidden="true" />
              ) : (
                <Copy size={16} aria-hidden="true" />
              )}
              <span>Copy String</span>
            </button>
          </div>
          <p className="field-hint" aria-live="polite" style={{ margin: 0 }}>
            {statusMessage || "Tip: Use Print Card for a clean, chrome-free printout."}
          </p>
        </div>
      </section>
    </div>
  );
}
