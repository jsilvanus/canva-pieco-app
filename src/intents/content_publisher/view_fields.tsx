import { useIntl } from "react-intl";
import { Alert, Button, Checkbox, Column, Columns, DateInput, FormField, NumberInput, Rows, Select, Text, TextInput } from "@canva/app-ui-kit";
import type { DateObj } from "@canva/app-ui-kit";
import type { SignageScreen } from "../../services/signage-api.mjs";
import type { SignageSettings } from "../publish-targets.mjs";
import type { ScreenListState } from "./signage-publisher.mjs";
import { findScreenById, formatScreenOptionLabel, isValidSecondsValue } from "./signage-publisher.mjs";

type Props = {
  value: Partial<SignageSettings>;
  views: ScreenListState;
  errors: string[];
  showErrors: boolean;
  onRetry: () => void;
  onChange: (patch: Partial<SignageSettings>) => void;
  hasDesignText?: boolean;
  onFillFromDesign?: () => void;
};

const toIso = (d?: DateObj) => (d ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}` : "");
const fromIso = (s?: string): DateObj | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) } : undefined;
};

/** Sissi web-view publishing: view picker, embed metadata, and independent live activation. */
export function ViewFields({ value, views, errors, showErrors, onRetry, onChange, hasDesignText, onFillFromDesign }: Props) {
  const intl = useIntl();
  const selected: SignageScreen | null = findScreenById(views.screens, value.screenId);
  const options = views.screens.filter((view) => !Array.isArray(view.rights) || view.rights.includes("write")).map((view) => ({
    value: view.id,
    label: formatScreenOptionLabel(view),
  }));
  const canOperate = !Array.isArray(selected?.rights) || selected.rights.includes("operate");
  const secondsInvalid = value.secondsAll !== undefined && !isValidSecondsValue(value.secondsAll);

  return (
    <Rows spacing="2u">
      {views.status === "loading" && <Text size="small" tone="secondary">{intl.formatMessage({ defaultMessage: "Loading web views…", description: "Loading Sissi web views" })}</Text>}
      {views.status === "error" && (
        <Alert tone="critical">
          <Rows spacing="1u">
            <Text size="small">{views.error || intl.formatMessage({ defaultMessage: "Could not load web views.", description: "Error loading Sissi web views" })}</Text>
            <Button variant="secondary" size="small" onClick={onRetry}>{intl.formatMessage({ defaultMessage: "Retry", description: "Retry loading web views" })}</Button>
          </Rows>
        </Alert>
      )}
      <FormField
        label={intl.formatMessage({ defaultMessage: "View", description: "Sissi web view selector" })}
        value={value.screenId ?? ""}
        error={showErrors && errors.includes("screenId")}
        control={(props) => <Select {...props} stretch disabled={views.status !== "ready" || options.length === 0} placeholder={intl.formatMessage({ defaultMessage: "Choose a web view", description: "Sissi web view selector placeholder" })} options={options} onChange={(screenId) => onChange({ screenId })} />}
      />
      {hasDesignText && onFillFromDesign && (
        <Button variant="secondary" size="small" onClick={onFillFromDesign}>
          {intl.formatMessage({ defaultMessage: "Fill heading & text from design", description: "Pre-fill Sissi web view heading and description from Canva design text" })}
        </Button>
      )}
      <FormField
        label={intl.formatMessage({ defaultMessage: "Heading", description: "Optional heading shown by the Sissi web embed" })}
        labelMarker="optional"
        value={value.title ?? ""}
        error={showErrors && errors.includes("title")}
        control={(props) => <TextInput {...props} onChange={(title) => onChange({ title })} />}
      />
      <FormField
        label={intl.formatMessage({ defaultMessage: "Alt text", description: "Optional alt text for accessibility on the Sissi web embed" })}
        labelMarker="optional"
        value={value.alt ?? ""}
        error={showErrors && errors.includes("alt")}
        control={(props) => <TextInput {...props} onChange={(alt) => onChange({ alt })} />}
      />
      <FormField
        label={intl.formatMessage({ defaultMessage: "Description", description: "Optional description shown by the Sissi web embed" })}
        labelMarker="optional"
        value={value.text ?? ""}
        error={showErrors && errors.includes("text")}
        control={(props) => <TextInput {...props} onChange={(text) => onChange({ text })} />}
      />
      <FormField
        label={intl.formatMessage({ defaultMessage: "Link URL", description: "Optional HTTPS link for the Sissi web embed" })}
        labelMarker="optional"
        value={value.link ?? ""}
        error={showErrors && errors.includes("link")}
        control={(props) => <TextInput {...props} onChange={(link) => onChange({ link })} />}
      />
      <FormField
        label={intl.formatMessage({ defaultMessage: "Seconds per image", description: "Default duration for images published to a Sissi web view" })}
        labelMarker="optional"
        value={value.secondsAll}
        error={showErrors && (secondsInvalid || errors.includes("seconds"))}
        control={(props) => <NumberInput {...props} min={1} max={3600} step={1} onChange={(secondsAll) => onChange({ secondsAll: secondsAll === undefined || Number.isNaN(secondsAll) ? undefined : Math.trunc(secondsAll) })} />}
      />
      <Columns spacing="1u">
        <Column>
          <FormField
            label={intl.formatMessage({ defaultMessage: "Enable on", description: "Optional start date for Sissi web view item" })}
            labelMarker="optional"
            value={fromIso(value.enableOn)}
            error={showErrors && errors.includes("schedule")}
            control={(props) => (
              <DateInput {...props} onChange={(d?: DateObj) => onChange({ enableOn: toIso(d) || undefined })} />
            )}
          />
        </Column>
        <Column>
          <FormField
            label={intl.formatMessage({ defaultMessage: "Disable on", description: "Optional end date for Sissi web view item" })}
            labelMarker="optional"
            value={fromIso(value.disableOn)}
            error={showErrors && errors.includes("schedule")}
            control={(props) => (
              <DateInput {...props} min={fromIso(value.enableOn)} onChange={(d?: DateObj) => onChange({ disableOn: toIso(d) || undefined })} />
            )}
          />
        </Column>
      </Columns>
      <Checkbox
        label={intl.formatMessage({ defaultMessage: "Go live now", description: "Enable the newly published entries on the selected web view immediately" })}
        description={canOperate
          ? intl.formatMessage({ defaultMessage: "Off: add the entries disabled. On: make them visible on the website immediately.", description: "Explains web view activation" })
          : intl.formatMessage({ defaultMessage: "You can publish to this view, but need the operate right to make entries live.", description: "Explains why web view activation is unavailable" })}
        checked={value.enableNow === true}
        disabled={!canOperate}
        onChange={(_, checked) => onChange({ enableNow: checked })}
      />
    </Rows>
  );
}
