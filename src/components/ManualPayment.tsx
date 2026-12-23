import { buttonVariants } from "@/components/ui/button";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { Icon } from "@/components/Icon";
import { ImageStage } from "@/components/ImageStage";
import { TechavenLoader } from "@/components/TechavenLoader";
import { BankProofFields } from "@/components/BankProofFields";
import { bankProofProblem, emptyBankProof, toProofPayload, type BankProof } from "@/lib/bank-proof";
import { brandLogoUrl } from "@/lib/brand-logos";
import { useEffect, useState, useRef, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { getCommerceConfig, getPaymentContext, submitPaymentProof } from "@/lib/manual-payments";
import { formatMwk } from "@/data/catalog";
export function ManualPayment({
  orderId,
  footer,
  hideOrderReference = false,
}: {
  orderId: number | string;
  footer?: ReactNode;
  hideOrderReference?: boolean;
}) {
  const config = useQuery({ queryKey: ["commerce-config"], queryFn: getCommerceConfig });
  const context = useQuery({
    queryKey: ["payment-context", orderId],
    queryFn: () => getPaymentContext(orderId),
    refetchInterval: 30000,
  });
  const client = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const key = useRef("");
  const [copied, setCopied] = useState<{ provider: string; account_number: string } | null>(null);
  const [opening, setOpening] = useState(false);
  const handoff = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(handoff.current), []);
  const [copyFailed, setCopyFailed] = useState(false);
  const [proof, setProof] = useState<BankProof>(() => emptyBankProof());
  const [now, setNow] = useState(() => Date.now());
  const data = context.data,
    instructions = config.data?.manual_payment;
  const latest = data?.submissions[0];
  const deadline = data?.deadline ? Date.parse(data.deadline) : null;
  useEffect(() => {
    if (!deadline) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [deadline]);
  const remaining = deadline ? Math.max(0, Math.ceil((deadline - now) / 1000)) : null;
  const expired = data?.expired || remaining === 0;
  const references = data?.orders.map((order) => order.reference).join(", ");
  useEffect(() => {
    if (data?.amount && Number(data.amount) > 0) {
      setProof((current) =>
        current.amount ? current : { ...current, amount: String(Number(data.amount)) },
      );
    }
  }, [data?.amount]);
  const publicPhoto = data?.items
    ?.map((item) => item.product_image)
    .find((image) =>
      Boolean(
        image?.startsWith("https://") &&
        !/^https:\/\/(?:localhost|127\.|0\.0\.0\.0)(?=[:/])/i.test(image),
      ),
    );
  function buildMessage(destination?: { provider: string; account_number: string } | null) {
    if (!data || !instructions?.whatsapp) return "";
    const lines = [
      `Hello Techaven, I am paying for ${data.summary || "my order"} (${references}).`,
      ...(destination
        ? [`Payment destination: ${destination.provider} · ${destination.account_number}`]
        : []),
      ...(publicPhoto ? ["", "Product photo", publicPhoto] : []),
      ...(data.proof_url ? ["", "Payment proof form", data.proof_url] : []),
    ];
    return `https://wa.me/${instructions.whatsapp}?text=${encodeURIComponent(lines.join("\n"))}`;
  }
  const whatsappLink =
    latest?.status === "pending_review"
      ? latest.whatsapp_url || whatsapp || ""
      : copied || expired || latest?.status === "rejected"
        ? buildMessage(copied) || whatsapp || latest?.whatsapp_url || ""
        : !deadline
          ? whatsapp || latest?.whatsapp_url || ""
          : "";
  async function copyDestination(destination: { provider: string; account_number: string }) {
    window.clearTimeout(handoff.current);
    setOpening(false);
    setCopyFailed(false);
    try {
      await navigator.clipboard.writeText(destination.account_number);
    } catch {
      setCopyFailed(true);
      return;
    }
    setCopied(destination);
    const link = buildMessage(destination);
    if (!link) return;
    setOpening(true);
    handoff.current = window.setTimeout(() => {
      setOpening(false);
      window.open(link, "_self");
    }, 1500);
  }
  return (
    <section
      id="payment-proof"
      className="scroll-mt-24 min-w-0 rounded-xl border border-border bg-surface p-4 md:p-6"
      aria-labelledby="manual-payment-heading"
    >
      <h2 id="manual-payment-heading" className="text-lg font-bold">
        Payment details
      </h2>
      {context.isLoading || config.isLoading ? (
        <TechavenLoader size="sm" label="Loading payment details" minHeight="10rem" />
      ) : null}
      {data?.items?.length ? (
        <ul className="mt-3 divide-y divide-border">
          {data.items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 py-2">
              <ImageStage src={item.product_image ?? undefined} className="size-12 shrink-0" />
              <p className="min-w-0 grow text-sm font-semibold">
                {item.product_name}{" "}
                <span className="font-normal text-muted-foreground">× {item.quantity}</span>
              </p>
              <span className="text-sm font-semibold">{formatMwk(item.subtotal)}</span>
            </li>
          ))}
        </ul>
      ) : data?.summary ? (
        <p className="mt-3 text-sm font-semibold">{data.summary}</p>
      ) : null}
      {data && (!hideOrderReference || data.orders.length > 1) && (
        <ul className="mt-3 space-y-2 text-sm">
          {data.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap justify-between gap-2">
              <Link
                to="/orders/$reference"
                params={{ reference: String(o.id) }}
                className="underline"
              >
                {o.reference}
              </Link>
            </li>
          ))}
        </ul>
      )}
      {data && (
        <p className="mt-3 text-lg font-bold">
          {data.payable_order_ids.length > 0 ? "Total due" : "Order total"} ·{" "}
          {formatMwk(
            data.payable_order_ids.length > 0
              ? Number(data.amount)
              : data.orders.reduce((sum, item) => sum + Number(item.total), 0),
          )}
        </p>
      )}
      {context.isError && (
        <p role="alert" className="mt-3 text-sm">
          Payment details could not load.{" "}
          <button type="button" onClick={() => context.refetch()} className="min-h-11 underline">
            Try again
          </button>
        </p>
      )}
      {latest?.status === "pending_review" && (
        <p role="status" className="mt-4 rounded-lg bg-stage p-3 text-sm">
          Your payment proof has been submitted for review. Techaven will contact you after checking
          it.
        </p>
      )}
      {latest?.status === "approved" && (
        <p role="status" className="mt-4 text-sm">
          Your payment has been approved.
        </p>
      )}
      {latest?.status === "rejected" && (
        <p role="status" className="mt-4 text-sm">
          Payment proof needs attention: {latest.rejection_reason}. You can submit a corrected
          receipt below.
        </p>
      )}
      {remaining !== null &&
        latest?.status !== "pending_review" &&
        latest?.status !== "approved" && (
          <p className="mt-3 text-sm font-semibold">
            {expired
              ? "Payment deadline passed. Contact Techaven if you already transferred funds."
              : `Time left to submit proof: ${[Math.floor(remaining / 3600), Math.floor(remaining / 60) % 60, remaining % 60].map((value) => String(value).padStart(2, "0")).join(":")}`}
          </p>
        )}
      {instructions?.enabled &&
        !expired &&
        data &&
        data.payable_order_ids.length > 0 &&
        latest?.status !== "pending_review" && (
          <>
            <ul className="mt-3 divide-y divide-border rounded-lg border border-border">
              {(
                instructions.destinations ??
                (instructions.account_number
                  ? [
                      {
                        provider: instructions.provider ?? "Bank",
                        account_name: instructions.account_name ?? "",
                        account_number: instructions.account_number,
                        brand: "",
                      },
                    ]
                  : [])
              ).map((destination) => {
                const logo = brandLogoUrl(destination.brand);
                return (
                  <li key={destination.account_number} className="flex items-center gap-3 p-3">
                    <span className="grid size-10 shrink-0 place-items-center rounded border border-border text-xs font-semibold">
                      {logo ? (
                        <img
                          alt=""
                          src={logo}
                          className="size-8 object-contain"
                          onError={(event) => {
                            event.currentTarget.hidden = true;
                            event.currentTarget.parentElement
                              ?.querySelector("span")
                              ?.removeAttribute("hidden");
                          }}
                        />
                      ) : null}
                      <span hidden={Boolean(logo)}>
                        {destination.provider
                          .split(" ")
                          .map((word) => word[0])
                          .slice(0, 3)
                          .join("")}
                      </span>
                    </span>
                    <span className="min-w-0 grow text-sm">
                      <strong className="block">{destination.provider}</strong>
                      <span className="block">{destination.account_name}</span>
                      <span className="break-all tabular-nums">{destination.account_number}</span>
                    </span>
                    <button
                      type="button"
                      aria-label={`Copy ${destination.provider} account ${destination.account_number}`}
                      className="grid size-11 shrink-0 place-items-center rounded-lg border border-border disabled:opacity-50"
                      onClick={() => void copyDestination(destination)}
                    >
                      <Icon name="copy-linear" size={18} />
                    </button>
                  </li>
                );
              })}
            </ul>
            {copyFailed && (
              <p role="alert" className="mt-2 text-sm text-destructive">
                Copy failed. Select the number to copy it manually.
              </p>
            )}
            {copied && (
              <div
                className={`rounded-xl border border-border bg-surface p-4 ${opening ? "fixed inset-x-4 bottom-4 z-50 mx-auto max-w-sm shadow-lg" : "mt-3"}`}
              >
                <p role="status" className="flex items-center gap-2 text-sm font-semibold">
                  <Icon name="check-read-linear" size={17} /> Copied {copied.provider} ·{" "}
                  {copied.account_number}
                </p>
                {opening && (
                  <>
                    <p className="mt-1 text-xs text-muted-foreground">Opening WhatsApp…</p>
                    <div
                      className="mt-2 h-1 overflow-hidden rounded-full bg-border"
                      aria-hidden="true"
                    >
                      <div className="h-full rounded-full bg-brand-500 motion-safe:animate-[payment-handoff_1.5s_linear_both]" />
                    </div>
                  </>
                )}
                {whatsappLink && (
                  <a
                    href={whatsappLink}
                    onClick={() => {
                      window.clearTimeout(handoff.current);
                      setOpening(false);
                    }}
                    className={buttonVariants({ className: "mt-2" })}
                  >
                    <WhatsAppIcon /> Open WhatsApp
                  </a>
                )}
              </div>
            )}
            <p className="mt-3 text-sm text-muted-foreground">
              Use your order reference and upload the receipt after you transfer.
            </p>
            <form
              className="mt-4 grid gap-4"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const problem = bankProofProblem(proof);
                if (problem) {
                  setError(problem);
                  return;
                }
                key.current ||= crypto.randomUUID();
                setBusy(true);
                setError("");
                try {
                  const result = await submitPaymentProof({
                    submission_key: key.current,
                    order_ids: data.payable_order_ids,
                    ...toProofPayload(proof),
                  });
                  setWhatsapp(result.whatsapp_url || "");
                  await client.invalidateQueries({ queryKey: ["payment-context", orderId] });
                  client.invalidateQueries({ queryKey: ["orders"] });
                  setProof(emptyBankProof());
                  key.current = "";
                  if (!deadline && result.whatsapp_url) window.location.assign(result.whatsapp_url);
                } catch (error) {
                  setError(
                    error instanceof Error ? error.message : "Could not submit proof. Try again.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <BankProofFields value={proof} onChange={setProof} idPrefix="order-proof" />
              {error && (
                <p role="alert" className="text-sm text-red-700">
                  {error}
                </p>
              )}
              <button
                disabled={busy || proof.uploading}
                className="min-h-11 justify-self-start rounded-lg bg-brand-500 px-4 py-3 font-semibold text-white disabled:opacity-50"
              >
                {busy ? "Submitting…" : "Submit payment proof"}
              </button>
            </form>
          </>
        )}
      {instructions && !instructions.enabled && (
        <p className="mt-4 text-sm text-muted-foreground">
          Manual bank transfers are not available yet. Your existing order remains saved.
        </p>
      )}
      {(!copied || latest?.status === "pending_review") && whatsappLink && (
        <a href={whatsappLink} className={buttonVariants({ className: "mt-3" })}>
          <WhatsAppIcon />
          {latest?.status === "pending_review" ? "Send proof on WhatsApp" : "Open WhatsApp"}
        </a>
      )}
      {footer}
    </section>
  );
}
