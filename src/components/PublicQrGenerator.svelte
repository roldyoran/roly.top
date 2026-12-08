<script lang="ts">
  // Generador QR público multitipo (tab "Generador QR" del index).
  //
  // 100% ANÓNIMO Y CLIENTE: no hay fetch ni guardado, todo se construye en
  // el navegador con `buildQrPayload` y se renderiza con el preset de marca
  // compartido (`buildBrandedQrOptions`: verde #1a2e05, extra-redondeado,
  // fondo blanco, EC H).
  //
  // SSR-SAFE + RENDIMIENTO: `qr-code styling` (~500KB) se importa de forma
  // dinámica en `onMount`; la isla usa `client:visible` así que el peso solo
  // se descarga al entrar en viewport. Mobile-first: preview arriba,
  // formulario debajo; en `sm:` dos columnas (preview + formulario).
  //
  // UI: elementos nativos estilizados con las mismas `variants.ts` de
  // Starwind del resto de la web (mismo look que en Astro, sin runtime).
  import { onMount } from "svelte";
  import {
    buildQrPayload,
    qrFileBase,
    EMPTY_QR_FIELDS,
    type QrFields,
    type QrType,
  } from "@/lib/qr-payload";
  import { buildBrandedQrOptions } from "@/lib/qr-style";
  import { loadQrCtor } from "@/lib/qr-loader";
  import { button } from "@/components/starwind/button/variants";
  import { input } from "@/components/starwind/input/variants";
  import { label } from "@/components/starwind/label/variants";
  import { alert, alertDescription } from "@/components/starwind/alert/variants";
  import { skeleton } from "@/components/starwind/skeleton/variants";
  import { textarea } from "@/components/starwind/textarea/variants";

  interface Labels {
    title: string;
    desc: string;
    typeLabel: string;
    typeUrl: string;
    typeText: string;
    typeWifi: string;
    typeVcard: string;
    typeEmail: string;
    typeSms: string;
    typePhone: string;
    typeWhatsapp: string;
    typeGeo: string;
    fieldUrl: string;
    fieldUrlPh: string;
    fieldText: string;
    fieldTextPh: string;
    fieldSsid: string;
    fieldSsidPh: string;
    fieldPassword: string;
    fieldPasswordPh: string;
    fieldSecurity: string;
    secWpa: string;
    secWep: string;
    secOpen: string;
    fieldHidden: string;
    fieldFirstName: string;
    fieldLastName: string;
    fieldVcardPhone: string;
    fieldVcardEmail: string;
    fieldOrg: string;
    fieldEmailTo: string;
    fieldSubject: string;
    fieldBody: string;
    fieldSmsNumber: string;
    fieldSmsMessage: string;
    fieldPhoneNumber: string;
    fieldWaNumber: string;
    fieldWaNumberPh: string;
    fieldWaMessage: string;
    fieldLat: string;
    fieldLng: string;
    logo: string;
    invalid: string;
    loadError: string;
    retry: string;
    current: string;
    png: string;
    svg: string;
    copy: string;
    copied: string;
    downloaded: string;
    failed: string;
    loading: string;
  }

  interface Props {
    labels: Labels;
  }

  let { labels }: Props = $props();

  type QrInstance = InstanceType<typeof import("qr-code-styling").default>;
  type QrClass = typeof import("qr-code-styling").default;

  const TYPES: { id: QrType; label: keyof Labels }[] = [
    { id: "url", label: "typeUrl" },
    { id: "text", label: "typeText" },
    { id: "wifi", label: "typeWifi" },
    { id: "vcard", label: "typeVcard" },
    { id: "email", label: "typeEmail" },
    { id: "sms", label: "typeSms" },
    { id: "phone", label: "typePhone" },
    { id: "whatsapp", label: "typeWhatsapp" },
    { id: "geo", label: "typeGeo" },
  ];

  const FALLBACK = "https://roly.top";

  let qrType = $state<QrType>("url");
  let fields = $state<QrFields>({ ...EMPTY_QR_FIELDS });
  let showLogo = $state(true);

  let mountEl: HTMLDivElement | undefined = $state(undefined);
  let qr = $state<QrInstance | null>(null);
  let QrCtor = $state<QrClass | null>(null);
  let ready = $state(false);
  let loadError = $state(false);
  let busy = $state<"png" | "svg" | null>(null);
  let copied = $state(false);
  let cancelled = false;

  const payload = $derived(buildQrPayload(qrType, fields));
  const valid = $derived(payload.length > 0);
  // Preview nunca vacío: si el form está incompleto se muestra el fallback
  // (la descarga/copia se deshabilitan hasta que sea válido).
  const renderData = $derived(valid ? payload : FALLBACK);
  const fileBase = $derived(qrFileBase(qrType));

  // Acabados compartidos: misma tipografía mono del resto de la web sobre
  // las variantes sm de Starwind (merge de tailwind-variants conserva lo
  // nuestro frente a la base).
  const fieldLabelCls = label({
    size: "sm",
    class: "font-mono text-[11px] font-medium tracking-wider uppercase",
  });
  const fieldInputCls = input({
    size: "sm",
    class: "h-10 px-3 font-mono text-sm placeholder:text-muted-foreground/60 focus-visible:border-primary/40",
  });
  const fieldAreaCls = textarea({
    size: "sm",
    class: "h-auto min-h-24 px-3 py-2.5 font-mono text-sm placeholder:text-muted-foreground/60 focus-visible:border-primary/40",
  });

  function notify(title: string, variant: "success" | "error" = "success") {
    window.__starwindRuntime__?.toast?.add({ title, variant });
  }

  // Motor QR (~500KB) con reintento: si la descarga falla (red caída,
  // chunk corrupto) se muestra error + botón en vez del spinner infinito.
  async function loadQr() {
    loadError = false;
    try {
      const mod = await loadQrCtor(() => import("qr-code-styling"));
      if (cancelled || !mountEl) return;
      QrCtor = mod.default;
      qr = new QrCtor(buildBrandedQrOptions(renderData, { withLogo: showLogo }));
      qr.append(mountEl);
      ready = true;
    } catch {
      if (!cancelled) loadError = true;
    }
  }

  // Marca de vida para el fallback de `UrlTabs`: si la isla hidrata, el
  // mensaje de "no se pudo cargar" nunca debe aparecer (y se oculta si
  // la isla llega tarde).
  function markMounted() {
    document
      .querySelector("[data-qr-island-fallback]")
      ?.setAttribute("hidden", "");
    document
      .querySelector("[data-qr-generator]")
      ?.setAttribute("data-qr-ready", "");
  }

  onMount(() => {
    // Las filas de "Mis enlaces" y "Enlaces Públicos" (dashboard)
    // pre-rellenan el generador disparando `roly:qr-generate` con la URL
    // corta: se mapea al tipo URL.
    function handleQrGenerate(e: Event) {
      const url = (e as CustomEvent<{ url?: string }>).detail?.url;
      if (typeof url === "string" && url.trim()) {
        qrType = "url";
        fields.url = url.trim();
      }
    }
    window.addEventListener("roly:qr-generate", handleQrGenerate);
    markMounted();
    void loadQr();
    return () => {
      cancelled = true;
      window.removeEventListener("roly:qr-generate", handleQrGenerate);
    };
  });

  // Redibuja el contenido al escribir/cambiar de tipo (sin recrear).
  $effect(() => {
    const text = renderData;
    if (qr) qr.update({ data: text });
  });

  // El logo central se alterna recreando la instancia (el `update` parcial
  // de `image` no limpia el logo previo de forma fiable entre versiones).
  function toggleLogo() {
    showLogo = !showLogo;
    if (qr && QrCtor && mountEl) {
      try {
        mountEl.replaceChildren();
        qr = new QrCtor(buildBrandedQrOptions(renderData, { withLogo: showLogo }));
        qr.append(mountEl);
      } catch {
        notify(labels.failed, "error");
      }
    }
  }

  async function download(ext: "png" | "svg") {
    if (!qr || busy || !valid) return;
    busy = ext;
    try {
      await qr.download({ name: `roly-${fileBase}`, extension: ext });
      notify(labels.downloaded, "success");
    } catch {
      notify(labels.failed, "error");
    } finally {
      busy = null;
    }
  }

  async function copyPayload() {
    if (!valid) return;
    try {
      await navigator.clipboard.writeText(payload);
      copied = true;
      window.setTimeout(() => (copied = false), 1500);
      notify(labels.copied, "success");
    } catch {
      notify(labels.failed, "error");
    }
  }
