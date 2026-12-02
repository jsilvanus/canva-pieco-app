import { useCallback, useEffect, useState } from "react";
import { useIntl } from "react-intl";
import { Alert, Badge, Button, Checkbox, Columns, Column, DateInput, FormField, Rows, Text, TextInput, Title } from "@canva/app-ui-kit";
import type { DateObj } from "@canva/app-ui-kit";
import type { OutputType, RenderSettingsUiRequest, SettingsUiContext } from "@canva/intents/content";
import { BUILD_VERSION } from "../../build-version.mjs";
import { CONFIG } from "../../config.mjs";
import { loadAccount, signIn, signOut } from "../../services/auth.mjs";
import type { Account } from "../../services/auth.mjs";
import { decodeDesignIdFromToken, readCachedDesignPageText, readDesignPageText } from "../../services/canva-sdk.mjs";
import type { DesignPageText } from "../../services/canva-sdk.mjs";
import { clearOverwriteTarget, getOverwriteTarget } from "../../services/gateway-api.mjs";
import type { OverwriteTarget } from "../../services/gateway-api.mjs";
import { listDiscoveredExportTargets } from "../../services/pi-discovery.mjs";
import type { DiscoveredExportTarget } from "../../services/pi-discovery.d.mts";
import { listScreens, listViews } from "../../services/signage-api.mjs";
import { decodePublishRef, encodePublishRef, targetById, validatePublishSettings } from "../publish-targets.mjs";
import type { PublishSettingsData, SignageSettings } from "../publish-targets.mjs";
import { SignageFields } from "./signage_fields";
import { ViewFields } from "./view_fields";
import { GraphicsFields } from "./graphics_fields";
import { GoLiveFields } from "./go_live_fields";
import {
  findScreenById,
  isScreenNotFoundPayload,
  isSignageTarget,
  mergeSignageSettings,
  notifyDraftAuthChanged,
  screenListFailed,
  screenListInitialState,
  screenListLoaded,
} from "./signage-publisher.mjs";
import type { ScreenListState } from "./signage-publisher.mjs";
import { TargetSummary } from "./target_summary";

const toIso = (d?: DateObj) => (d ? `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}` : "");
const fromIso = (s?: string): DateObj | undefined => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s ?? "");
  return m ? { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) } : undefined;
};

function extractSelectionTitle(outputType: OutputType | undefined): string {
  for (const slot of outputType?.mediaSlots ?? []) {
    for (const sel of slot.selection ?? []) {
      for (const meta of sel.selectionMetadata ?? []) {
        if (meta.type === "design" && typeof meta.title === "string") {
          const trimmed = meta.title.trim();
          if (trimmed) return trimmed;
        }
      }
    }
  }
  return "";
}

function extractSelectionDesignId(outputType: OutputType | undefined): string {
  for (const slot of outputType?.mediaSlots ?? []) {
    for (const sel of slot.selection ?? []) {
      for (const meta of sel.selectionMetadata ?? []) {
        if (meta.type === "design" && typeof meta.designToken === "string") {
          const did = decodeDesignIdFromToken(meta.designToken);
          if (did) return did;
        }
      }
    }
  }
  return "";
}

/**
 * Publish settings: a name and either signage options (screen, enable now, seconds) or the date /
 * permanent-asset fields for the Pi targets.
 */
