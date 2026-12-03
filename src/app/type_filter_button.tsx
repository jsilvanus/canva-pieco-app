import { useEffect, useRef, useState } from "react";
import { useIntl } from "react-intl";
import { Button, Column, Columns, Rows, Select, Text } from "@canva/app-ui-kit";

type Option = {
  value: string;
  label: string;
};

type Props = {
  value: string;
  options: Option[];
  onChange: (next: string) => void;
};

export function TypeFilterButton({ value, options, onChange }: Props) {
  const intl = useIntl();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(value);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const active = value !== "all";

  useEffect(() => {
    if (open) {
      setDraft(value);
    }
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handlePointerDown);
    return () => document.removeEventListener("mousedown", handlePointerDown);
  }, [open]);

  const handleSave = () => {
    onChange(draft);
    setOpen(false);
  };

  const handleClear = () => {
    setDraft("all");
    onChange("all");
    setOpen(false);
  };

  const buttonLabel = intl.formatMessage({
    defaultMessage: "Filter by type",
    description: "Aria label for type filter button",
  });

  const filterIcon = () => (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
    </svg>
  );

  return (
    <div ref={containerRef} style={{ position: "relative", display: "inline-block", zIndex: open ? 2000 : "auto" }}>
      {active ? (
        <Button
          variant="primary"
          size="medium"
          ariaLabel={buttonLabel}
          icon={filterIcon}
          onClick={() => setOpen((prev) => !prev)}
        />
      ) : (
        <Button
          variant="secondary"
          size="medium"
          ariaLabel={buttonLabel}
          icon={filterIcon}
          onClick={() => setOpen((prev) => !prev)}
        />
      )}

      {open && (
        <div
          role="dialog"
          aria-label={buttonLabel}
          style={{
            position: "absolute",
            right: 0,
            top: "calc(100% + 6px)",
            zIndex: 2000,
            width: 240,
            backgroundColor: "#FFFFFF",
            border: "1px solid rgba(0, 0, 0, 0.14)",
            borderRadius: 10,
            boxShadow: "0 8px 24px rgba(0, 0, 0, 0.16)",
            padding: 12,
          }}
        >
          <Rows spacing="1u">
            <Text size="small">
              <strong>
                {intl.formatMessage({ defaultMessage: "Filter type", description: "Type filter popover title" })}
              </strong>
            </Text>

            <Select
              stretch
              value={draft}
              onChange={setDraft}
              options={options}
            />

            <Columns spacing="1u" alignY="center">
              <Column>
                <Button variant="secondary" size="small" stretch onClick={handleSave}>
                  {intl.formatMessage({ defaultMessage: "Save", description: "Save type filter" })}
                </Button>
              </Column>
              <Column>
                <Button variant="tertiary" size="small" stretch onClick={handleClear}>
                  {intl.formatMessage({ defaultMessage: "Clear", description: "Clear type filter" })}
                </Button>
              </Column>
            </Columns>
          </Rows>
        </div>
      )}
    </div>
  );
}
