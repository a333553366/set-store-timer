import { useState, useEffect } from "react";
import {
  useLoaderData,
  useActionData,
  useSubmit,
  useNavigation,
} from "react-router";
import {
  Page,
  Layout,
  Card,
  BlockStack,
  InlineStack,
  Text,
  TextField,
  Select,
  Checkbox,
  Button,
  Banner,
  Box,
  Divider,
  Badge,
} from "@shopify/polaris";
import { authenticate } from "../shopify.server";
import {
  DEFAULT_COUNTDOWN,
  COUNTDOWN_TEMPLATES,
  RECURRENCE_OPTIONS,
  TIMER_STYLE_OPTIONS,
  computeTarget,
  getRemaining,
  getDisplayUnits,
  getTemplateEndsAt,
  isoToLocalInput,
  localInputToIso,
  formatShortDate,
} from "../utils/countdown";

const DEFAULT_SETTINGS = {
  mode: "announcement",
  active: true,
  message: "Welcome to our store! Discover our latest collection.",
  ctaText: "Explore",
  linkType: "custom",
  selectedProductHandle: "",
  linkUrl: "/collections/all",
  openInNewTab: false,
  dismissible: true,
  sticky: true,
  bgColor: "#111827",
  textColor: "#ffffff",
  btnBgColor: "#ffffff",
  btnTextColor: "#111827",
  fontSize: "14",
  countdown: { ...DEFAULT_COUNTDOWN },
};

const COLOR_PRESETS = [
  {
    name: "Midnight Dark",
    bgColor: "#111827",
    textColor: "#ffffff",
    btnBgColor: "#ffffff",
    btnTextColor: "#111827",
  },
  {
    name: "Urgent Coral",
    bgColor: "#dc2626",
    textColor: "#ffffff",
    btnBgColor: "#fef2f2",
    btnTextColor: "#b91c1c",
  },
  {
    name: "Emerald Forest",
    bgColor: "#065f46",
    textColor: "#ffffff",
    btnBgColor: "#ecfdf5",
    btnTextColor: "#065f46",
  },
  {
    name: "Soft Cream",
    bgColor: "#fef3c7",
    textColor: "#78350f",
    btnBgColor: "#78350f",
    btnTextColor: "#ffffff",
  },
];

const COLOR_FIELDS = [
  { key: "bgColor", label: "Background color" },
  { key: "textColor", label: "Text color" },
  { key: "btnBgColor", label: "Button background" },
  { key: "btnTextColor", label: "Button text color" },
];

const RECURRENCE_HELP = {
  none: "Countdown runs once and ends at the date and time above.",
  yearly: "Repeats every year on the same month, day and time.",
  black_friday:
    "The date is recalculated every year — only the time of day above is used.",
  cyber_monday:
    "The date is recalculated every year — only the time of day above is used.",
};

function normalizeSettings(parsed) {
  return {
    ...DEFAULT_SETTINGS,
    ...parsed,
    countdown: { ...DEFAULT_COUNTDOWN, ...(parsed?.countdown || {}) },
  };
}

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);

  let savedSettings = normalizeSettings({});
  let products = [];

  try {
    const response = await admin.graphql(`
      #graphql
      query GetAnnouncementBarData {
        currentAppInstallation {
          id
          metafield(namespace: "announcement_bar", key: "settings") {
            value
          }
        }
        products(first: 25, sortKey: UPDATED_AT, reverse: true) {
          edges {
            node {
              id
              title
              handle
              status
            }
          }
        }
      }
    `);

    const result = await response.json();
    const rawValue =
      result?.data?.currentAppInstallation?.metafield?.value;

    if (rawValue) {
      savedSettings = normalizeSettings(JSON.parse(rawValue));
    }

    // Show the effective upcoming date in the admin form.
    if (savedSettings.mode === "countdown") {
      const cd = savedSettings.countdown;
      if (cd.recurrence !== "none") {
        const target = computeTarget(cd, Date.now());
        if (!Number.isNaN(target)) {
          cd.endsAt = new Date(target).toISOString();
        }
      } else if (!cd.endsAt || Number.isNaN(Date.parse(cd.endsAt))) {
        cd.endsAt = getTemplateEndsAt("custom");
      }
    }

    const edges = result?.data?.products?.edges || [];
    products = edges
      .map((edge) => edge.node)
      .filter((p) => p.status === "ACTIVE")
      .map((p) => ({
        label: p.title,
        value: p.handle,
      }));
  } catch (error) {
    console.error("Failed to load announcement bar settings:", error);
  }

  return {
    shop: session.shop,
    settings: savedSettings,
    products,
  };
};

