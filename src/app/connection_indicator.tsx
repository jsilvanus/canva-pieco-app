import { useState } from "react";
import { useIntl } from "react-intl";
import { Button, Text } from "@canva/app-ui-kit";
import { BUILD_VERSION } from "../build-version.mjs";
import type { Account } from "../services/auth.mjs";
import type { ConnectionItem } from "../services/connection-status.mjs";

type Props = {
  connections: ConnectionItem[];
  placement: "top-right" | "bottom-left";
  account: Account;
  signingIn?: boolean;
  signInLabel?: string;
  buildVersion?: number | string;
  onSignIn: () => void;
  onSignOut: () => void;
};

function ConnectorSymbol({ item }: { item: ConnectionItem }) {
  const common = {
    width: 13,
    height: 13,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (item.key) {
    case "pi":
      return (
        <svg {...common}>
          <rect x="2" y="3" width="20" height="14" rx="2" />
          <path d="M8 21h8M12 17v4" />
        </svg>
      );
    case "screens":
      return (
        <svg {...common}>
          <rect x="2" y="6" width="20" height="14" rx="2" />
          <path d="M17 2l-5 4-5-4" />
        </svg>
      );
    case "views":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="M2 12h20M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
    case "print":
      return (
        <svg {...common}>
          <path d="M6 9V2h12v7" />
          <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
          <rect x="6" y="14" width="12" height="8" />
        </svg>
      );
    case "events":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      );
    case "anno":
      return (
        <svg {...common}>
          <path d="M12 2v6M9 5h6M6 21V11l6-3 6 3v10" />
          <path d="M10 21v-5h4v5" />
        </svg>
      );
    case "valopankki":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <path d="M21 15l-5-5L5 21" />
        </svg>
      );
    default:
      return <span>{item.symbol}</span>;
  }
}

/**
 * Compact connector indicator + inline Tunnus login button.
 * - 0 connected services -> small red circle
 * - 1+ connected services -> green rounded rectangle with symbol + count for each connected service
 * - Hover/focus -> popover showing all possible connections + signed-in username
 */
export function ConnectionIndicator({
  connections,
  placement,
  account,
  signingIn = false,
  signInLabel,
  buildVersion = BUILD_VERSION,
  onSignIn,
  onSignOut,
}: Props) {
  const intl = useIntl();
  const [hovered, setHovered] = useState(false);

  const connectedItems = connections.filter((c) => c.connected && c.count > 0);
  const hasAny = connectedItems.length > 0;

  const loginButton =
    account.state === "off" ? null : account.state === "signed-out" ? (
      <Button variant="secondary" size="small" onClick={onSignIn} loading={signingIn} disabled={signingIn}>
        {signInLabel || intl.formatMessage({ defaultMessage: "Tunnus", description: "Compact Tunnus login button" })}
      </Button>
    ) : (
      <div style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
        {account.name && (
          <Text size="small" tone="secondary">
            {account.name}
          </Text>
        )}
        <Button variant="tertiary" size="small" onClick={onSignOut}>
          {intl.formatMessage({ defaultMessage: "Sign out", description: "Sign out button next to connector" })}
        </Button>
      </div>
    );

  const popoverStyle: React.CSSProperties = {
    position: "absolute",
    zIndex: 1000,
    minWidth: "220px",
    maxWidth: "280px",
    background: "#1f2937",
    color: "#ffffff",
    borderRadius: "8px",
    padding: "10px 12px",
    boxShadow: "0 8px 20px rgba(0, 0, 0, 0.28)",
    fontSize: "12px",
    lineHeight: 1.45,
    ...(placement === "top-right"
      ? { top: "calc(100% + 6px)", right: 0 }
      : { bottom: "calc(100% + 6px)", left: 0 }),
  };

  return (
    <div
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: placement === "top-right" ? "flex-end" : "flex-start",
        gap: "6px",
        flexWrap: "wrap",
      }}
    >
      {placement === "top-right" && loginButton}

      <div
        style={{ position: "relative", display: "inline-flex", alignItems: "center" }}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocus={() => setHovered(true)}
        onBlur={() => setHovered(false)}
      >
        <div
          role="button"
          tabIndex={0}
          aria-label={intl.formatMessage({ defaultMessage: "Service connections", description: "Aria label for connection indicator" })}
          style={
            hasAny
              ? {
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  background: "#16a34a",
                  color: "#ffffff",
                  borderRadius: "8px",
                  padding: "4px 8px",
                  fontSize: "11px",
                  fontWeight: 600,
                  cursor: "pointer",
                  lineHeight: 1.2,
                }
              : {
                  width: "14px",
                  height: "14px",
                  borderRadius: "50%",
                  background: "#dc2626",
                  border: "2px solid #fee2e2",
                  cursor: "pointer",
                }
          }
        >
          {hasAny
            ? connectedItems.map((item) => (
                <span key={item.key} style={{ display: "inline-flex", alignItems: "center", gap: "3px" }}>
                  <ConnectorSymbol item={item} />
                  <span>{item.count}</span>
                </span>
              ))
            : null}
        </div>

        {hovered && (
          <div role="tooltip" style={popoverStyle}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                fontWeight: 700,
                marginBottom: "6px",
                borderBottom: "1px solid rgba(255,255,255,0.16)",
                paddingBottom: "4px",
              }}
            >
              <span>
                {account.state !== "off" && account.state !== "signed-out"
                  ? intl.formatMessage(
                      { defaultMessage: "User: {name}", description: "Signed in user shown in connector tooltip" },
                      { name: account.name || intl.formatMessage({ defaultMessage: "Signed in", description: "Fallback user name" }) },
                    )
                  : intl.formatMessage({ defaultMessage: "Not signed in", description: "Shown in connector tooltip when signed out" })}
              </span>
              <span style={{ fontWeight: 500, fontSize: "11px", color: "#9ca3af" }}>
                {intl.formatMessage({ defaultMessage: "Build v{version}", description: "Build version in connector tooltip" }, { version: buildVersion })}
              </span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
              {connections.map((item) => (
                <div key={item.key} style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "6px", opacity: item.connected ? 1 : 0.65 }}>
                      <span
                        style={{
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          background: item.connected ? "#22c55e" : "#ef4444",
                          display: "inline-block",
                          flexShrink: 0,
                        }}
                      />
                      <ConnectorSymbol item={item} />
                      <span>{item.label}</span>
                    </span>
                    <span style={{ fontWeight: 600, color: item.connected ? "#86efac" : "#fca5a5" }}>
                      {item.connected ? item.count : 0}
                    </span>
                  </div>
                  {item.names && item.names.length > 0 && (
                    <div style={{ paddingLeft: "14px", fontSize: "11px", color: "#d1d5db", display: "flex", flexDirection: "column", gap: "1px" }}>
                      {item.names.map((n) => (
                        <span key={n}>{n}</span>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {placement === "bottom-left" && loginButton}
    </div>
  );
}
