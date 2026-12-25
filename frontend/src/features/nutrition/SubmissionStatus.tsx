import { useSubmitProduct } from "../../api/mutations";
import { useProductSubmission } from "../../api/queries";
import type { Product } from "../../api/types";
import { useT } from "../../i18n";
import type { TKey } from "../../i18n/en";
import { errorCode } from "../../lib/api";
import { toast } from "../../lib/toast";
import { Button } from "../../ui/Button";

/** Which message a failed suggestion shows. */
export function submitErrorKey(error: unknown): TKey {
  const code = errorCode(error);
  if (code === "already_in_catalog") return "submission.inCatalog";
  if (code === "rate_limited") return "submission.tooMany";
  return "common.failed";
}

/**
 * An own barcode product can be suggested for the shared catalog. Shows where
 * the suggestion stands, or the button to send one.
 */
export function SubmissionStatus({ product }: { product: Product }) {
  const { t } = useT();
  const query = useProductSubmission(product.id, true);
  const submit = useSubmitProduct();
  const submission = query.data;

  if (query.isPending || query.isLoadingError) return null;

  const send = () =>
    submit.mutate(product.id, {
      onSuccess: () => toast(t("submission.sent")),
      onError: (error) => toast(t(submitErrorKey(error)), "error"),
    });

  if (submission?.status === "pending") return <p className="text-sm text-muted">{t("submission.pending")}</p>;
  if (submission?.status === "approved") return <p className="text-sm text-muted">{t("submission.approved")}</p>;
  if (submission?.status === "superseded") return <p className="text-sm text-muted">{t("submission.inCatalog")}</p>;

  return (
    <div className="space-y-1">
      {submission?.status === "rejected" && (
        <p className="text-sm text-muted">
          {submission.reject_reason ? t("submission.rejectedReason", { reason: submission.reject_reason }) : t("submission.rejected")}
        </p>
      )}
      <Button variant="quiet" block busy={submit.isPending} onClick={send}>
        {submission?.status === "rejected" ? t("submission.again") : t("submission.suggest")}
      </Button>
    </div>
  );
}