export const action = async ({ request }) => {
  const { admin } = await authenticate.admin(request);

  try {
    const formData = await request.formData();
    const rawSettings = formData.get("settings");
    const parsedSettings = JSON.parse(rawSettings);
    const normalized = normalizeSettings(parsedSettings);

    if (normalized.mode === "countdown") {
      const endsMs = Date.parse(normalized.countdown.endsAt || "");
      if (Number.isNaN(endsMs)) {
        return {
          ok: false,
          error: "Please choose a valid countdown end date and time.",
        };
      }
    }

    const installRes = await admin.graphql(`
      #graphql
      query GetAppInstallationId {
        currentAppInstallation {
          id
        }
      }
    `);
    const installData = await installRes.json();
    const ownerId = installData?.data?.currentAppInstallation?.id;

    if (!ownerId) {
      return { ok: false, error: "Unable to resolve app installation ID." };
    }

    const mutationRes = await admin.graphql(
      `
      #graphql
      mutation SaveAnnouncementBarSettings($metafields: [MetafieldsSetInput!]!) {
        metafieldsSet(metafields: $metafields) {
          metafields {
            id
            namespace
            key
          }
          userErrors {
            field
            message
          }
        }
      }
    `,
      {
        variables: {
          metafields: [
            {
              ownerId,
              namespace: "announcement_bar",
              key: "settings",
              type: "json",
              value: JSON.stringify(normalized),
            },
          ],
        },
      }
    );

    const mutationData = await mutationRes.json();
    const userErrors =
      mutationData?.data?.metafieldsSet?.userErrors || [];

    if (userErrors.length > 0) {
      return { ok: false, error: userErrors[0].message };
    }

    return { ok: true };
  } catch (error) {
    console.error("Failed to save settings:", error);
    return { ok: false, error: "Failed to save settings. Please try again." };
  }
};

