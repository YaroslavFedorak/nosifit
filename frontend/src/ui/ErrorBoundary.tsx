import { Component, useState, type ReactNode } from "react";
import { useT } from "../i18n";
import { Button } from "./Button";
import { Empty } from "./Feedback";

interface Props {
  children: ReactNode;
  /** What stands in place of the part that crashed. */
  fallback: ReactNode;
  /** The part gets another try when this changes, as when another page is opened. */
  resetKey?: string;
}

interface State {
  crashed: boolean;
  resetKey?: string;
}

/** Keeps a script error inside one part of the screen; without it React empties the whole screen. */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { crashed: false, resetKey: this.props.resetKey };

  static getDerivedStateFromError(): Partial<State> {
    return { crashed: true };
  }

  static getDerivedStateFromProps({ resetKey }: Props, state: State): State | null {
    return resetKey === state.resetKey ? null : { crashed: false, resetKey };
  }

  render() {
    return this.state.crashed ? this.props.fallback : this.props.children;
  }
}

/**
 * Trying again loads the app anew: the data that broke the page may still be in
 * memory, and React never asks again for code that once failed to arrive.
 */
export function CrashNote() {
  const { t } = useT();
  const [busy, setBusy] = useState(false);
  const [unreachable, setUnreachable] = useState(false);

  const retry = async () => {
    setBusy(true);
    // Without a connection a reload would take the navigation away as well.
    const answer = await fetch(window.location.href, { method: "HEAD", signal: AbortSignal.timeout(10_000) }).catch(() => null);
    if (answer?.ok) {
      window.location.reload();
      return;
    }
    setBusy(false);
    setUnreachable(true);
  };

  return (
    <div role="alert">
      <Empty
        title={t("common.crashTitle")}
        text={t(unreachable ? "common.errorText" : "common.crashText")}
        action={
          <Button variant="primary" busy={busy} onClick={() => void retry()}>
            {t("common.retry")}
          </Button>
        }
      />
    </div>
  );
}