export function SettingsUi({ invocationContext, updatePublishSettings, registerOnContextChange }: RenderSettingsUiRequest) {
  const intl = useIntl();
  const [settings, setSettings] = useState<PublishSettingsData>(() => ({
    ...decodePublishRef(invocationContext.publishRef),
    targetId: invocationContext.outputType?.id,
  }));
  const [publishError, setPublishError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [screenList, setScreenList] = useState<ScreenListState>(screenListInitialState);
  const [account, setAccount] = useState<Account>({ state: "off", name: "", rights: [], canWrite: true, canOperate: true });
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [designTitle, setDesignTitle] = useState<string>(() => extractSelectionTitle(invocationContext.outputType));
  const [designId, setDesignId] = useState<string>(() => extractSelectionDesignId(invocationContext.outputType));
  const [overwriteTarget, setOverwriteTargetState] = useState<OverwriteTarget | null>(() => getOverwriteTarget());
  const [designPageText, setDesignPageText] = useState<DesignPageText | null>(() => readCachedDesignPageText());
  const [discoveredTargets, setDiscoveredTargets] = useState<DiscoveredExportTarget[]>([]);

  useEffect(() => {
    void listDiscoveredExportTargets()
      .then((list) => setDiscoveredTargets(list))
      .catch(() => {});
  }, []);

  const signageUrl = CONFIG.signageUrl;
  const target = targetById(settings.targetId, { signageUrl, discoveredTargets });
  const isSignage = isSignageTarget(target);
  const isView = target?.kind === "signage-view";
  const isPrint = target?.kind === "print" || target?.category === "print";
  const isGraphics = target?.id === "pigraphics-stream";

  const refreshAccount = useCallback(async () => {
    setAccount(await loadAccount());
  }, []);

  useEffect(() => {
    void refreshAccount();
  }, [refreshAccount]);

  useEffect(() => {
    void readDesignPageText().then((pt) => {
      if (pt) setDesignPageText(pt);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const fallbackTitle = (designTitle || designPageText?.heading || "").slice(0, 120);
    const fallbackBody = (designPageText?.bodyText || designPageText?.fullText || "").slice(0, 500);
    if (!fallbackTitle && !fallbackBody) return;
    setSettings((prev) => {
      let next = prev;
      if (!prev.name && fallbackTitle) {
        next = { ...next, name: fallbackTitle };
      }
      if (isView) {
        const signage: Partial<SignageSettings> = next.signage ?? {};
        const patch: Partial<SignageSettings> = {};
        if (!signage.title && (designPageText?.heading || designTitle)) {
          patch.title = (designPageText?.heading || designTitle).slice(0, 120);
        }
        if (!signage.text && fallbackBody) {
          patch.text = fallbackBody;
        }
        if (Object.keys(patch).length > 0) {
          next = mergeSignageSettings(next, patch);
        }
      }
      return next;
    });
  }, [designTitle, designPageText, isView]);

  const loadScreens = useCallback(async () => {
    setScreenList(screenListInitialState());
    try {
      const screens = isView ? await listViews() : await listScreens();
      setScreenList(screenListLoaded(screens));
    } catch (err) {
      setScreenList(screenListFailed(err));
    }
  }, [isView]);

  useEffect(() => {
    if (isSignage) void loadScreens();
  }, [isSignage, loadScreens]);

  useEffect(
    () =>
      registerOnContextChange({
        onContextChange: (context: SettingsUiContext) => {
          if (context.reason === "publish_settings") {
            const nextTitle = extractSelectionTitle(context.outputType);
            if (nextTitle) setDesignTitle(nextTitle);
            const nextDid = extractSelectionDesignId(context.outputType);
            if (nextDid) setDesignId(nextDid);
            setSettings((prev) => ({
              ...prev,
              targetId: context.outputType.id,
              ...(nextDid ? { designId: nextDid } : {}),
              signage: prev.targetId !== context.outputType.id && prev.signage
                ? { ...prev.signage, screenId: "" }
                : prev.signage,
            }));
          } else if (context.reason === "publish_error") {
            const payload = context.error.appDefinedPayload ?? "";
            setPublishError(payload);
            if (isSignage && isScreenNotFoundPayload(payload)) void loadScreens();
          } else {
            setPublishError(null);
          }
        },
      }),
    [registerOnContextChange, isSignage, loadScreens],
  );

  useEffect(() => {
    if (settings.targetId === "piprogram" && overwriteTarget) {
      setSettings((prev) => ({
        ...prev,
        overwriteItemId: overwriteTarget.itemId,
        ...(designId ? { designId } : overwriteTarget.designId ? { designId: overwriteTarget.designId } : {}),
        name: prev.name || overwriteTarget.title,
      }));
    } else if (designId && !settings.designId) {
      setSettings((prev) => ({ ...prev, designId }));
    }
  }, [settings.targetId, overwriteTarget, designId, settings.designId]);

  const { validityState, errors } = validatePublishSettings(settings, { signageUrl, discoveredTargets });
  const effectiveValidity =
    (isSignage && account.state === "signed-out" && screenList.status === "error") ||
    (!isSignage && account.state === "no-access")
      ? "invalid_authentication_required"
      : validityState;
  useEffect(() => {
    updatePublishSettings({ publishRef: encodePublishRef(settings), validityState: effectiveValidity });
  }, [settings, effectiveValidity, updatePublishSettings]);

  const onSignIn = async () => {
    setSigningIn(true);
    setAuthError(null);
    setPublishError(null);
    try {
      const done = await signIn();
      if (!done) {
        setAuthError(intl.formatMessage({ defaultMessage: "Sign-in was cancelled.", description: "Notice when the person closes the sign-in window" }));
      }
      await refreshAccount();
      if (isSignage) await loadScreens();
      notifyDraftAuthChanged();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    } finally {
      setSigningIn(false);
    }
  };

  const onSignOut = async () => {
    setAuthError(null);
    setPublishError(null);
    try {
      await signOut();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : String(err));
    }
    await refreshAccount();
    if (isSignage) await loadScreens();
    notifyDraftAuthChanged();
  };

  const update = (patch: PublishSettingsData) => {
    setTouched(true);
    setSettings((prev) => ({ ...prev, ...patch }));
  };
  const updateSignage = (patch: Partial<SignageSettings>) => {
    setTouched(true);
    setSettings((prev) => mergeSignageSettings(prev, patch));
  };
  const showErrors = touched || publishError != null;
  const selectedScreen = isSignage ? findScreenById(screenList.screens, settings.signage?.screenId) : null;

  return (
    <Rows spacing="2u">
      <Text size="small" tone="tertiary">
        {intl.formatMessage({ defaultMessage: "Build v{version}", description: "Small developer build version label" }, { version: BUILD_VERSION })}
      </Text>

      {account.state !== "off" && (
        <Rows spacing="1u">
          {account.state === "signed-out" ? (
            <Button variant="secondary" onClick={onSignIn} loading={signingIn} disabled={signingIn} stretch>
              {CONFIG.signInLabel || intl.formatMessage({ defaultMessage: "Kirjaudu Tunnuksella", description: "Opens the church sign-in window" })}
            </Button>
          ) : (
            <Columns spacing="1u" alignY="center">
              <Column>
                <Text size="small">
                  {account.name
                    ? intl.formatMessage({ defaultMessage: "Signed in as {name}", description: "Shows the signed-in person" }, { name: account.name })
                    : intl.formatMessage({ defaultMessage: "Signed in", description: "Shows that a person is signed in" })}
                </Text>
              </Column>
              <Column width="content">
                <Button variant="tertiary" onClick={onSignOut}>
                  {intl.formatMessage({ defaultMessage: "Sign out", description: "Signs the person out of the church account" })}
                </Button>
              </Column>
            </Columns>
          )}
          {account.state === "no-access" && !isSignage && (
            <Alert tone="warn">
              {intl.formatMessage({ defaultMessage: "Your account has no access to this app. Ask the church admin to add you to a group.", description: "Shown when the signed-in person has no rights" })}
            </Alert>
          )}
          {authError && (
            <Alert tone="critical" onDismiss={() => setAuthError(null)}>
              {authError}
            </Alert>
          )}
        </Rows>
      )}

      <FormField
        label={intl.formatMessage({ defaultMessage: "Name", description: "Label of the presentation name field" })}
        description={
          isSignage
            ? intl.formatMessage({
                defaultMessage: "Title shown in Sissi (1–200 characters), for example “Sunday service 15.11.”",
                description: "Help text under the name field when signage is selected",
              })
            : isPrint
              ? intl.formatMessage({
                  defaultMessage: "Leaflet title shown in SiPSi (1–200 characters), for example “Kesäjuhla”",
                  description: "Help text under the name field when SiPSi print is selected",
                })
              : intl.formatMessage({
                  defaultMessage: "Shown in Pi Program, for example “Sunday service 15.11.”",
                  description: "Help text under the name field",
                })
        }
        value={settings.name ?? ""}
        error={showErrors && errors.includes("name")}
        control={(props) => <TextInput {...props} onChange={(name) => update({ name })} />}
      />

      <Columns spacing="1u" alignY="center">
        <Column>
          <Title size="small">{intl.formatMessage({ defaultMessage: "Keskuskirkko", description: "Heading of the publish settings" })}</Title>
        </Column>
        <Column width="content">
          <Badge
            tone="info"
            text={
              isSignage
                ? (isView
                  ? intl.formatMessage({ defaultMessage: "Websites (Sissi)", description: "Badge naming the Sissi web-view target" })
                  : intl.formatMessage({ defaultMessage: "Info screens (Sissi)", description: "Badge naming the Sissi physical-screen target" }))
                : isPrint
                  ? intl.formatMessage({ defaultMessage: "Print (SiPSi)", description: "Badge naming the SiPSi print target" })
                  : intl.formatMessage({ defaultMessage: "Pi gateway", description: "Badge naming where the slides go" })
            }
          />
        </Column>
      </Columns>

      {target ? (
        <TargetSummary target={target} screen={selectedScreen} />
      ) : (
        <Text tone="secondary">
          {intl.formatMessage({ defaultMessage: "Choose where the slides go.", description: "Shown before a publish target is chosen" })}
        </Text>
      )}

      {target && !target.enabled && (
        <Alert tone="warn">
          {intl.formatMessage({ defaultMessage: "This target is not available yet. Choose another one.", description: "Shown when a disabled target is chosen" })}
        </Alert>
      )}

      {target?.id === "piprogram" && overwriteTarget && (
        <Alert tone="warn">
          <Rows spacing="0.5u">
            <Text size="small">
              <strong>
                {intl.formatMessage(
                  { defaultMessage: "Overwriting existing PiProgram item: {title}", description: "Alert when overwriting existing item" },
                  { title: overwriteTarget.title },
                )}
              </strong>
            </Text>
            <Button
              variant="secondary"
              size="small"
              onClick={() => {
                clearOverwriteTarget();
                setOverwriteTargetState(null);
                setSettings((prev) => {
                  const next = { ...prev };
                  delete next.overwriteItemId;
                  return next;
                });
              }}
            >
              {intl.formatMessage({ defaultMessage: "Publish as new item instead", description: "Button to clear overwrite" })}
            </Button>
          </Rows>
        </Alert>
      )}

      {publishError != null && (
        <Alert tone="critical">
          {intl.formatMessage({ defaultMessage: "Publishing failed. Check the settings and try again.", description: "Shown after a failed publish" })}
          {publishError ? intl.formatMessage({ defaultMessage: " Details: {detail}", description: "Detail of a failed publish" }, { detail: publishError }) : null}
        </Alert>
      )}

      {isView ? (
        <ViewFields
          value={settings.signage ?? { screenId: "" }}
          views={screenList}
          errors={errors}
          showErrors={showErrors}
          onRetry={() => void loadScreens()}
          onChange={updateSignage}
          hasDesignText={Boolean(designPageText?.fullText || designTitle)}
          onFillFromDesign={() => {
            const title = (designPageText?.heading || designTitle).slice(0, 120);
            const text = (designPageText?.bodyText || designPageText?.fullText || "").slice(0, 500);
            updateSignage({ ...(title ? { title } : {}), ...(text ? { text } : {}) });
          }}
        />
      ) : isSignage ? (
        <SignageFields
          signage={settings.signage ?? {}}
          screenList={screenList}
          errors={errors}
          showErrors={showErrors}
          onRetryScreens={() => void loadScreens()}
          onChange={updateSignage}
        />
      ) : isPrint ? (
        <Rows spacing="1.5u">
          <FormField
            label={intl.formatMessage({ defaultMessage: "Description", description: "Label of the optional SiPSi leaflet description" })}
            labelMarker="optional"
            description={intl.formatMessage({
              defaultMessage: "Short description shown under the leaflet in SiPSi (up to 2000 characters).",
              description: "Help text under the SiPSi description field",
            })}
            value={settings.print?.description ?? ""}
            control={(props) => (
              <TextInput
                {...props}
                onChange={(description) => update({ print: { ...settings.print, description } })}
              />
            )}
          />
          <Checkbox
            label={intl.formatMessage({
              defaultMessage: "Folded leaflet (double-sided, flip on short edge)",
              description: "Toggle for folded A4-to-A5 leaflet printing in SiPSi",
            })}
            checked={Boolean(settings.print?.folded || settings.print?.sides === "two-sided-short-edge")}
            onChange={(_, checked) =>
              update({
                print: {
                  ...settings.print,
                  folded: checked,
                  sides: checked ? "two-sided-short-edge" : "one-sided",
                },
              })
            }
          />
        </Rows>
      ) : (
        <Columns spacing="1u">
          <Column>
            <FormField
              label={intl.formatMessage({ defaultMessage: "Used on", description: "Label of the first (or only) date the slides are used" })}
              labelMarker="optional"
              value={fromIso(settings.usage?.from)}
              error={showErrors && errors.includes("date")}
              control={(props) => <DateInput {...props} onChange={(d?: DateObj) => update({ usage: { ...settings.usage, from: toIso(d) } })} />}
            />
          </Column>
          <Column>
            <FormField
              label={intl.formatMessage({ defaultMessage: "Until", description: "Label of the optional last date of a date range" })}
              labelMarker="optional"
              value={fromIso(settings.usage?.to)}
              error={showErrors && errors.includes("date") && Boolean(settings.usage?.to)}
              control={(props) => (
                <DateInput {...props} min={fromIso(settings.usage?.from)} onChange={(d?: DateObj) => update({ usage: { ...settings.usage, to: toIso(d) || undefined } })} />
              )}
            />
          </Column>
        </Columns>
      )}

      {isGraphics && <GraphicsFields value={settings.graphics?.movement ?? "none"} onChange={(movement) => update({ graphics: { movement } })} />}

      {target?.id === "piprogram" && <GoLiveFields value={settings.goLive} onChange={(goLive) => update({ goLive })} />}

      {!isSignage && !isPrint && !settings.usage?.from && !settings.usage?.to && (
        <Checkbox
          label={intl.formatMessage({ defaultMessage: "No date: this is a permanent asset that stays in church storage until it is deleted", description: "Confirmation shown when no use date is given" })}
          checked={settings.permanent === true}
          onChange={(_, checked) => update({ permanent: checked })}
        />
      )}
    </Rows>
  );
}