</script>

<section aria-label={labels.title} data-qr-generator class="mx-auto flex w-full max-w-3xl flex-col gap-5">
  <div class="text-center">
    <h2 class="font-display text-lg font-bold tracking-tight text-foreground">{labels.title}</h2>
    <p class="mt-1 text-xs text-muted-foreground">{labels.desc}</p>
  </div>

  <!-- Selector de tipo: grid 3 cols en móvil, wrap en desktop -->
  <div class="flex flex-col gap-2">
    <div role="tablist" aria-label={labels.typeLabel} class="grid grid-cols-3 gap-1.5 sm:flex sm:flex-wrap sm:justify-center">
      {#each TYPES as t (t.id)}
        <button
          type="button"
          role="tab"
          aria-selected={qrType === t.id}
          onclick={() => (qrType = t.id)}
          class="h-9 rounded-lg border px-2 font-mono text-[11px] font-semibold transition-colors {qrType === t.id
            ? 'border-primary bg-primary text-primary-foreground'
            : 'border-border/60 text-muted-foreground hover:border-primary/30 hover:text-foreground'}"
        >
          {labels[t.label]}
        </button>
      {/each}
    </div>
  </div>

  <div class="grid grid-cols-1 gap-5 sm:grid-cols-[auto_1fr] sm:items-start">
    <!-- Preview con estilo de marca -->
    <div class="flex flex-col items-center gap-2">
      <div class="mx-auto flex w-full max-w-80 items-center justify-center rounded-2xl border border-border/60 bg-white p-4 sm:mx-0 sm:w-72">
        {#if !ready}
          {#if loadError}
            <div
              class={alert({
                variant: "error",
                class: "flex flex-col items-center gap-3 border-0 bg-transparent py-10",
              })}
              role="alert"
            >
              <p class={alertDescription({ class: "font-mono text-xs" })}>{labels.loadError}</p>
              <button
                type="button"
                onclick={() => void loadQr()}
                class={button({
                  variant: "outline",
                  size: "sm",
                  class: "font-mono text-xs",
                })}
              >
                {labels.retry}
              </button>
            </div>
          {:else}
            <div class="flex w-full flex-col items-center gap-3 py-10">
              <div class={skeleton({ class: "h-44 w-44 rounded-xl" })}></div>
              <p class="animate-pulse font-mono text-xs text-muted-foreground">{labels.loading}</p>
            </div>
          {/if}
        {/if}
        <div bind:this={mountEl} class="flex w-full items-center justify-center [&>canvas]:h-auto [&>canvas]:w-full [&>canvas]:rounded-xl [&>svg]:h-auto [&>svg]:w-full [&>svg]:rounded-xl"></div>
      </div>
      {#if ready}
        <p class="w-full max-w-80 truncate text-center font-mono text-[11px] text-muted-foreground sm:text-left" title={valid ? payload : FALLBACK}>
          <span class="text-muted-foreground/60">{labels.current}: </span>{valid ? payload : FALLBACK}
        </p>
      {/if}
      <!-- Toggle logo central -->
      <button
        type="button"
        role="switch"
        aria-checked={showLogo}
        aria-label={labels.logo}
        onclick={toggleLogo}
        class="flex items-center gap-2.5 select-none"
      >
        <span
          aria-hidden="true"
          class="relative inline-flex h-5.5 w-10 shrink-0 items-center rounded-full border border-transparent transition-colors {showLogo ? 'bg-primary' : 'bg-muted'}"
        >
          <span
            class="inline-block size-4.5 rounded-full bg-white shadow transition-transform {showLogo ? 'translate-x-5' : 'translate-x-0.5'}"
          ></span>
        </span>
        <span class="font-mono text-[11px] text-muted-foreground">{labels.logo}</span>
      </button>
    </div>

    <!-- Formulario dinámico por tipo -->
    <div class="flex min-w-0 flex-col gap-3">
      {#if qrType === "url"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldUrl}</span>
          <input type="url" bind:value={fields.url} placeholder={labels.fieldUrlPh} class={fieldInputCls} autocomplete="off" spellcheck="false" />
        </label>
      {:else if qrType === "text"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldText}</span>
          <textarea bind:value={fields.text} placeholder={labels.fieldTextPh} rows="4" class={fieldAreaCls}></textarea>
        </label>
      {:else if qrType === "wifi"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldSsid}</span>
          <input type="text" bind:value={fields.ssid} placeholder={labels.fieldSsidPh} class={fieldInputCls} autocomplete="off" />
        </label>
        <div class="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldPassword}</span>
            <input type="password" bind:value={fields.password} placeholder={labels.fieldPasswordPh} class={fieldInputCls} autocomplete="off" disabled={fields.security === "nopass"} />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldSecurity}</span>
            <span class="relative block">
              <select
                bind:value={fields.security}
                class="{fieldInputCls} appearance-none bg-card pr-9"
              >
                <option value="WPA">{labels.secWpa}</option>
                <option value="WEP">{labels.secWep}</option>
                <option value="nopass">{labels.secOpen}</option>
              </select>
              <svg
                class="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground"
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
                aria-hidden="true"
              >
                <path d="m6 9 6 6 6-6" />
              </svg>
            </span>
          </label>
        </div>
        <label class="flex cursor-pointer items-center gap-2 font-mono text-xs text-muted-foreground select-none">
          <span class="relative inline-flex size-4 shrink-0">
            <input
              type="checkbox"
              bind:checked={fields.hidden}
              class="peer size-4 cursor-pointer appearance-none rounded border border-input bg-transparent transition-colors checked:border-primary checked:bg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50"
            />
            <svg
              class="pointer-events-none absolute inset-0 m-auto size-3 text-primary-foreground opacity-0 transition-opacity peer-checked:opacity-100"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              stroke-width="3.5"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12l5 5L20 7" />
            </svg>
          </span>
          {labels.fieldHidden}
        </label>
      {:else if qrType === "vcard"}
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldFirstName}</span>
            <input type="text" bind:value={fields.firstName} class={fieldInputCls} autocomplete="given-name" />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldLastName}</span>
            <input type="text" bind:value={fields.lastName} class={fieldInputCls} autocomplete="family-name" />
          </label>
        </div>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldVcardPhone}</span>
          <input type="tel" bind:value={fields.vcardPhone} placeholder="+34 600 123 456" class={fieldInputCls} autocomplete="tel" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldVcardEmail}</span>
          <input type="email" bind:value={fields.vcardEmail} placeholder="nombre@ejemplo.com" class={fieldInputCls} autocomplete="email" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldOrg}</span>
          <input type="text" bind:value={fields.org} class={fieldInputCls} autocomplete="organization" />
        </label>
      {:else if qrType === "email"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldEmailTo}</span>
          <input type="email" bind:value={fields.emailTo} placeholder="nombre@ejemplo.com" class={fieldInputCls} autocomplete="email" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldSubject}</span>
          <input type="text" bind:value={fields.subject} class={fieldInputCls} />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldBody}</span>
          <textarea bind:value={fields.body} rows="3" class={fieldAreaCls}></textarea>
        </label>
      {:else if qrType === "sms"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldSmsNumber}</span>
          <input type="tel" bind:value={fields.smsNumber} placeholder="+34 600 123 456" class={fieldInputCls} autocomplete="tel" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldSmsMessage}</span>
          <textarea bind:value={fields.smsMessage} rows="3" class={fieldAreaCls}></textarea>
        </label>
      {:else if qrType === "phone"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldPhoneNumber}</span>
          <input type="tel" bind:value={fields.phoneNumber} placeholder="+34 600 123 456" class={fieldInputCls} autocomplete="tel" />
        </label>
      {:else if qrType === "whatsapp"}
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldWaNumber}</span>
          <input type="tel" bind:value={fields.waNumber} placeholder={labels.fieldWaNumberPh} class={fieldInputCls} autocomplete="tel" />
        </label>
        <label class="flex flex-col gap-1.5">
          <span class={fieldLabelCls}>{labels.fieldWaMessage}</span>
          <textarea bind:value={fields.waMessage} rows="3" class={fieldAreaCls}></textarea>
        </label>
      {:else if qrType === "geo"}
        <div class="grid grid-cols-2 gap-3">
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldLat}</span>
            <input type="text" inputmode="decimal" bind:value={fields.lat} placeholder="19.4326" class={fieldInputCls} />
          </label>
          <label class="flex flex-col gap-1.5">
            <span class={fieldLabelCls}>{labels.fieldLng}</span>
            <input type="text" inputmode="decimal" bind:value={fields.lng} placeholder="-99.1332" class={fieldInputCls} />
          </label>
        </div>
      {/if}

      {#if !valid}
        <div class={alert({ variant: "default", class: "px-3 py-2" })} role="status">
          <p class={alertDescription({ class: "font-mono text-[11px] text-muted-foreground" })}>{labels.invalid}</p>
        </div>
      {/if}

      <div class="mt-1 flex flex-wrap gap-2">
        <button
          type="button"
          onclick={() => void download("png")}
          disabled={!ready || !valid || busy !== null}
          class={button({
            variant: "primary",
            size: "sm",
            class: "h-9 px-3 font-mono text-xs font-bold",
          })}
        >
          {#if busy === "png"}
            <svg class="size-3.5 animate-spin" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
          {/if}
          {labels.png}
        </button>
        <button
          type="button"
          onclick={() => void download("svg")}
          disabled={!ready || !valid || busy !== null}
          class={button({
            variant: "outline",
            size: "sm",
            class: "h-9 px-3 font-mono text-xs",
          })}
        >
          {#if busy === "svg"}
            <svg class="size-3.5 animate-spin" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-6.219-8.56" /></svg>
          {/if}
          {labels.svg}
        </button>
        <button
          type="button"
          onclick={() => void copyPayload()}
          disabled={!valid}
          class={button({
            variant: "outline",
            size: "sm",
            class: "h-9 px-3 font-mono text-xs",
          })}
        >
          {copied ? labels.copied : labels.copy}
        </button>
      </div>
    </div>
  </div>
</section>