function ColorRow({ label, value, onChange }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: "12px",
      }}
    >
      <Text as="span" variant="bodyMd">
        {label}
      </Text>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "10px",
          width: "112px",
          flexShrink: 0,
        }}
      >
        <input
          type="color"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          style={{
            width: "32px",
            height: "32px",
            border: "1px solid #d1d5db",
            borderRadius: "6px",
            cursor: "pointer",
            padding: "2px",
            backgroundColor: "#ffffff",
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontFamily:
              "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
            fontSize: "13px",
            color: "#6b7280",
            textTransform: "lowercase",
          }}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function PreviewTimer({ cd, rem }) {
  const style = cd.timerStyle || "boxes";
  const showDays = cd.showDays !== false;
  const showLabels = cd.showLabels !== false;
  const bg = cd.timerBgColor || "#ffffff";
  const fg = cd.timerTextColor || "#111827";
  const units = getDisplayUnits(rem, showDays);

  const sep = (
    <span style={{ opacity: 0.5, fontWeight: 700 }}>:</span>
  );

  if (style === "boxes") {
    const boxStyle = {
      display: "inline-flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      minWidth: "44px",
      padding: "4px 6px",
      borderRadius: "8px",
      backgroundColor: bg,
      color: fg,
      lineHeight: 1.1,
      boxShadow: "0 1px 2px rgba(0, 0, 0, 0.12)",
    };
    const numStyle = {
      fontSize: "1.2em",
      fontWeight: 800,
      fontVariantNumeric: "tabular-nums",
    };
    const lblStyle = {
      fontSize: "0.7em",
      fontWeight: 700,
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      opacity: 0.75,
      marginTop: "2px",
    };
    const box = (key, label) => (
      <span key={key} style={boxStyle}>
        <span style={numStyle}>{units[key]}</span>
        {showLabels && <span style={lblStyle}>{label}</span>}
      </span>
    );
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          lineHeight: 1.1,
        }}
      >
        {showDays && (
          <>
            {box("d", "Days")}
            {sep}
          </>
        )}
        {box("h", "Hours")}
        {sep}
        {box("m", "Mins")}
        {sep}
        {box("s", "Secs")}
      </span>
    );
  }

  if (style === "pill") {
    return (
      <span
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "6px",
          padding: "5px 14px",
          borderRadius: "999px",
          backgroundColor: bg,
          color: fg,
          fontWeight: 800,
          letterSpacing: "0.04em",
          fontVariantNumeric: "tabular-nums",
          lineHeight: 1.2,
        }}
      >
        {showDays && (
          <>
            <span>{units.d}</span>
            {sep}
          </>
        )}
        <span>{units.h}</span>
        {sep}
        <span>{units.m}</span>
        {sep}
        <span>{units.s}</span>
      </span>
    );
  }

  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: "6px",
        fontWeight: 800,
        letterSpacing: "0.04em",
        fontVariantNumeric: "tabular-nums",
      }}
    >
      {showDays && (
        <>
          <span>{units.d}</span>
          {sep}
        </>
      )}
      <span>{units.h}</span>
      {sep}
      <span>{units.m}</span>
      {sep}
      <span>{units.s}</span>
    </span>
  );
}

