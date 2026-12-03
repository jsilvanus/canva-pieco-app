import { useIntl } from "react-intl";
import type { IntlShape } from "react-intl";
import { Box, Rows, Text, Title } from "@canva/app-ui-kit";
import type { SignageScreen } from "../../services/signage-api.mjs";
import type { Target } from "../publish-targets.mjs";
import { screenTargetDimensions } from "./signage-publisher.mjs";

/** Concise one-line description of a publish target's sizing/format behavior. */
export function formatTargetDescription(intl: IntlShape, target: Target, screen?: SignageScreen | null): string {
  const dims = target.dynamicSize && screen ? screenTargetDimensions(screen) : null;
  const orientationKey = dims ? dims.orientation : target.orientation;
  const orientation =
    orientationKey === "vertical"
      ? intl.formatMessage({ defaultMessage: "Vertical", description: "Portrait orientation of a publish target" })
      : intl.formatMessage({ defaultMessage: "Landscape", description: "Landscape orientation of a publish target" });

  const base =
    target.kind === "print" || target.category === "print"
      ? intl.formatMessage(
          {
            defaultMessage: "PDF leaflet ({size}) for self-service printing.",
            description: "Shown in target summary for SiPSi print leaflets",
          },
          { size: (target.documentSize || "a4").toUpperCase() },
        )
      : target.kind === "valopankki"
        ? intl.formatMessage({
            defaultMessage: "Media library · saves exported image or video at its own size.",
            description: "Shown in target summary for Valopankki media library exports",
          })
        : target.dynamicSize && !dims
          ? intl.formatMessage({
              defaultMessage: "Orientation and size follow the chosen screen.",
              description: "Shown in target summary for signage before a screen is chosen",
            })
          : target.autoSize
            ? intl.formatMessage({ defaultMessage: "PiProgram handles sizing for the unified projector and stream output.", description: "Explains that PiProgram handles output sizing" })
            : intl.formatMessage(
                { defaultMessage: "{orientation} · {width} × {height} px", description: "Orientation and resolution of a publish target" },
                { orientation, width: dims ? dims.width : target.width, height: dims ? dims.height : target.height },
              );

  if (!target.transparent) return base;
  const transparentNote = intl.formatMessage({ defaultMessage: "Transparent background is kept.", description: "Shown for overlay targets that keep transparency" });
  return `${base} ${transparentNote}`;
}

/** Where the slides go, in which orientation and at which resolution. */
export function TargetSummary({ target, screen }: { target: Target; screen?: SignageScreen | null }) {
  const intl = useIntl();
  const dims = target.dynamicSize && screen ? screenTargetDimensions(screen) : null;
  const orientationKey = dims ? dims.orientation : target.orientation;
  const orientation =
    orientationKey === "vertical"
      ? intl.formatMessage({ defaultMessage: "Vertical", description: "Portrait orientation of a publish target" })
      : intl.formatMessage({ defaultMessage: "Landscape", description: "Landscape orientation of a publish target" });

  return (
    <Box background="neutralSubtle" borderRadius="large" padding="1.5u">
      <Rows spacing="0.5u">
        <Title size="xsmall">{target.displayName}</Title>
        <Text size="small" tone="secondary">
          {target.kind === "print" || target.category === "print"
            ? intl.formatMessage(
                {
                  defaultMessage: "PDF leaflet ({size}) for self-service printing.",
                  description: "Shown in target summary for SiPSi print leaflets",
                },
                { size: (target.documentSize || "a4").toUpperCase() },
              )
            : target.kind === "valopankki"
              ? intl.formatMessage({
                  defaultMessage: "Media library · saves exported image or video at its own size.",
                  description: "Shown in target summary for Valopankki media library exports",
                })
              : target.dynamicSize && !dims
                ? intl.formatMessage({
                    defaultMessage: "Orientation and size follow the chosen screen.",
                    description: "Shown in target summary for signage before a screen is chosen",
                  })
                : target.autoSize
                  ? intl.formatMessage({ defaultMessage: "PiProgram handles sizing for the unified projector and stream output.", description: "Explains that PiProgram handles output sizing" })
                  : intl.formatMessage(
                      { defaultMessage: "{orientation} · {width} × {height} px", description: "Orientation and resolution of a publish target" },
                      { orientation, width: dims ? dims.width : target.width, height: dims ? dims.height : target.height },
                    )}
        </Text>
        {target.transparent && (
          <Text size="small" tone="secondary">
            {intl.formatMessage({ defaultMessage: "Transparent background is kept.", description: "Shown for overlay targets that keep transparency" })}
          </Text>
        )}
      </Rows>
    </Box>
  );
}