export default function AnnouncementBarAdmin() {
  const { shop, settings, products } = useLoaderData();
  const actionData = useActionData();
  const submit = useSubmit();
  const navigation = useNavigation();

  const isSaving = navigation.state === "submitting";
  const [form, setForm] = useState(settings);
  const [showBanner, setShowBanner] = useState(false);
  const [formError, setFormError] = useState("");
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (actionData) {
      setShowBanner(true);
    }
  }, [actionData]);

  const isCountdown = form.mode === "countdown";
  const cd = form.countdown;

  useEffect(() => {
    if (!isCountdown) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [
    isCountdown,
    cd.endsAt,
    cd.recurrence,
    cd.tzOffsetMinutes,
    cd.hideWhenExpired,
  ]);

  const previewRem = isCountdown
    ? getRemaining(cd, now)
    : { expired: false, total: 0 };

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateCountdown = (key, value) => {
    setForm((prev) => ({
      ...prev,
      countdown: { ...prev.countdown, [key]: value },
    }));
  };

  const setMode = (mode) => {
    if (mode === form.mode) return;
    setFormError("");
    setForm((prev) => {
      if (mode !== "countdown") return { ...prev, mode };
      const tz = new Date().getTimezoneOffset();
      const hasEnd =
        prev.countdown.endsAt &&
        !Number.isNaN(Date.parse(prev.countdown.endsAt));
      if (hasEnd) {
        return {
          ...prev,
          mode,
          countdown: { ...prev.countdown, tzOffsetMinutes: tz },
        };
      }
      return {
        ...prev,
        mode,
        countdown: {
          ...prev.countdown,
          ...DEFAULT_COUNTDOWN,
          templateId: "custom",
          endsAt: getTemplateEndsAt("custom"),
          tzOffsetMinutes: tz,
        },
      };
    });
  };

  const applyTemplate = (template) => {
    setFormError("");
    setForm((prev) => {
      const tz = new Date().getTimezoneOffset();
      const endsAt = getTemplateEndsAt(template.id);
      const isCustom = template.id === "custom";
      const nextCountdown = isCustom
        ? {
            ...prev.countdown,
            templateId: "custom",
            recurrence: "none",
            hideWhenExpired: true,
            expiredText:
              prev.countdown.expiredText || DEFAULT_COUNTDOWN.expiredText,
            endsAt,
            tzOffsetMinutes: tz,
          }
        : {
            ...prev.countdown,
            ...DEFAULT_COUNTDOWN,
            ...(template.countdown || {}),
            templateId: template.id,
            endsAt,
            tzOffsetMinutes: tz,
          };

      if (isCustom) {
        return { ...prev, mode: "countdown", countdown: nextCountdown };
      }

      return {
        ...prev,
        mode: "countdown",
        message: template.message ?? prev.message,
        ctaText: template.ctaText ?? prev.ctaText,
        linkType: template.linkType ?? prev.linkType,
        linkUrl: template.linkUrl ?? prev.linkUrl,
        ...(template.colors || {}),
        countdown: nextCountdown,
      };
    });
  };

  const handleRecurrenceChange = (value) => {
    setForm((prev) => {
      const tz = new Date().getTimezoneOffset();
      let endsAt = prev.countdown.endsAt;
      if (!endsAt || Number.isNaN(Date.parse(endsAt))) {
        endsAt = getTemplateEndsAt("custom");
      }
      const next = {
        ...prev.countdown,
        recurrence: value,
        tzOffsetMinutes: tz,
        endsAt,
      };
      if (value !== "none") {
        const target = computeTarget(next, Date.now());
        if (!Number.isNaN(target)) {
          next.endsAt = new Date(target).toISOString();
        }
      }
      return { ...prev, countdown: next };
    });
  };

  const handleEndsAtChange = (value) => {
    const iso = localInputToIso(value);
    updateCountdown("endsAt", iso);
  };

  const handleLinkTypeChange = (newType) => {
    if (newType === "none") {
      setForm((prev) => ({
        ...prev,
        linkType: "none",
        linkUrl: "",
      }));
    } else if (newType === "product") {
      const firstHandle =
        form.selectedProductHandle || (products[0]?.value ?? "");
      setForm((prev) => ({
        ...prev,
        linkType: "product",
        selectedProductHandle: firstHandle,
        linkUrl: firstHandle ? `/products/${firstHandle}` : "",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        linkType: "custom",
        linkUrl: prev.linkUrl || "/collections/all",
      }));
    }
  };

  const handleProductSelect = (handle) => {
    setForm((prev) => ({
      ...prev,
      selectedProductHandle: handle,
      linkUrl: handle ? `/products/${handle}` : "",
    }));
  };

  const applyPreset = (preset) => {
    setForm((prev) => ({
      ...prev,
      bgColor: preset.bgColor,
      textColor: preset.textColor,
      btnBgColor: preset.btnBgColor,
      btnTextColor: preset.btnTextColor,
    }));
  };

  const handleSave = () => {
    setShowBanner(false);
    setFormError("");
    const payload = {
      ...form,
      countdown: {
        ...form.countdown,
        tzOffsetMinutes: new Date().getTimezoneOffset(),
      },
    };
    if (payload.mode === "countdown") {
      const endsMs = Date.parse(payload.countdown.endsAt || "");
      if (Number.isNaN(endsMs)) {
        setFormError(
          "Please choose a valid countdown end date and time before saving."
        );
        return;
      }
    }
    submit({ settings: JSON.stringify(payload) }, { method: "post" });
  };

  const themeEditorUrl = `https://${shop}/admin/themes/current/editor?context=apps`;

  const productOptions = [
    { label: "-- Choose a store product --", value: "" },
    ...products,
  ];

  const activeTemplate = COUNTDOWN_TEMPLATES.find(
    (t) => t.id === cd.templateId
  );

  return (
    <Page
      title="Announcement Bar & Countdown"
      subtitle="Display a promotional banner or a holiday countdown across the top of your storefront"
      primaryAction={{
        content: isSaving ? "Saving..." : "Save settings",
        onAction: handleSave,
        loading: isSaving,
      }}
      secondaryActions={[
        {
          content: "Enable in Theme Editor",
          url: themeEditorUrl,
          external: true,
        },
      ]}
    >
      <BlockStack gap="500">
        {showBanner && actionData?.ok && (
          <Banner
            title="Settings saved"
            tone="success"
            onDismiss={() => setShowBanner(false)}
          >
            <p>
              Your changes are live. Make sure the{" "}
              <strong>Announcement Bar</strong> app embed is toggled ON in{" "}
              <a href={themeEditorUrl} target="_blank" rel="noreferrer">
                Theme Editor &rarr; App embeds
              </a>
              .
            </p>
          </Banner>
        )}

        {((showBanner && actionData?.ok === false) || formError) && (
          <Banner
            title="Could not save settings"
            tone="critical"
            onDismiss={() => {
              setShowBanner(false);
              setFormError("");
            }}
          >
            <p>{formError || actionData?.error}</p>
          </Banner>
        )}

        {/* Live Preview Card */}
        <Card>
          <BlockStack gap="300">
            <InlineStack align="space-between" blockAlign="center">
              <Text as="h2" variant="headingMd">
                Live Storefront Preview
              </Text>
              <InlineStack gap="200">
                {isCountdown && activeTemplate && (
                  <Badge>{activeTemplate.label}</Badge>
                )}
                <Badge tone={form.active ? "success" : "subdued"}>
                  {form.active ? "Active" : "Disabled"}
                </Badge>
              </InlineStack>
            </InlineStack>

            <Box
              borderWidth="025"
              borderColor="border"
              borderRadius="200"
              overflowX="hidden"
              overflowY="hidden"
            >
              {isCountdown ? (
                previewRem.expired && cd.hideWhenExpired !== false ? (
                  <div
                    style={{
                      padding: "11px 16px",
                      backgroundColor: "#f3f4f6",
                      color: "#6b7280",
                      fontSize: "13px",
                      textAlign: "center",
                      fontStyle: "italic",
                    }}
                  >
                    Countdown has expired — the bar is hidden on your
                    storefront.
                  </div>
                ) : (
                  <div
                    style={{
                      backgroundColor: form.bgColor,
                      color: form.textColor,
                      fontSize: `${form.fontSize}px`,
                      padding: "11px 40px 11px 16px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexWrap: "wrap",
                      gap: "10px",
                      position: "relative",
                      textAlign: "center",
                      opacity: form.active ? 1 : 0.45,
                    }}
                  >
                    {form.message && (
                      <span style={{ fontWeight: 600 }}>
                        {form.message}
                      </span>
                    )}

                    {previewRem.expired ? (
                      <span style={{ fontWeight: 600, opacity: 0.9 }}>
                        {cd.expiredText || "This offer has ended."}
                      </span>
                    ) : (
                      <PreviewTimer cd={cd} rem={previewRem} />
                    )}

                    {form.linkType !== "none" &&
                      form.linkUrl &&
                      form.ctaText && (
                        <span
                          style={{
                            backgroundColor: form.btnBgColor,
                            color: form.btnTextColor,
                            fontSize: "12px",
                            fontWeight: 700,
                            padding: "4px 12px",
                            borderRadius: "999px",
                            lineHeight: 1.3,
                          }}
                        >
                          {form.ctaText}
                        </span>
                      )}

                    {form.dismissible && (
                      <span
                        style={{
                          position: "absolute",
                          right: "14px",
                          top: "50%",
                          transform: "translateY(-50%)",
                          opacity: 0.75,
                          fontSize: "18px",
                        }}
                      >
                        &times;
                      </span>
                    )}
                  </div>
                )
              ) : (
                <div
                  style={{
                    backgroundColor: form.bgColor,
                    color: form.textColor,
                    fontSize: `${form.fontSize}px`,
                    padding: "11px 40px 11px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexWrap: "wrap",
                    gap: "10px",
                    position: "relative",
                    textAlign: "center",
                    opacity: form.active ? 1 : 0.45,
                  }}
                >
                  <span style={{ fontWeight: 500 }}>
                    {form.message || "Your announcement message appears here"}
                    {form.linkType !== "none" &&
                    form.linkUrl &&
                    !form.ctaText
                      ? " →"
                      : ""}
                  </span>

                  {form.linkType !== "none" &&
                    form.linkUrl &&
                    form.ctaText && (
                      <span
                        style={{
                          backgroundColor: form.btnBgColor,
                          color: form.btnTextColor,
                          fontSize: "12px",
                          fontWeight: 700,
                          padding: "4px 12px",
                          borderRadius: "999px",
                          lineHeight: 1.3,
                        }}
                      >
                        {form.ctaText}
                      </span>
                    )}

                  {form.dismissible && (
                    <span
                      style={{
                        position: "absolute",
                        right: "14px",
                        top: "50%",
                        transform: "translateY(-50%)",
                        opacity: 0.75,
                        fontSize: "18px",
                      }}
                    >
                      &times;
                    </span>
                  )}
                </div>
              )}

              {/* Simulated Store Header */}
              <div
                style={{
                  background: "#ffffff",
                  padding: "14px 20px",
                  borderTop: "1px solid #e5e7eb",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  color: "#6b7280",
                  fontSize: "12px",
                }}
              >
                <strong style={{ color: "#111827", fontSize: "14px" }}>
                  YOUR STORE
                </strong>
                <span>Home &nbsp;&nbsp; Catalog &nbsp;&nbsp; Contact</span>
                <span>Cart (0)</span>
              </div>
            </Box>
          </BlockStack>
        </Card>

        <Layout>
          {/* Left Column: Type, Countdown, Content & Link */}
          <Layout.Section>
            <BlockStack gap="400">
              {isCountdown && (
                <Card>
                  <BlockStack gap="400">
                    <Text as="h2" variant="headingMd">
                      Countdown Timer
                    </Text>

                    <BlockStack gap="200">
                      <Text as="p" variant="bodySm" tone="subdued">
                        Preset templates — pick one to auto-fill the campaign
                        message, colors and next date. You can fine-tune
                        everything below afterwards.
                      </Text>
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fill, minmax(165px, 1fr))",
                          gap: "8px",
                        }}
                      >
                        {COUNTDOWN_TEMPLATES.map((template) => {
                          const selected = cd.templateId === template.id;
                          return (
                            <button
                              key={template.id}
                              type="button"
                              onClick={() => applyTemplate(template)}
                              style={{
                                textAlign: "left",
                                padding: "10px 12px",
                                borderRadius: "10px",
                                cursor: "pointer",
                                font: "inherit",
                                color: "var(--p-color-text, #1f2937)",
                                border: selected
                                  ? "2px solid var(--p-color-border-emphasis, #005bd3)"
                                  : "1px solid var(--p-color-border, #d1d5db)",
                                backgroundColor: selected
                                  ? "var(--p-color-bg-surface-selected, #f0f6ff)"
                                  : "var(--p-color-bg-surface, #ffffff)",
                              }}
                            >
                              <div
                                style={{
                                  fontWeight: 600,
                                  fontSize: "13px",
                                  lineHeight: 1.3,
                                }}
                              >
                                {template.label}
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color:
                                    "var(--p-color-text-secondary, #6b7280)",
                                  marginTop: "2px",
                                }}
                              >
                                {template.description}
                              </div>
                              <div
                                style={{
                                  fontSize: "11px",
                                  marginTop: "4px",
                                  opacity: 0.75,
                                }}
                              >
                                {template.id === "custom"
                                  ? "Ends in 3 days"
                                  : `Next: ${formatShortDate(
                                      getTemplateEndsAt(template.id)
                                    )}`}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </BlockStack>

                    <Divider />

                    <TextField
                      label="Countdown ends"
                      type="datetime-local"
                      value={isoToLocalInput(cd.endsAt)}
                      onChange={handleEndsAtChange}
                      helpText={RECURRENCE_HELP[cd.recurrence] || ""}
                      autoComplete="off"
                    />

                    <Select
                      label="Repeat schedule"
                      options={RECURRENCE_OPTIONS}
                      value={cd.recurrence}
                      onChange={handleRecurrenceChange}
                      helpText="Repeating holidays automatically count down to the next occurrence — no need to update the date every year."
                    />

                    <Divider />

                    <Select
                      label="When the countdown ends"
                      options={[
                        { label: "Hide the bar", value: "hide" },
                        { label: "Show an expired message", value: "show" },
                      ]}
                      value={cd.hideWhenExpired !== false ? "hide" : "show"}
                      onChange={(value) =>
                        updateCountdown("hideWhenExpired", value === "hide")
                      }
                    />

                    {cd.hideWhenExpired === false && (
                      <TextField
                        label="Expired message"
                        value={cd.expiredText}
                        onChange={(value) =>
                          updateCountdown("expiredText", value)
                        }
                        placeholder="e.g. This sale has ended."
                        autoComplete="off"
                      />
                    )}

                    <Divider />

                    <Select
                      label="Timer style"
                      options={TIMER_STYLE_OPTIONS}
                      value={cd.timerStyle}
                      onChange={(value) =>
                        updateCountdown("timerStyle", value)
                      }
                    />

                    <Checkbox
                      label="Show days"
                      checked={cd.showDays !== false}
                      onChange={(value) =>
                        updateCountdown("showDays", value)
                      }
                      helpText="When off, hours keep counting past 24 (e.g. 52 hours)."
                    />

                    <Checkbox
                      label="Show unit labels under numbers"
                      checked={cd.showLabels !== false}
                      onChange={(value) =>
                        updateCountdown("showLabels", value)
                      }
                      helpText="Applies to the Boxed digits style."
                    />

                    <BlockStack gap="300">
                      <Text as="p" variant="bodySm" tone="subdued">
                        Timer colors
                      </Text>
                      <ColorRow
                        label="Timer background"
                        value={cd.timerBgColor}
                        onChange={(value) =>
                          updateCountdown("timerBgColor", value)
                        }
                      />
                      <ColorRow
                        label="Timer text"
                        value={cd.timerTextColor}
                        onChange={(value) =>
                          updateCountdown("timerTextColor", value)
                        }
                      />
                    </BlockStack>
                  </BlockStack>
                </Card>
              )}

              <Card>
                <BlockStack gap="400">
                  <Text as="h2" variant="headingMd">
                    Content &amp; Link Settings
                  </Text>

                  <BlockStack gap="200">
                    <Text as="p" variant="bodyMd">
                      Bar type
                    </Text>
                    <InlineStack gap="200">
                      <Button
                        pressed={!isCountdown}
                        variant={!isCountdown ? "primary" : "secondary"}
                        onClick={() => setMode("announcement")}
                      >
                        Announcement
                      </Button>
                      <Button
                        pressed={isCountdown}
                        variant={isCountdown ? "primary" : "secondary"}
                        onClick={() => setMode("countdown")}
                      >
                        Countdown timer
                      </Button>
                    </InlineStack>
                  </BlockStack>

                  <Divider />

                  <Checkbox
                    label={
                      isCountdown
                        ? "Enable countdown bar on storefront"
                        : "Enable Announcement Bar on storefront"
                    }
                    checked={form.active}
                    onChange={(val) => updateField("active", val)}
                  />

                  <TextField
                    label={
                      isCountdown
                        ? "Headline (shown before the timer)"
                        : "Announcement text"
                    }
                    value={form.message}
                    onChange={(val) => updateField("message", val)}
                    placeholder={
                      isCountdown
                        ? "e.g. Black Friday sale ends in"
                        : "e.g. Welcome to our store!"
                    }
                    autoComplete="off"
                  />

                  <Divider />

                  <Select
                    label="Call-to-action link destination"
                    options={[
                      { label: "No link (text only)", value: "none" },
                      {
                        label: "Link to a store product",
                        value: "product",
                      },
                      {
                        label: "Custom URL or collection path",
                        value: "custom",
                      },
                    ]}
                    value={form.linkType}
                    onChange={handleLinkTypeChange}
                  />

                  {form.linkType === "product" && (
                    <Select
                      label="Select product"
                      options={productOptions}
                      value={form.selectedProductHandle}
                      onChange={handleProductSelect}
                      helpText={
                        form.linkUrl
                          ? `Target URL: ${form.linkUrl}`
                          : "Pick an active product from your catalog"
                      }
                    />
                  )}

                  {form.linkType === "custom" && (
                    <TextField
                      label="Destination URL"
                      value={form.linkUrl}
                      onChange={(val) => updateField("linkUrl", val)}
                      placeholder="/collections/all or https://..."
                      autoComplete="off"
                    />
                  )}

                  {form.linkType !== "none" && (
                    <>
                      <TextField
                        label="Button label (optional)"
                        value={form.ctaText}
                        onChange={(val) => updateField("ctaText", val)}
                        placeholder="e.g. Explore"
                        helpText={
                          isCountdown
                            ? "Shown as a button next to the timer."
                            : "Leave blank to make the entire announcement text clickable."
                        }
                        autoComplete="off"
                      />

                      <Checkbox
                        label="Open link in a new tab"
                        checked={form.openInNewTab}
                        onChange={(val) =>
                          updateField("openInNewTab", val)
                        }
                      />
                    </>
                  )}

                  <Divider />

                  <BlockStack gap="200">
                    <Checkbox
                      label="Keep bar sticky at the top when scrolling"
                      checked={form.sticky}
                      onChange={(val) => updateField("sticky", val)}
                    />
                    <Checkbox
                      label="Allow visitors to close (dismiss) the bar"
                      checked={form.dismissible}
                      onChange={(val) => updateField("dismissible", val)}
                    />
                  </BlockStack>
                </BlockStack>
              </Card>
            </BlockStack>
          </Layout.Section>

          {/* Right Column: Design & Colors */}
          <Layout.Section variant="oneThird">
            <Card>
              <BlockStack gap="400">
                <Text as="h2" variant="headingMd">
                  Design &amp; Colors
                </Text>

                <BlockStack gap="200">
                  <Text as="p" variant="bodySm" tone="subdued">
                    Quick color presets
                  </Text>
                  <InlineStack gap="200" wrap>
                    {COLOR_PRESETS.map((preset) => (
                      <Button
                        key={preset.name}
                        size="slim"
                        onClick={() => applyPreset(preset)}
                      >
                        {preset.name}
                      </Button>
                    ))}
                  </InlineStack>
                </BlockStack>

                <Divider />

                <BlockStack gap="300">
                  {COLOR_FIELDS.map(({ key, label }) => (
                    <ColorRow
                      key={key}
                      label={label}
                      value={form[key]}
                      onChange={(val) => updateField(key, val)}
                    />
                  ))}
                </BlockStack>

                <Select
                  label="Font size"
                  options={[
                    { label: "12px (Compact)", value: "12" },
                    { label: "13px (Small)", value: "13" },
                    { label: "14px (Default)", value: "14" },
                    { label: "15px (Medium)", value: "15" },
                    { label: "16px (Large)", value: "16" },
                  ]}
                  value={form.fontSize}
                  onChange={(val) => updateField("fontSize", val)}
                />
              </BlockStack>
            </Card>
          </Layout.Section>
        </Layout>
      </BlockStack>
    </Page>
  );
}
